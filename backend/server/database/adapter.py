"""
Calculator Database Adapter
Provides a unified interface for database operations related to calculator integration,
connecting MongoDB and Vector DB adapters.
"""

import logging
import asyncio
import os
import json
from typing import Dict, List, Any, Optional, Union
from datetime import datetime

# Import the MongoDB and Vector DB adapters
from .mongodb_adapter import MongoDBAdapter
from .vector_db_adapter import VectorDBAdapter

logger = logging.getLogger(__name__)

class CalculatorDBAdapter:
    """
    Unified adapter for calculator database operations.
    Manages connections to both MongoDB and Vector DB for calculations storage,
    retrieval, and semantic search functionality.
    """
    
    def __init__(self, config: Dict[str, Any] = None):
        """
        Initialize the calculator database adapter with both MongoDB and Vector DB adapters.
        
        Args:
            config: Configuration dictionary containing connection settings for both databases
        """
        self.config = config or self.get_default_config()
        self.mongo_adapter = MongoDBAdapter(self.config.get("mongodb", {}))
        self.vector_adapter = VectorDBAdapter(self.config.get("vector_db", {}))
        self.is_initialized = False
        
    async def initialize(self) -> bool:
        """
        Initialize connections to both MongoDB and Vector DB.
        
        Returns:
            True if both connections are successful, False otherwise
        """
        try:
            # Connect to MongoDB
            mongo_success = await self.mongo_adapter.connect()
            if not mongo_success:
                logger.error("Failed to connect to MongoDB")
                return False
                
            # Connect to Vector DB
            vector_success = await self.vector_adapter.connect()
            if not vector_success:
                logger.error("Failed to connect to Vector DB")
                await self.mongo_adapter.close()
                return False
                
            self.is_initialized = True
            logger.info("CalculatorDBAdapter successfully initialized")
            return True
            
        except Exception as e:
            logger.error(f"Error initializing CalculatorDBAdapter: {str(e)}")
            await self.close()
            return False
    
    async def close(self) -> None:
        """
        Close all database connections.
        """
        try:
            await self.mongo_adapter.close()
            await self.vector_adapter.close()
            self.is_initialized = False
            logger.info("All database connections closed")
        except Exception as e:
            logger.error(f"Error closing database connections: {str(e)}")
    
    async def save_calculation(self, user_id: str, expression: str, 
                              result: str, metadata: Dict[str, Any] = None) -> Dict[str, Any]:
        """
        Save a calculation to MongoDB and its vector to Vector DB.
        
        Args:
            user_id: ID of the user who performed the calculation
            expression: The mathematical expression
            result: The calculated result
            metadata: Additional metadata about the calculation
            
        Returns:
            Dictionary containing saved data with calculation_id
        """
        if not self.is_initialized:
            raise ValueError("Database adapters not initialized")
            
        try:
            # Save to MongoDB first
            calculation_id = await self.mongo_adapter.save_calculation(
                user_id, expression, result, metadata
            )
            
            if not calculation_id:
                logger.error("Failed to save calculation to MongoDB")
                return {"success": False, "error": "Failed to save calculation"}
                
            # Generate and save vector embedding
            vector_success = await self.vector_adapter.save_vector(
                calculation_id, expression, result, metadata
            )
            
            if not vector_success:
                logger.warning(f"Failed to save vector for calculation {calculation_id}")
                
            # Get the saved calculation
            calculation = await self.mongo_adapter.get_calculation(calculation_id)
            return {
                "success": True, 
                "calculation_id": calculation_id,
                "calculation": calculation
            }
            
        except Exception as e:
            logger.error(f"Error saving calculation: {str(e)}")
            return {"success": False, "error": str(e)}
    
    async def get_calculation(self, calculation_id: str) -> Optional[Dict[str, Any]]:
        """
        Get a calculation by ID from MongoDB.
        
        Args:
            calculation_id: ID of the calculation
            
        Returns:
            Calculation data as dictionary or None if not found
        """
        if not self.is_initialized:
            raise ValueError("Database adapters not initialized")
            
        try:
            return await self.mongo_adapter.get_calculation(calculation_id)
        except Exception as e:
            logger.error(f"Error retrieving calculation {calculation_id}: {str(e)}")
            return None
    
    async def get_user_calculations(self, user_id: str, 
                                   limit: int = 20, 
                                   offset: int = 0,
                                   sort_by: str = "created_at",
                                   sort_dir: int = -1) -> List[Dict[str, Any]]:
        """
        Get calculations for a specific user with pagination and sorting.
        
        Args:
            user_id: ID of the user
            limit: Maximum number of results to return
            offset: Number of results to skip
            sort_by: Field to sort by
            sort_dir: Sort direction (1 for ascending, -1 for descending)
            
        Returns:
            List of calculation dictionaries
        """
        if not self.is_initialized:
            raise ValueError("Database adapters not initialized")
            
        try:
            return await self.mongo_adapter.get_user_calculations(
                user_id, limit, offset, sort_by, sort_dir
            )
        except Exception as e:
            logger.error(f"Error retrieving calculations for user {user_id}: {str(e)}")
            return []
    
    async def search_calculations(self, query: str, 
                                 user_id: Optional[str] = None,
                                 limit: int = 10) -> List[Dict[str, Any]]:
        """
        Search for calculations using semantic similarity based on query.
        
        Args:
            query: Search query or mathematical concept
            user_id: Optional user ID to filter results
            limit: Maximum number of results to return
            
        Returns:
            List of matching calculations with similarity scores
        """
        if not self.is_initialized:
            raise ValueError("Database adapters not initialized")
            
        try:
            # Search by vector similarity first
            vector_results = await self.vector_adapter.search_similar(query, limit=limit)
            
            if not vector_results:
                # Fall back to text search if no vector results
                logger.info(f"No vector results for query '{query}', falling back to text search")
                return await self.mongo_adapter.search_calculations(query, user_id, limit)
                
            # Get full calculation data for each result
            results = []
            for vector_result in vector_results:
                calculation_id = vector_result.get("calculation_id")
                if not calculation_id:
                    continue
                    
                # Get calculation from MongoDB
                calculation = await self.mongo_adapter.get_calculation(calculation_id)
                if not calculation:
                    continue
                    
                # If user_id filter is provided, check it
                if user_id and calculation.get("user_id") != user_id:
                    continue
                    
                # Add similarity score to calculation data
                calculation["similarity_score"] = vector_result.get("score", 0)
                results.append(calculation)
                
            return results
            
        except Exception as e:
            logger.error(f"Error searching calculations: {str(e)}")
            return []
    
    async def generate_flashcards(self, calculation_id: str) -> List[Dict[str, Any]]:
        """
        Generate flashcards for a calculation and save them to MongoDB.
        
        Args:
            calculation_id: ID of the calculation
            
        Returns:
            List of generated flashcards
        """
        if not self.is_initialized:
            raise ValueError("Database adapters not initialized")
            
        try:
            # Get the calculation
            calculation = await self.mongo_adapter.get_calculation(calculation_id)
            if not calculation:
                logger.error(f"Calculation {calculation_id} not found")
                return []
                
            # Generate flashcards using vector adapter
            flashcards_data = await self.vector_adapter.generate_flashcards(
                calculation["expression"], calculation["result"]
            )
            
            # Save each flashcard to MongoDB
            saved_flashcards = []
            for fc_data in flashcards_data:
                flashcard_id = await self.mongo_adapter.save_flashcard(
                    calculation_id,
                    fc_data["front"],
                    fc_data["back"],
                    fc_data.get("metadata")
                )
                
                if flashcard_id:
                    # Add flashcard ID to the data
                    fc_data["flashcard_id"] = flashcard_id
                    saved_flashcards.append(fc_data)
                    
            return saved_flashcards
            
        except Exception as e:
            logger.error(f"Error generating flashcards for calculation {calculation_id}: {str(e)}")
            return []
    
    async def create_concept_node(self, name: str, 
                                description: str,
                                examples: List[str] = None,
                                metadata: Dict[str, Any] = None) -> Optional[str]:
        """
        Create a knowledge graph concept node in MongoDB.
        
        Args:
            name: Name of the concept
            description: Description of the concept
            examples: List of example expressions related to the concept
            metadata: Additional metadata about the concept
            
        Returns:
            ID of the created concept node or None if failed
        """
        if not self.is_initialized:
            raise ValueError("Database adapters not initialized")
            
        try:
            return await self.mongo_adapter.create_concept_node(
                name, description, examples, metadata
            )
        except Exception as e:
            logger.error(f"Error creating concept node: {str(e)}")
            return None
    
    async def delete_calculation(self, calculation_id: str) -> bool:
        """
        Delete a calculation and its associated vector from both databases.
        
        Args:
            calculation_id: ID of the calculation to delete
            
        Returns:
            True if successful, False otherwise
        """
        if not self.is_initialized:
            raise ValueError("Database adapters not initialized")
            
        try:
            # Delete from MongoDB
            # This is a placeholder - need to implement delete method in MongoDBAdapter
            # mongo_success = await self.mongo_adapter.delete_calculation(calculation_id)
            
            # For now, just log it
            logger.info(f"Would delete calculation {calculation_id} from MongoDB")
            mongo_success = True
            
            # Delete from Vector DB
            vector_success = await self.vector_adapter.delete_vector(calculation_id)
            
            return mongo_success and vector_success
            
        except Exception as e:
            logger.error(f"Error deleting calculation {calculation_id}: {str(e)}")
            return False
    
    def get_default_config(self) -> Dict[str, Any]:
        """
        Get default configuration for the adapter.
        
        Returns:
            Configuration dictionary
        """
        return {
            "mongodb": {
                "connection_string": "mongodb://localhost:27017",
                "database": "calculator_db"
            },
            "vector_db": {
                "index_path": "data/vector_index",
                "embedding_model": "sentence-transformers/all-MiniLM-L6-v2",
                "dimensions": 384
            }
        } 