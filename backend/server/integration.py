"""
Calculator-FlashRAG Integration
Main integration module for connecting Calculator application with FlashRAG system
"""

import logging
import os
import json
import asyncio
from typing import Dict, List, Any, Optional
from datetime import datetime
from functools import wraps

from .database.adapter import CalculatorAdapter
from .config import get_settings

logger = logging.getLogger(__name__)

class CalculatorIntegration:
    """
    Main integration controller for Calculator-FlashRAG connection
    Manages the connection between the two systems and provides APIs
    for calculation storage, retrieval, and educational feature generation
    """
    
    def __init__(self):
        """Initialize the integration controller"""
        self.settings = get_settings()
        
        # Load configuration
        self.config = self._load_config()
        
        # Initialize adapter
        self.adapter = CalculatorAdapter(self.config)
        self.initialized = False
    
    def _load_config(self) -> Dict[str, Any]:
        """Load configuration from settings or environment variables"""
        config = CalculatorAdapter.get_default_config()
        
        # Override with settings if available
        if hasattr(self.settings, "calculator_integration"):
            integration_config = self.settings.calculator_integration
            
            if hasattr(integration_config, "mongodb"):
                config["mongodb"].update(integration_config.mongodb)
                
            if hasattr(integration_config, "vector_db"):
                config["vector_db"].update(integration_config.vector_db)
        
        return config
    
    async def initialize(self) -> bool:
        """
        Initialize the integration system
        
        Returns:
            True if initialization successful, False otherwise
        """
        if self.initialized:
            return True
            
        try:
            success = await self.adapter.initialize()
            if success:
                self.initialized = True
                logger.info("Calculator integration initialized successfully")
            else:
                logger.error("Failed to initialize calculator integration")
            
            return success
            
        except Exception as e:
            logger.error(f"Error initializing calculator integration: {str(e)}")
            return False
    
    async def shutdown(self) -> None:
        """Close all connections and cleanup resources"""
        if not self.initialized:
            return
            
        try:
            await self.adapter.close()
            self.initialized = False
            logger.info("Calculator integration shutdown complete")
        except Exception as e:
            logger.error(f"Error during calculator integration shutdown: {str(e)}")
    
    def require_init(func):
        """Decorator to ensure the integration is initialized before operation"""
        @wraps(func)
        async def wrapper(self, *args, **kwargs):
            if not self.initialized:
                await self.initialize()
                if not self.initialized:
                    raise RuntimeError("Calculator integration not initialized")
            return await func(self, *args, **kwargs)
        return wrapper
    
    @require_init
    async def process_calculation(self, user_id: str,
                               expression: str,
                               result: str,
                               explanation: Optional[str] = None,
                               tags: Optional[List[str]] = None) -> Dict[str, Any]:
        """
        Process and store a calculation with vector embedding
        
        Args:
            user_id: ID of the user who performed the calculation
            expression: The mathematical expression
            result: The calculated result
            explanation: Optional explanation of the calculation
            tags: Optional list of tags for categorization
            
        Returns:
            Dictionary containing calculation data and storage results
        """
        try:
            # Save calculation
            result_data = await self.adapter.save_calculation(
                user_id=user_id,
                expression=expression,
                result=result,
                explanation=explanation,
                tags=tags
            )
            
            return result_data
            
        except Exception as e:
            logger.error(f"Error processing calculation: {str(e)}")
            return {"success": False, "error": str(e)}
    
    @require_init
    async def get_calculation_history(self, user_id: str,
                                   limit: int = 50,
                                   offset: int = 0) -> List[Dict[str, Any]]:
        """
        Get calculation history for a user
        
        Args:
            user_id: ID of the user
            limit: Maximum number of results
            offset: Pagination offset
            
        Returns:
            List of calculation records
        """
        try:
            calculations = await self.adapter.get_user_calculations(
                user_id=user_id,
                limit=limit,
                offset=offset,
                sort_by="created_at",
                sort_dir="desc"
            )
            
            return calculations
            
        except Exception as e:
            logger.error(f"Error fetching calculation history: {str(e)}")
            return []
    
    @require_init
    async def search_calculations(self, query: str,
                               user_id: Optional[str] = None,
                               limit: int = 10) -> List[Dict[str, Any]]:
        """
        Search for calculations using semantic similarity
        
        Args:
            query: Search query (can be expression or natural language)
            user_id: Optional user ID to limit search to specific user
            limit: Maximum number of results
            
        Returns:
            List of calculation records with similarity scores
        """
        try:
            results = await self.adapter.search_calculations(
                query=query,
                user_id=user_id,
                limit=limit
            )
            
            return results
            
        except Exception as e:
            logger.error(f"Error searching calculations: {str(e)}")
            return []
    
    @require_init
    async def generate_learning_materials(self, calculation_id: str) -> Dict[str, Any]:
        """
        Generate learning materials (flashcards, explanations) for a calculation
        
        Args:
            calculation_id: ID of the calculation
            
        Returns:
            Dictionary containing generated learning materials
        """
        try:
            # Get the calculation
            calculation = await self.adapter.get_calculation(calculation_id)
            if not calculation:
                return {"success": False, "error": "Calculation not found"}
                
            # Generate flashcards
            flashcards = await self.adapter.generate_flashcards(
                calculation_id=calculation_id,
                num_cards=3
            )
            
            # Identify mathematical concepts
            # This could use an LLM or rule-based system in the future
            concepts = []
            expression = calculation.get("expression", "")
            
            # Return combined results
            return {
                "success": True,
                "calculation_id": calculation_id,
                "flashcards": flashcards,
                "concepts": concepts
            }
            
        except Exception as e:
            logger.error(f"Error generating learning materials: {str(e)}")
            return {"success": False, "error": str(e)}
    
    @require_init
    async def create_math_concept(self, concept_name: str,
                               description: str,
                               calculation_ids: List[str] = None) -> Dict[str, Any]:
        """
        Create a mathematical concept node in the knowledge graph
        
        Args:
            concept_name: Name of the concept
            description: Description of the concept
            calculation_ids: IDs of calculations that demonstrate this concept
            
        Returns:
            Dictionary containing concept data and creation status
        """
        try:
            concept_id = await self.adapter.create_concept_node(
                concept_name=concept_name,
                description=description,
                calculation_ids=calculation_ids or []
            )
            
            if concept_id:
                return {
                    "success": True,
                    "concept_id": concept_id,
                    "name": concept_name
                }
            else:
                return {"success": False, "error": "Failed to create concept"}
                
        except Exception as e:
            logger.error(f"Error creating math concept: {str(e)}")
            return {"success": False, "error": str(e)}
    
    @require_init
    async def delete_calculation(self, calculation_id: str) -> Dict[str, Any]:
        """
        Delete a calculation and its associated data
        
        Args:
            calculation_id: ID of the calculation to delete
            
        Returns:
            Dictionary containing deletion status
        """
        try:
            success = await self.adapter.delete_calculation(calculation_id)
            
            if success:
                return {"success": True, "deleted_id": calculation_id}
            else:
                return {"success": False, "error": "Failed to delete calculation"}
                
        except Exception as e:
            logger.error(f"Error deleting calculation: {str(e)}")
            return {"success": False, "error": str(e)}

# Global instance for application usage
_integration = None

async def get_integration() -> CalculatorIntegration:
    """
    Get or create the global integration instance
    
    Returns:
        Initialized CalculatorIntegration instance
    """
    global _integration
    
    if _integration is None:
        _integration = CalculatorIntegration()
        await _integration.initialize()
        
    return _integration

async def shutdown_integration() -> None:
    """Shutdown the global integration instance"""
    global _integration
    
    if _integration is not None:
        await _integration.shutdown()
        _integration = None 