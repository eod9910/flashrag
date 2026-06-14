from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from datetime import datetime

class CalculationRequest(BaseModel):
    """Request model for submitting a calculation"""
    expression: str = Field(..., description="The mathematical expression")
    result: str = Field(..., description="The calculated result")
    explanation: Optional[str] = Field(None, description="Optional explanation of the calculation steps")
    tags: Optional[List[str]] = Field(None, description="Optional tags for categorization")
    metadata: Optional[Dict[str, Any]] = Field(None, description="Additional metadata about the calculation")

class CalculationResponse(BaseModel):
    """Response model for calculation data"""
    id: str = Field(..., description="Unique identifier for the calculation")
    user_id: str = Field(..., description="ID of the user who performed the calculation")
    expression: str = Field(..., description="The mathematical expression")
    result: str = Field(..., description="The calculated result")
    explanation: Optional[str] = Field(None, description="Explanation of the calculation steps")
    created_at: str = Field(..., description="Timestamp when the calculation was created")
    metadata: Optional[Dict[str, Any]] = Field(None, description="Additional metadata")
    vector_id: Optional[str] = Field(None, description="ID of the associated vector embedding")

class SearchCalculationsRequest(BaseModel):
    """Request model for searching calculations"""
    query: str = Field(..., description="Search query text")
    limit: int = Field(10, description="Maximum number of results to return")
    threshold: Optional[float] = Field(0.65, description="Similarity threshold (0-1)")

class FlashcardGenerationRequest(BaseModel):
    """Request model for generating flashcards from a calculation"""
    calculation_id: str = Field(..., description="ID of the calculation to generate flashcards from")
    num_cards: int = Field(3, description="Number of flashcards to generate")

class Flashcard(BaseModel):
    """Model for a flashcard"""
    front: str = Field(..., description="Front (question) side of the flashcard")
    back: str = Field(..., description="Back (answer) side of the flashcard")

class FlashcardResponse(BaseModel):
    """Response model for flashcard generation"""
    calculation_id: str = Field(..., description="ID of the calculation the flashcards are based on")
    flashcards: List[Flashcard] = Field(..., description="List of generated flashcards")

class ConceptNodeRequest(BaseModel):
    """Request model for creating a mathematical concept node"""
    name: str = Field(..., description="Name of the mathematical concept")
    description: str = Field(..., description="Description of the concept")
    examples: Optional[List[str]] = Field(None, description="Example expressions related to the concept")
    related_concepts: Optional[List[str]] = Field(None, description="Names of related concepts")

class ConceptNodeResponse(BaseModel):
    """Response model for concept node creation"""
    id: str = Field(..., description="Unique identifier for the concept node")
    name: str = Field(..., description="Name of the mathematical concept")
    description: str = Field(..., description="Description of the concept")
    examples: List[str] = Field([], description="Example expressions related to the concept")
    related_concepts: List[str] = Field([], description="Names of related concepts")
    created_at: str = Field(..., description="Timestamp when the concept was created") 