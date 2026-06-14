# Vector Database Adapter for Calculator Integration
# Provides interface to FlashRAG's vector database functionality for Calculator data

from typing import Dict, List, Any, Optional, Tuple
import logging
import numpy as np
from datetime import datetime

logger = logging.getLogger(__name__)

class VectorDBAdapter:
    """
    Adapter for FlashRAG's vector database operations.
    This adapter provides methods to store and retrieve calculator expressions
    using vector embeddings for semantic search capabilities.
    """
    
    def __init__(self, vector_db_config: Dict[str, Any] = None):
        """
        Initialize the vector database adapter.
        
        Args:
            vector_db_config: Configuration for vector database connection
        """
        self.config = vector_db_config or {}
        self.vector_db = None
        self.embedding_model = None
        self.collection_name = "calculator_expressions"
        
    async def connect(self):
        """Connect to the vector database and initialize the embedding model."""
        try:
            # Import here to avoid circular imports
            from lightrag.kg import KnowledgeGraph
            from sentence_transformers import SentenceTransformer
            
            # Initialize vector database connection
            self.vector_db = KnowledgeGraph(**self.config)
            
            # Initialize embedding model
            model_name = self.config.get("embedding_model", "all-MiniLM-L6-v2")
            self.embedding_model = SentenceTransformer(model_name)
            
            # Ensure collection exists
            if not self.vector_db.has_collection(self.collection_name):
                self.vector_db.create_collection(
                    name=self.collection_name,
                    vector_dimension=self.embedding_model.get_sentence_embedding_dimension()
                )
            
            logger.info(f"Connected to vector database with collection: {self.collection_name}")
        except Exception as e:
            logger.error(f"Failed to connect to vector database: {str(e)}")
            raise
    
    async def close(self):
        """Close the vector database connection."""
        if self.vector_db:
            self.vector_db = None
            self.embedding_model = None
            logger.info("Closed vector database connection")
    
    async def generate_embedding(self, expression: str) -> np.ndarray:
        """
        Generate embedding vector for a mathematical expression.
        
        Args:
            expression: The mathematical expression
            
        Returns:
            Embedding vector as numpy array
        """
        if not self.embedding_model:
            raise ValueError("Embedding model not initialized")
            
        # Generate embedding
        embedding = self.embedding_model.encode(expression)
        return embedding
    
    async def save_calculation(self, calculation_id: str, user_id: str, 
                              expression: str, result: str,
                              metadata: Dict[str, Any] = None) -> str:
        """
        Save a calculation to the vector database.
        
        Args:
            calculation_id: ID from MongoDB (used as external ID)
            user_id: ID of the user who performed the calculation
            expression: The mathematical expression
            result: The calculated result
            metadata: Additional metadata about the calculation
            
        Returns:
            ID of the saved vector entry
        """
        try:
            # Generate embedding for the expression
            embedding = await self.generate_embedding(expression)
            
            # Prepare the data
            vector_data = {
                "mongodb_id": calculation_id,
                "user_id": user_id,
                "expression": expression,
                "result": result,
                "created_at": datetime.utcnow().isoformat(),
                "vector_embedding": embedding.tolist()
            }
            
            # Add metadata if provided
            if metadata:
                vector_data.update(metadata)
                
            # Insert into vector database
            vector_id = self.vector_db.add_node(
                collection=self.collection_name,
                properties=vector_data,
                vector=embedding
            )
            
            return vector_id
            
        except Exception as e:
            logger.error(f"Error saving calculation to vector database: {str(e)}")
            return None
    
    async def search_similar_expressions(self, expression: str, 
                                        limit: int = 5, 
                                        user_id: Optional[str] = None) -> List[Dict[str, Any]]:
        """
        Search for calculations with expressions similar to the given one.
        
        Args:
            expression: The expression to search for
            limit: Maximum number of results to return
            user_id: Optional user ID to filter results
            
        Returns:
            List of similar calculations with similarity scores
        """
        try:
            # Generate embedding for the query expression
            query_embedding = await self.generate_embedding(expression)
            
            # Prepare search filters
            filters = {}
            if user_id:
                filters["user_id"] = user_id
                
            # Perform vector similarity search
            search_results = self.vector_db.similarity_search(
                collection=self.collection_name,
                query_vector=query_embedding,
                top_k=limit,
                filters=filters
            )
            
            # Format results
            results = []
            for item in search_results:
                node_data = item.node.properties
                result = {
                    "id": node_data.get("mongodb_id"),
                    "vector_id": item.node.id,
                    "expression": node_data.get("expression"),
                    "result": node_data.get("result"),
                    "similarity_score": item.score,
                    "created_at": node_data.get("created_at")
                }
                results.append(result)
                
            return results
            
        except Exception as e:
            logger.error(f"Error searching similar expressions: {str(e)}")
            return []
    
    async def create_concept_node(self, concept_name: str, 
                                 description: str,
                                 properties: Dict[str, Any] = None) -> str:
        """
        Create a knowledge graph node for a mathematical concept.
        
        Args:
            concept_name: Name of the mathematical concept
            description: Description of the concept
            properties: Additional properties for the concept
            
        Returns:
            ID of the created concept node
        """
        try:
            # Generate embedding for the concept
            concept_embedding = await self.generate_embedding(f"{concept_name}: {description}")
            
            # Prepare concept data
            concept_data = {
                "name": concept_name,
                "description": description,
                "type": "mathematical_concept",
                "created_at": datetime.utcnow().isoformat()
            }
            
            # Add additional properties
            if properties:
                concept_data.update(properties)
                
            # Create concept node in knowledge graph
            concept_id = self.vector_db.add_node(
                collection="mathematical_concepts",
                properties=concept_data,
                vector=concept_embedding
            )
            
            return concept_id
            
        except Exception as e:
            logger.error(f"Error creating concept node: {str(e)}")
            return None
    
    async def link_calculation_to_concept(self, calculation_id: str, 
                                         concept_id: str,
                                         relationship_type: str = "APPLIES",
                                         properties: Dict[str, Any] = None) -> bool:
        """
        Link a calculation to a concept in the knowledge graph.
        
        Args:
            calculation_id: ID of the calculation node
            concept_id: ID of the concept node
            relationship_type: Type of relationship between calculation and concept
            properties: Additional properties for the relationship
            
        Returns:
            True if relationship was created successfully, False otherwise
        """
        try:
            # Prepare relationship properties
            rel_props = {
                "created_at": datetime.utcnow().isoformat()
            }
            
            # Add additional properties
            if properties:
                rel_props.update(properties)
                
            # Create relationship
            self.vector_db.add_edge(
                source_id=calculation_id,
                target_id=concept_id,
                edge_type=relationship_type,
                properties=rel_props
            )
            
            return True
            
        except Exception as e:
            logger.error(f"Error linking calculation to concept: {str(e)}")
            return False
    
    async def generate_flashcards_from_calculation(self, calculation_id: str, 
                                                 num_cards: int = 3) -> List[Dict[str, Any]]:
        """
        Generate flashcards from a calculation using FlashRAG's system.
        
        Args:
            calculation_id: ID of the calculation
            num_cards: Number of flashcards to generate
            
        Returns:
            List of generated flashcards
        """
        try:
            # Get calculation node
            calc_node = self.vector_db.get_node_by_id(calculation_id)
            if not calc_node:
                logger.error(f"Calculation node with ID {calculation_id} not found")
                return []
            
            # Get expression and result
            expression = calc_node.properties.get("expression")
            result = calc_node.properties.get("result")
            
            # Import here to avoid circular imports
            from lightrag.llm import LLMService
            
            # Initialize LLM service
            llm_service = LLMService()
            
            # Generate flashcards
            prompt = f"""
            Generate {num_cards} educational flashcards based on this mathematical calculation:
            Expression: {expression}
            Result: {result}
            
            Each flashcard should include:
            1. A question related to the mathematical concept
            2. The answer to the question
            3. An explanation of the concept
            
            Format each flashcard as a JSON object.
            """
            
            flashcard_text = await llm_service.generate_text(prompt)
            
            # Process generated flashcards
            # This is a simplified example - in reality, you'd need to parse the JSON from the LLM
            flashcards = []
            
            # Placeholder for flashcard parsing logic
            # In a real implementation, this would parse the LLM output into structured flashcards
            for i in range(num_cards):
                flashcard = {
                    "id": f"auto_gen_{calculation_id}_{i}",
                    "question": f"Generated question {i+1} about {expression}",
                    "answer": f"Generated answer {i+1} about {result}",
                    "source": f"Calculation: {expression} = {result}",
                    "calculation_id": calculation_id
                }
                flashcards.append(flashcard)
            
            return flashcards
            
        except Exception as e:
            logger.error(f"Error generating flashcards from calculation: {str(e)}")
            return [] 