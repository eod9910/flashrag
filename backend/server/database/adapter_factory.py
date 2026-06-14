# Adapter Factory for Calculator Integration
# Manages database adapters and provides a unified interface

from typing import Dict, Any, Optional
import logging
from .mongodb_adapter import MongoDBAdapter
from .vector_adapter import VectorDBAdapter

logger = logging.getLogger(__name__)

class DatabaseAdapterFactory:
    """
    Factory class that provides access to different database adapters
    required for the Calculator integration with FlashRAG.
    """
    
    def __init__(self, config: Dict[str, Any] = None):
        """
        Initialize the database adapter factory.
        
        Args:
            config: Configuration dictionary containing database connection settings
        """
        self.config = config or {}
        self._mongodb_adapter = None
        self._vector_adapter = None
        
    async def initialize(self):
        """Initialize and connect all adapters."""
        try:
            # Initialize MongoDB adapter
            mongodb_config = self.config.get('mongodb', {})
            self._mongodb_adapter = MongoDBAdapter(mongodb_config)
            await self._mongodb_adapter.connect()
            
            # Initialize Vector DB adapter
            vector_config = self.config.get('vector_db', {})
            self._vector_adapter = VectorDBAdapter(vector_config)
            await self._vector_adapter.connect()
            
            logger.info("All database adapters initialized successfully")
        except Exception as e:
            logger.error(f"Failed to initialize database adapters: {str(e)}")
            await self.close()
            raise
    
    async def close(self):
        """Close all database connections."""
        if self._mongodb_adapter:
            await self._mongodb_adapter.close()
            self._mongodb_adapter = None
            
        if self._vector_adapter:
            await self._vector_adapter.close()
            self._vector_adapter = None
            
        logger.info("All database connections closed")
    
    @property
    def mongodb(self) -> Optional[MongoDBAdapter]:
        """Get the MongoDB adapter."""
        if not self._mongodb_adapter:
            logger.warning("MongoDB adapter not initialized")
        return self._mongodb_adapter
    
    @property
    def vector_db(self) -> Optional[VectorDBAdapter]:
        """Get the Vector DB adapter."""
        if not self._vector_adapter:
            logger.warning("Vector DB adapter not initialized")
        return self._vector_adapter
    
    async def save_calculation_with_vectors(self, user_id: str, expression: str, 
                                           result: str, metadata: Dict[str, Any] = None) -> Dict[str, Any]:
        """
        Save a calculation to both MongoDB and Vector DB.
        
        Args:
            user_id: ID of the user who performed the calculation
            expression: The mathematical expression
            result: The calculated result
            metadata: Additional metadata about the calculation
            
        Returns:
            Dictionary containing both MongoDB ID and Vector DB ID
        """
        try:
            # Ensure adapters are initialized
            if not self._mongodb_adapter or not self._vector_adapter:
                raise ValueError("Database adapters not initialized")
                
            # Save to MongoDB first
            mongo_id = await self._mongodb_adapter.save_calculation(
                user_id=user_id,
                expression=expression,
                result=result,
                metadata=metadata
            )
            
            if not mongo_id:
                raise ValueError("Failed to save calculation to MongoDB")
                
            # Save to Vector DB with MongoDB ID as reference
            vector_id = await self._vector_adapter.save_calculation(
                calculation_id=str(mongo_id),
                user_id=user_id,
                expression=expression,
                result=result,
                metadata=metadata
            )
            
            return {
                "mongodb_id": str(mongo_id),
                "vector_id": vector_id,
                "user_id": user_id,
                "expression": expression,
                "result": result
            }
            
        except Exception as e:
            logger.error(f"Error saving calculation to databases: {str(e)}")
            return None
    
    async def get_calculation(self, calculation_id: str) -> Dict[str, Any]:
        """
        Get a calculation by ID from MongoDB.
        
        Args:
            calculation_id: ID of the calculation
            
        Returns:
            Calculation data as dictionary
        """
        if not self._mongodb_adapter:
            raise ValueError("MongoDB adapter not initialized")
            
        return await self._mongodb_adapter.get_calculation(calculation_id)
    
    async def search_calculations(self, query: str, user_id: Optional[str] = None, 
                                 limit: int = 10, search_type: str = "semantic") -> Dict[str, Any]:
        """
        Search for calculations using either MongoDB or Vector DB.
        
        Args:
            query: Search query (expression or partial expression)
            user_id: Optional user ID to filter results
            limit: Maximum number of results to return
            search_type: Type of search to perform ("semantic" or "text")
            
        Returns:
            Dictionary containing search results and metadata
        """
        try:
            results = []
            
            if search_type == "semantic" and self._vector_adapter:
                # Use vector DB for semantic search
                vector_results = await self._vector_adapter.search_similar_expressions(
                    expression=query,
                    limit=limit,
                    user_id=user_id
                )
                
                results = vector_results
                search_method = "vector_similarity"
                
            elif self._mongodb_adapter:
                # Use MongoDB for text search
                mongo_results = await self._mongodb_adapter.search_calculations(
                    expression=query,
                    user_id=user_id,
                    limit=limit
                )
                
                results = mongo_results
                search_method = "text_match"
                
            else:
                raise ValueError("No suitable adapter initialized for search")
                
            return {
                "query": query,
                "search_type": search_type,
                "search_method": search_method,
                "user_filter": user_id is not None,
                "count": len(results),
                "results": results
            }
            
        except Exception as e:
            logger.error(f"Error searching calculations: {str(e)}")
            return {
                "query": query,
                "error": str(e),
                "count": 0,
                "results": []
            }
    
    async def generate_flashcards(self, calculation_id: str, num_cards: int = 3) -> Dict[str, Any]:
        """
        Generate flashcards from a calculation.
        
        Args:
            calculation_id: ID of the calculation
            num_cards: Number of flashcards to generate
            
        Returns:
            Dictionary containing generated flashcards and metadata
        """
        try:
            if not self._vector_adapter:
                raise ValueError("Vector DB adapter not initialized")
                
            # Get calculation data
            calculation = await self.get_calculation(calculation_id)
            if not calculation:
                raise ValueError(f"Calculation with ID {calculation_id} not found")
                
            # Generate flashcards
            flashcards = await self._vector_adapter.generate_flashcards_from_calculation(
                calculation_id=calculation_id,
                num_cards=num_cards
            )
            
            return {
                "calculation_id": calculation_id,
                "expression": calculation.get("expression"),
                "count": len(flashcards),
                "flashcards": flashcards
            }
            
        except Exception as e:
            logger.error(f"Error generating flashcards: {str(e)}")
            return {
                "calculation_id": calculation_id,
                "error": str(e),
                "count": 0,
                "flashcards": []
            } 