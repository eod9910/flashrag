# MongoDB Adapter for Calculator Integration
# Handles storage and retrieval of calculation data in MongoDB

from typing import Dict, Any, List, Optional
import logging
import datetime
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from bson.objectid import ObjectId

logger = logging.getLogger(__name__)

class MongoDBAdapter:
    """
    Adapter for MongoDB operations related to calculator data.
    Provides methods for storing, retrieving, and searching calculations.
    """
    
    def __init__(self, config: Dict[str, Any] = None):
        """
        Initialize the MongoDB adapter.
        
        Args:
            config: Configuration dictionary containing MongoDB connection settings
        """
        self.config = config or {}
        self.client = None
        self.db = None
        self.calculations_collection = None
        self.flashcards_collection = None
        self.concepts_collection = None
        
    async def connect(self) -> bool:
        """
        Connect to MongoDB.
        
        Returns:
            True if connection successful, False otherwise
        """
        try:
            # Get connection details from config
            connection_string = self.config.get("connection_string", "mongodb://localhost:27017")
            db_name = self.config.get("database", "calculator_db")
            
            # Connect to MongoDB
            self.client = AsyncIOMotorClient(connection_string)
            self.db = self.client[db_name]
            
            # Set up collections
            self.calculations_collection = self.db["calculations"]
            self.flashcards_collection = self.db["flashcards"]
            self.concepts_collection = self.db["concepts"]
            
            # Create indexes for efficient searching
            await self.calculations_collection.create_index("user_id")
            await self.calculations_collection.create_index("expression")
            await self.calculations_collection.create_index("created_at")
            
            # Test connection
            await self.client.admin.command("ping")
            logger.info(f"Connected to MongoDB: {db_name}")
            return True
            
        except Exception as e:
            logger.error(f"Failed to connect to MongoDB: {str(e)}")
            if self.client:
                self.client.close()
                self.client = None
            return False
    
    async def close(self) -> None:
        """Close the MongoDB connection."""
        if self.client:
            self.client.close()
            self.client = None
            self.db = None
            self.calculations_collection = None
            self.flashcards_collection = None
            self.concepts_collection = None
            logger.info("MongoDB connection closed")
    
    async def save_calculation(self, user_id: str, expression: str, 
                              result: str, metadata: Dict[str, Any] = None) -> str:
        """
        Save a calculation to MongoDB.
        
        Args:
            user_id: ID of the user who performed the calculation
            expression: The mathematical expression
            result: The calculated result
            metadata: Additional metadata about the calculation
            
        Returns:
            ObjectId of the inserted document (as string)
        """
        if not self.calculations_collection:
            raise ValueError("Not connected to MongoDB")
            
        # Prepare document
        doc = {
            "user_id": user_id,
            "expression": expression,
            "result": result,
            "created_at": datetime.datetime.utcnow(),
            "metadata": metadata or {}
        }
        
        # Insert document
        result = await self.calculations_collection.insert_one(doc)
        inserted_id = str(result.inserted_id)
        logger.debug(f"Saved calculation to MongoDB: {inserted_id}")
        
        return inserted_id
    
    async def get_calculation(self, calculation_id: str) -> Optional[Dict[str, Any]]:
        """
        Get a calculation by ID.
        
        Args:
            calculation_id: ID of the calculation
            
        Returns:
            Calculation data as dictionary or None if not found
        """
        if not self.calculations_collection:
            raise ValueError("Not connected to MongoDB")
            
        try:
            obj_id = ObjectId(calculation_id)
            result = await self.calculations_collection.find_one({"_id": obj_id})
            
            if result:
                # Convert ObjectId to string for JSON serialization
                result["_id"] = str(result["_id"])
                return result
            return None
            
        except Exception as e:
            logger.error(f"Error retrieving calculation {calculation_id}: {str(e)}")
            return None
    
    async def get_user_calculations(self, user_id: str, 
                                   limit: int = 20, 
                                   offset: int = 0,
                                   sort_by: str = "created_at",
                                   sort_dir: int = -1) -> List[Dict[str, Any]]:
        """
        Get calculations for a specific user.
        
        Args:
            user_id: ID of the user
            limit: Maximum number of results to return
            offset: Number of results to skip
            sort_by: Field to sort by
            sort_dir: Sort direction (1 for ascending, -1 for descending)
            
        Returns:
            List of calculation dictionaries
        """
        if not self.calculations_collection:
            raise ValueError("Not connected to MongoDB")
            
        try:
            cursor = self.calculations_collection.find({"user_id": user_id})
            cursor = cursor.sort(sort_by, sort_dir).skip(offset).limit(limit)
            
            results = []
            async for doc in cursor:
                # Convert ObjectId to string for JSON serialization
                doc["_id"] = str(doc["_id"])
                results.append(doc)
                
            return results
            
        except Exception as e:
            logger.error(f"Error retrieving calculations for user {user_id}: {str(e)}")
            return []
    
    async def search_calculations(self, expression: str, 
                                 user_id: Optional[str] = None,
                                 limit: int = 10) -> List[Dict[str, Any]]:
        """
        Search for calculations by expression.
        
        Args:
            expression: Search query (partial or complete expression)
            user_id: Optional user ID to filter results
            limit: Maximum number of results to return
            
        Returns:
            List of matching calculations
        """
        if not self.calculations_collection:
            raise ValueError("Not connected to MongoDB")
            
        try:
            # Build query
            query = {"expression": {"$regex": expression, "$options": "i"}}
            if user_id:
                query["user_id"] = user_id
                
            # Execute query
            cursor = self.calculations_collection.find(query).limit(limit)
            
            results = []
            async for doc in cursor:
                # Convert ObjectId to string for JSON serialization
                doc["_id"] = str(doc["_id"])
                results.append(doc)
                
            return results
            
        except Exception as e:
            logger.error(f"Error searching calculations: {str(e)}")
            return []
    
    async def save_flashcard(self, calculation_id: str, 
                            front: str, 
                            back: str, 
                            metadata: Dict[str, Any] = None) -> str:
        """
        Save a flashcard linked to a calculation.
        
        Args:
            calculation_id: ID of the calculation this flashcard is based on
            front: Front content of the flashcard
            back: Back content of the flashcard
            metadata: Additional metadata about the flashcard
            
        Returns:
            ObjectId of the inserted document (as string)
        """
        if not self.flashcards_collection:
            raise ValueError("Not connected to MongoDB")
            
        try:
            # Get user_id from the linked calculation
            calculation = await self.get_calculation(calculation_id)
            user_id = calculation.get("user_id") if calculation else None
            
            # Prepare document
            doc = {
                "calculation_id": calculation_id,
                "user_id": user_id,
                "front": front,
                "back": back,
                "created_at": datetime.datetime.utcnow(),
                "metadata": metadata or {}
            }
            
            # Insert document
            result = await self.flashcards_collection.insert_one(doc)
            inserted_id = str(result.inserted_id)
            logger.debug(f"Saved flashcard to MongoDB: {inserted_id}")
            
            return inserted_id
            
        except Exception as e:
            logger.error(f"Error saving flashcard: {str(e)}")
            return None
    
    async def get_calculation_flashcards(self, calculation_id: str) -> List[Dict[str, Any]]:
        """
        Get all flashcards linked to a calculation.
        
        Args:
            calculation_id: ID of the calculation
            
        Returns:
            List of flashcard dictionaries
        """
        if not self.flashcards_collection:
            raise ValueError("Not connected to MongoDB")
            
        try:
            cursor = self.flashcards_collection.find({"calculation_id": calculation_id})
            
            results = []
            async for doc in cursor:
                # Convert ObjectId to string for JSON serialization
                doc["_id"] = str(doc["_id"])
                results.append(doc)
                
            return results
            
        except Exception as e:
            logger.error(f"Error retrieving flashcards for calculation {calculation_id}: {str(e)}")
            return []
    
    async def create_concept_node(self, name: str, 
                                description: str, 
                                examples: List[str] = None,
                                metadata: Dict[str, Any] = None) -> str:
        """
        Create a concept node for knowledge graph.
        
        Args:
            name: Name of the concept
            description: Description of the concept
            examples: List of example expressions related to the concept
            metadata: Additional metadata about the concept
            
        Returns:
            ObjectId of the inserted document (as string)
        """
        if not self.concepts_collection:
            raise ValueError("Not connected to MongoDB")
            
        try:
            # Prepare document
            doc = {
                "name": name,
                "description": description,
                "examples": examples or [],
                "linked_calculations": [],
                "created_at": datetime.datetime.utcnow(),
                "updated_at": datetime.datetime.utcnow(),
                "metadata": metadata or {}
            }
            
            # Insert document
            result = await self.concepts_collection.insert_one(doc)
            inserted_id = str(result.inserted_id)
            logger.debug(f"Created concept node in MongoDB: {inserted_id}")
            
            return inserted_id
            
        except Exception as e:
            logger.error(f"Error creating concept node: {str(e)}")
            return None
    
    async def link_calculation_to_concept(self, calculation_id: str, concept_id: str) -> bool:
        """
        Link a calculation to a concept node.
        
        Args:
            calculation_id: ID of the calculation
            concept_id: ID of the concept
            
        Returns:
            True if successful, False otherwise
        """
        if not self.concepts_collection:
            raise ValueError("Not connected to MongoDB")
            
        try:
            # Update concept document to add calculation to linked_calculations
            concept_obj_id = ObjectId(concept_id)
            result = await self.concepts_collection.update_one(
                {"_id": concept_obj_id},
                {
                    "$addToSet": {"linked_calculations": calculation_id},
                    "$set": {"updated_at": datetime.datetime.utcnow()}
                }
            )
            
            if result.modified_count > 0:
                logger.debug(f"Linked calculation {calculation_id} to concept {concept_id}")
                return True
            else:
                logger.warning(f"Failed to link calculation {calculation_id} to concept {concept_id}")
                return False
                
        except Exception as e:
            logger.error(f"Error linking calculation to concept: {str(e)}")
            return False
    
    async def get_concepts_for_calculation(self, calculation_id: str) -> List[Dict[str, Any]]:
        """
        Get all concepts linked to a calculation.
        
        Args:
            calculation_id: ID of the calculation
            
        Returns:
            List of concept dictionaries
        """
        if not self.concepts_collection:
            raise ValueError("Not connected to MongoDB")
            
        try:
            cursor = self.concepts_collection.find({"linked_calculations": calculation_id})
            
            results = []
            async for doc in cursor:
                # Convert ObjectId to string for JSON serialization
                doc["_id"] = str(doc["_id"])
                results.append(doc)
                
            return results
            
        except Exception as e:
            logger.error(f"Error retrieving concepts for calculation {calculation_id}: {str(e)}")
            return []

# Future functions to be implemented
    
async def generate_math_embedding(expression: str) -> List[float]:
    """
    Generate vector embedding for a mathematical expression.
    This will be implemented in the future.
    """
    # Placeholder for future implementation
    return [0.0] * 768  # Placeholder 768-dimensional vector

async def create_concept_node(variable_data: Dict[str, Any]) -> str:
    """
    Create a concept node in the knowledge graph.
    This will be implemented in the future.
    """
    # Placeholder for future implementation
    return "concept-node-placeholder-id" 