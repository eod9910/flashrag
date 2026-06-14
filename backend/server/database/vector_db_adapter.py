# Vector DB Adapter for Calculator Integration
# Handles vector embeddings and semantic search capabilities

from typing import Dict, List, Any, Optional, Tuple, Union
import logging
import os
import numpy as np
from sentence_transformers import SentenceTransformer
import json
import uuid
import time
from datetime import datetime

logger = logging.getLogger(__name__)

class VectorDBAdapter:
    """
    Adapter for vector database operations related to calculator data.
    Provides methods for storing, retrieving and searching calculations using vector embeddings.
    """
    
    def __init__(self, config: Dict[str, Any] = None):
        """
        Initialize the Vector DB adapter.
        
        Args:
            config: Configuration dictionary containing Vector DB settings
        """
        self.config = config or {}
        self.embedding_model = None
        self.vector_store = None
        self.vector_dim = None
        self.index_name = self.config.get("index_name", "calculator_vectors")
        self.storage_path = self.config.get("storage_path", "data/embeddings/calculator")
        self.embedding_model_name = self.config.get("embedding_model", "all-MiniLM-L6-v2")
        
    async def connect(self) -> bool:
        """
        Initialize the vector database and embedding model.
        
        Returns:
            True if connection successful, False otherwise
        """
        try:
            # Load embedding model
            self._load_embedding_model()
            
            # Initialize vector store
            self._initialize_vector_store()
            
            logger.info(f"Vector DB initialized with model: {self.embedding_model_name}")
            return True
            
        except Exception as e:
            logger.error(f"Failed to initialize Vector DB: {str(e)}")
            return False
    
    def _load_embedding_model(self) -> None:
        """Load the sentence transformer embedding model."""
        try:
            self.embedding_model = SentenceTransformer(self.embedding_model_name)
            self.vector_dim = self.embedding_model.get_sentence_embedding_dimension()
            logger.info(f"Loaded embedding model with dimension: {self.vector_dim}")
        except Exception as e:
            logger.error(f"Error loading embedding model: {str(e)}")
            raise
    
    def _initialize_vector_store(self) -> None:
        """Initialize the vector store (FAISS or similar)."""
        try:
            # Ensure storage directory exists
            os.makedirs(self.storage_path, exist_ok=True)
            
            # Initialize FAISS index
            import faiss
            
            # Check if index already exists
            index_path = os.path.join(self.storage_path, f"{self.index_name}.index")
            metadata_path = os.path.join(self.storage_path, f"{self.index_name}.json")
            
            if os.path.exists(index_path) and os.path.exists(metadata_path):
                # Load existing index
                self.vector_store = faiss.read_index(index_path)
                
                # Load metadata
                with open(metadata_path, 'r') as f:
                    self.metadata = json.load(f)
                
                logger.info(f"Loaded existing vector index with {self.vector_store.ntotal} vectors")
            else:
                # Create new index
                self.vector_store = faiss.IndexFlatL2(self.vector_dim)
                
                # Initialize metadata
                self.metadata = {
                    "created_at": datetime.now().isoformat(),
                    "vector_dim": self.vector_dim,
                    "model": self.embedding_model_name,
                    "items": []  # List to store metadata about indexed items
                }
                
                # Save metadata
                with open(metadata_path, 'w') as f:
                    json.dump(self.metadata, f)
                
                logger.info(f"Created new vector index with dimension {self.vector_dim}")
        
        except ImportError:
            logger.error("FAISS library not installed. Please install it using 'pip install faiss-cpu' or 'pip install faiss-gpu'")
            raise
        except Exception as e:
            logger.error(f"Error initializing vector store: {str(e)}")
            raise
    
    async def close(self) -> None:
        """Close the vector database connection and save state."""
        try:
            if self.vector_store:
                # Save index
                import faiss
                index_path = os.path.join(self.storage_path, f"{self.index_name}.index")
                faiss.write_index(self.vector_store, index_path)
                
                # Save metadata
                metadata_path = os.path.join(self.storage_path, f"{self.index_name}.json")
                with open(metadata_path, 'w') as f:
                    json.dump(self.metadata, f)
                
                logger.info(f"Saved vector index with {self.vector_store.ntotal} vectors")
                
                # Clear references
                self.vector_store = None
                self.metadata = None
                
            if self.embedding_model:
                self.embedding_model = None
                
            logger.info("Vector DB connection closed")
            
        except Exception as e:
            logger.error(f"Error closing Vector DB: {str(e)}")
    
    def _generate_embedding(self, text: str) -> np.ndarray:
        """
        Generate embedding vector for a text string.
        
        Args:
            text: The text to embed
            
        Returns:
            Numpy array containing the embedding vector
        """
        if not self.embedding_model:
            raise ValueError("Embedding model not initialized")
            
        # Generate embedding
        embedding = self.embedding_model.encode(text, show_progress_bar=False)
        return embedding
    
    async def save_vector(self, calculation_id: str, 
                         expression: str, 
                         result: str, 
                         explanation: Optional[str] = None) -> str:
        """
        Generate and save vector embeddings for a calculation.
        
        Args:
            calculation_id: ID of the calculation in MongoDB
            expression: The mathematical expression
            result: The calculated result
            explanation: Optional explanation of the calculation
            
        Returns:
            Vector ID (UUID string)
        """
        if not self.vector_store or not self.embedding_model:
            raise ValueError("Vector DB not initialized")
            
        try:
            # Create combined text for embedding
            combined_text = f"Expression: {expression} Result: {result}"
            if explanation:
                combined_text += f" Explanation: {explanation}"
                
            # Generate embedding
            embedding = self._generate_embedding(combined_text)
            
            # Convert to proper format and add to index
            vector_np = np.array([embedding]).astype('float32')
            
            # Generate vector ID
            vector_id = str(uuid.uuid4())
            
            # Add to FAISS index
            self.vector_store.add(vector_np)
            
            # Add metadata
            vector_index = len(self.metadata["items"])
            self.metadata["items"].append({
                "id": vector_id,
                "calculation_id": calculation_id,
                "expression": expression,
                "result": result,
                "has_explanation": explanation is not None,
                "index": vector_index,
                "created_at": datetime.now().isoformat()
            })
            
            logger.debug(f"Saved vector for calculation {calculation_id} with vector_id {vector_id}")
            return vector_id
            
        except Exception as e:
            logger.error(f"Error saving vector: {str(e)}")
            raise
    
    async def search_similar(self, query: str, 
                            limit: int = 5, 
                            threshold: float = 0.7) -> List[Dict[str, Any]]:
        """
        Search for similar calculations using vector similarity.
        
        Args:
            query: Search query (can be mathematical expression or natural language)
            limit: Maximum number of results to return
            threshold: Similarity threshold (0-1, higher is more strict)
            
        Returns:
            List of similar calculation metadata with similarity scores
        """
        if not self.vector_store or not self.embedding_model:
            raise ValueError("Vector DB not initialized")
            
        if self.vector_store.ntotal == 0:
            # No vectors in the index yet
            return []
            
        try:
            # Generate query embedding
            query_embedding = self._generate_embedding(query)
            query_np = np.array([query_embedding]).astype('float32')
            
            # Search the index
            limit = min(limit, self.vector_store.ntotal)  # Cannot request more than we have
            distances, indices = self.vector_store.search(query_np, limit)
            
            # Process results
            results = []
            for i, (distance, idx) in enumerate(zip(distances[0], indices[0])):
                if idx >= len(self.metadata["items"]):
                    logger.warning(f"Index {idx} out of bounds for metadata items")
                    continue
                    
                # Convert distance to similarity score (FAISS uses L2 distance)
                # Lower distance = higher similarity
                similarity = 1.0 - min(distance / 100.0, 1.0)  # Normalize to 0-1
                
                if similarity >= threshold:
                    item_metadata = self.metadata["items"][idx]
                    results.append({
                        "vector_id": item_metadata["id"],
                        "calculation_id": item_metadata["calculation_id"],
                        "expression": item_metadata["expression"],
                        "result": item_metadata["result"],
                        "has_explanation": item_metadata["has_explanation"],
                        "similarity": round(float(similarity), 4),
                        "created_at": item_metadata["created_at"]
                    })
            
            # Sort by similarity (highest first)
            results.sort(key=lambda x: x["similarity"], reverse=True)
            return results
            
        except Exception as e:
            logger.error(f"Error searching vectors: {str(e)}")
            return []
    
    async def generate_flashcards(self, calculation_id: str, 
                                expression: str, 
                                result: str, 
                                explanation: Optional[str] = None,
                                num_cards: int = 3) -> List[Dict[str, str]]:
        """
        Generate flashcards from a calculation using semantic understanding.
        
        Args:
            calculation_id: ID of the calculation
            expression: The mathematical expression
            result: The calculated result
            explanation: Optional explanation of the calculation
            num_cards: Number of flashcards to generate
            
        Returns:
            List of flashcards dicts with 'front' and 'back' fields
        """
        try:
            # Use semantic search to find similar calculations
            similar_calcs = await self.search_similar(expression, limit=5)
            
            # Check if we found any similar calculations
            if not similar_calcs:
                # Generate basic flashcards without context
                return self._generate_basic_flashcards(expression, result, explanation)
            
            # Check if we have an LLM adapter
            llm_adapter = self._get_llm_adapter()
            if not llm_adapter:
                # Fall back to basic flashcard generation
                return self._generate_basic_flashcards(expression, result, explanation)
            
            # Generate context from similar calculations
            context = self._generate_context_from_similar(similar_calcs)
            
            # Use LLM to generate flashcards
            prompt = f"""
            Generate {num_cards} educational flashcards based on this mathematical calculation:
            Expression: {expression}
            Result: {result}
            {"Explanation: " + explanation if explanation else ""}
            
            Similar calculation context:
            {context}
            
            Each flashcard should have a front (question) and back (answer) side.
            Focus on different aspects of the mathematical concepts involved.
            Output in JSON format as a list of objects with 'front' and 'back' fields.
            """
            
            flashcards = await llm_adapter.generate_with_context(prompt, max_tokens=500)
            
            # Parse the LLM output as JSON
            try:
                if isinstance(flashcards, str):
                    # Extract JSON if surrounded by markdown code blocks or other text
                    import re
                    json_match = re.search(r'```(?:json)?\s*([\s\S]*?)\s*```', flashcards)
                    if json_match:
                        flashcards = json_match.group(1)
                    
                    # Try to clean up the output
                    flashcards = flashcards.strip()
                    if not flashcards.startswith('['):
                        flashcards = '[' + flashcards
                    if not flashcards.endswith(']'):
                        flashcards = flashcards + ']'
                        
                    parsed_cards = json.loads(flashcards)
                else:
                    parsed_cards = flashcards
                    
                # Validate card format
                valid_cards = []
                for card in parsed_cards:
                    if isinstance(card, dict) and 'front' in card and 'back' in card:
                        valid_cards.append({
                            'front': str(card['front']),
                            'back': str(card['back'])
                        })
                
                if valid_cards:
                    return valid_cards
                    
            except Exception as e:
                logger.error(f"Error parsing LLM flashcard output: {str(e)}")
            
            # Fall back to basic flashcards if parsing failed
            return self._generate_basic_flashcards(expression, result, explanation)
            
        except Exception as e:
            logger.error(f"Error generating flashcards: {str(e)}")
            return self._generate_basic_flashcards(expression, result, explanation)
    
    def _generate_basic_flashcards(self, expression: str, 
                                  result: str, 
                                  explanation: Optional[str] = None) -> List[Dict[str, str]]:
        """Generate basic flashcards when advanced generation fails."""
        cards = [
            {
                "front": f"Calculate: {expression}",
                "back": f"Result: {result}"
            },
            {
                "front": f"What is the result of {expression}?",
                "back": f"{result}"
            }
        ]
        
        if explanation:
            cards.append({
                "front": f"Explain how to solve: {expression}",
                "back": explanation
            })
            
        return cards
    
    def _generate_context_from_similar(self, similar_calcs: List[Dict[str, Any]]) -> str:
        """Generate context string from similar calculations."""
        context = "Similar calculations:\n"
        for i, calc in enumerate(similar_calcs[:3]):  # Use top 3 similar calculations
            context += f"{i+1}. Expression: {calc['expression']} → Result: {calc['result']}\n"
        return context
    
    def _get_llm_adapter(self) -> Any:
        """Get LLM adapter if available in the environment."""
        try:
            # Import dynamically to avoid hard dependency
            from langchain.llms import OpenAI
            from langchain.prompts import PromptTemplate
            
            # Create a simple adapter class for LLM interactions
            class SimpleLLMAdapter:
                def __init__(self):
                    api_key = os.environ.get("OPENAI_API_KEY")
                    if not api_key:
                        logger.warning("No OpenAI API key found in environment")
                        return None
                        
                    self.llm = OpenAI(temperature=0.7, max_tokens=500)
                
                async def generate_with_context(self, prompt, max_tokens=500):
                    try:
                        result = self.llm(prompt)
                        return result
                    except Exception as e:
                        logger.error(f"Error generating with LLM: {str(e)}")
                        return None
            
            return SimpleLLMAdapter()
            
        except ImportError:
            logger.warning("LangChain not available, using basic flashcard generation")
            return None
        except Exception as e:
            logger.error(f"Error setting up LLM adapter: {str(e)}")
            return None
    
    async def delete_vector(self, vector_id: str) -> bool:
        """
        Delete a vector from the database.
        
        Args:
            vector_id: ID of the vector to delete
            
        Returns:
            True if successful, False otherwise
        """
        if not self.vector_store:
            raise ValueError("Vector DB not initialized")
            
        try:
            # Find the vector in metadata
            vector_index = None
            for i, item in enumerate(self.metadata["items"]):
                if item["id"] == vector_id:
                    vector_index = item["index"]
                    break
                    
            if vector_index is None:
                logger.warning(f"Vector ID {vector_id} not found in metadata")
                return False
                
            # Currently FAISS doesn't support direct deletion without rebuilding
            # Flag it as deleted in metadata
            self.metadata["items"][vector_index]["deleted"] = True
            logger.info(f"Marked vector {vector_id} as deleted")
            
            # TODO: Periodically compact the index to actually remove deleted vectors
            return True
            
        except Exception as e:
            logger.error(f"Error deleting vector: {str(e)}")
            return False
    
    async def get_vector_metadata(self, vector_id: str) -> Optional[Dict[str, Any]]:
        """
        Get metadata for a vector.
        
        Args:
            vector_id: ID of the vector
            
        Returns:
            Vector metadata or None if not found
        """
        if not self.vector_store:
            raise ValueError("Vector DB not initialized")
            
        try:
            for item in self.metadata["items"]:
                if item["id"] == vector_id and not item.get("deleted", False):
                    return item
            return None
            
        except Exception as e:
            logger.error(f"Error getting vector metadata: {str(e)}")
            return None 