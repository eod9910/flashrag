# Database Integration Layer for Calculator-FlashRAG Integration
# This file serves as the main integration point between Calculator and FlashRAG
# database systems, providing a unified interface for both applications.

from typing import Dict, List, Any, Optional, Tuple
import asyncio
import logging

from .mongodb_adapter import MongoDBAdapter
from .vector_db_adapter import VectorDatabaseAdapter

logger = logging.getLogger(__name__)

class DatabaseIntegration:
    """
    Integration layer that provides a unified interface for both Calculator's MongoDB
    and FlashRAG's vector database. This facade enables gradual migration between the systems
    and supports hybrid operations during the transition period.
    """
    
    def __init__(self, mongodb_uri: str = None, vector_db_url: str = None):
        """Initialize the integration layer with both database adapters."""
        self.mongodb = MongoDBAdapter(mongodb_uri)
        self.vector_db = VectorDatabaseAdapter(vector_db_url)
        self.initialized = False
        
    async def connect(self):
        """Connect to both databases."""
        try:
            await self.mongodb.connect()
            await self.vector_db.connect()
            self.initialized = True
            logger.info("Connected to both MongoDB and Vector Database")
        except Exception as e:
            logger.error(f"Failed to connect to databases: {str(e)}")
            raise
            
    async def close(self):
        """Close connections to both databases."""
        if self.initialized:
            try:
                await self.mongodb.close()
                await self.vector_db.close()
                self.initialized = False
                logger.info("Closed connections to both databases")
            except Exception as e:
                logger.error(f"Error closing database connections: {str(e)}")
        
    async def save_calculation(self, user_id: str, expression: str, result: str, 
                               metadata: Dict[str, Any] = None) -> Dict[str, Any]:
        """
        Save a calculation to both databases.
        
        Args:
            user_id: ID of the user who performed the calculation
            expression: The mathematical expression
            result: The calculated result
            metadata: Additional metadata about the calculation
            
        Returns:
            Calculation object with IDs from both databases
        """
        # Save to MongoDB first (legacy system)
        metadata = metadata or {}
        mongo_id = await self.mongodb.save_calculation(user_id, expression, result, metadata)
        
        # Prepare data for vector database
        calculation_data = {
            "user_id": user_id,
            "expression": expression,
            "result": result,
            "mongo_id": str(mongo_id),
            **metadata
        }
        
        # Save to vector database
        vector_id = await self.vector_db.store_calculation(calculation_data)
        
        # Return combined result
        return {
            "id": mongo_id,  # Use MongoDB ID as primary ID for now
            "vector_id": vector_id,
            "user_id": user_id,
            "expression": expression,
            "result": result,
            **metadata
        }
    
    async def get_calculation(self, calculation_id: str) -> Optional[Dict[str, Any]]:
        """
        Get a calculation by ID from MongoDB (primary during migration).
        
        Args:
            calculation_id: The ID of the calculation
            
        Returns:
            The calculation if found, None otherwise
        """
        return await self.mongodb.get_calculation(calculation_id)
    
    async def get_calculations_by_user(self, user_id: str, limit: int = 20) -> List[Dict[str, Any]]:
        """
        Get calculations for a specific user from MongoDB (primary during migration).
        
        Args:
            user_id: The ID of the user
            limit: Maximum number of results to return
            
        Returns:
            List of calculations for the user
        """
        return await self.mongodb.get_calculations_by_user(user_id, limit)
    
    async def search_calculations(self, expression: str, limit: int = 5) -> List[Dict[str, Any]]:
        """
        Search for calculations similar to the given expression.
        During migration, this will search in both databases and combine results.
        
        Args:
            expression: The expression to search for
            limit: Maximum number of results to return
            
        Returns:
            List of similar calculations
        """
        # Search in both databases concurrently
        mongo_results_future = asyncio.create_task(self.mongodb.search_calculations(expression, limit))
        vector_results_future = asyncio.create_task(self.vector_db.search_similar_calculations(expression, limit))
        
        # Gather results
        mongo_results, vector_results = await asyncio.gather(
            mongo_results_future, 
            vector_results_future
        )
        
        # Combine and deduplicate results
        # For now, we'll just return both sets of results with a source indicator
        combined_results = []
        
        # Add MongoDB results
        for result in mongo_results:
            result["source"] = "mongodb"
            combined_results.append(result)
            
        # Add Vector DB results
        for result in vector_results:
            result["source"] = "vector_db"
            combined_results.append(result)
            
        # Sort by relevance (similarity score for vector_db, exact match for mongodb)
        combined_results.sort(
            key=lambda x: x.get("similarity", 0) if x["source"] == "vector_db" else 0.5,
            reverse=True
        )
        
        return combined_results[:limit]
    
    async def generate_flashcards(self, calculation_id: str) -> List[Dict[str, Any]]:
        """
        Generate flashcards from a calculation using FlashRAG's system.
        
        Args:
            calculation_id: The ID of the calculation
            
        Returns:
            List of generated flashcards
        """
        # Get the calculation from MongoDB
        calculation = await self.mongodb.get_calculation(calculation_id)
        if not calculation:
            return []
            
        # Use the vector database adapter to generate flashcards
        return await self.vector_db.generate_flashcards(calculation_id)
    
    async def create_concept_node(self, concept_name: str, concept_data: Dict[str, Any]) -> str:
        """
        Create a knowledge graph node for a mathematical concept.
        
        Args:
            concept_name: Name of the mathematical concept
            concept_data: Data describing the concept
            
        Returns:
            The ID of the created node
        """
        concept_data["name"] = concept_name
        return await self.vector_db.create_knowledge_node(concept_data)
    
    async def link_calculation_to_concept(self, calculation_id: str, concept_id: str) -> bool:
        """
        Link a calculation to a concept in the knowledge graph.
        
        Args:
            calculation_id: The ID of the calculation
            concept_id: The ID of the concept
            
        Returns:
            True if the link was created, False otherwise
        """
        return await self.vector_db.link_nodes(
            source_id=calculation_id,
            target_id=concept_id,
            relationship_type="DEMONSTRATES"
        ) 