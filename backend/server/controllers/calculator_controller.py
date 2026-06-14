from fastapi import APIRouter, Depends, HTTPException, status, Query
from typing import List, Dict, Any, Optional
from datetime import datetime
import logging
import json

from ..database.adapter import CalculatorAdapter
from ..models.calculator_models import (
    CalculationRequest,
    CalculationResponse,
    FlashcardGenerationRequest,
    FlashcardResponse,
    SearchCalculationsRequest
)
from ..middleware.auth import get_current_user

# Initialize logger
logger = logging.getLogger(__name__)

# Create router
router = APIRouter(
    prefix="/calculator",
    tags=["calculator"],
    responses={404: {"description": "Not found"}},
)

# Get database adapter instance
async def get_db_adapter():
    adapter = CalculatorAdapter()
    await adapter.initialize()
    try:
        yield adapter
    finally:
        await adapter.close()

@router.post("/calculate", response_model=CalculationResponse)
async def calculate(
    request: CalculationRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
    db: CalculatorAdapter = Depends(get_db_adapter)
):
    """
    Process a mathematical expression and save the calculation.
    """
    try:
        # Validate user
        user_id = current_user.get("id")
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication credentials"
            )

        # Process the calculation (assuming it's already calculated in the frontend)
        # In a real implementation, you might want to validate the result here
        
        # Save the calculation
        saved_calculation = await db.save_calculation(
            user_id=user_id,
            expression=request.expression,
            result=request.result,
            explanation=request.explanation,
            metadata=request.metadata
        )
        
        return CalculationResponse(
            id=saved_calculation["_id"],
            user_id=user_id,
            expression=request.expression,
            result=request.result,
            explanation=request.explanation,
            created_at=saved_calculation.get("created_at", datetime.now().isoformat()),
            metadata=request.metadata
        )
        
    except Exception as e:
        logger.error(f"Error processing calculation: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error processing calculation: {str(e)}"
        )

@router.get("/calculations", response_model=List[CalculationResponse])
async def get_user_calculations(
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    current_user: Dict[str, Any] = Depends(get_current_user),
    db: CalculatorAdapter = Depends(get_db_adapter)
):
    """
    Get calculations for the current user with pagination.
    """
    try:
        user_id = current_user.get("id")
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication credentials"
            )
            
        calculations = await db.get_user_calculations(
            user_id=user_id,
            page=page,
            limit=limit
        )
        
        # Convert to response model format
        result = []
        for calc in calculations:
            result.append(CalculationResponse(
                id=calc["_id"],
                user_id=calc["user_id"],
                expression=calc["expression"],
                result=calc["result"],
                explanation=calc.get("explanation"),
                created_at=calc.get("created_at", ""),
                metadata=calc.get("metadata", {})
            ))
            
        return result
        
    except Exception as e:
        logger.error(f"Error retrieving calculations: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error retrieving calculations: {str(e)}"
        )

@router.get("/calculation/{calculation_id}", response_model=CalculationResponse)
async def get_calculation(
    calculation_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
    db: CalculatorAdapter = Depends(get_db_adapter)
):
    """
    Get a specific calculation by ID.
    """
    try:
        user_id = current_user.get("id")
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication credentials"
            )
            
        calculation = await db.get_calculation(calculation_id)
        
        if not calculation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Calculation with ID {calculation_id} not found"
            )
            
        # Check if user has access to this calculation
        if calculation["user_id"] != user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You don't have permission to access this calculation"
            )
            
        return CalculationResponse(
            id=calculation["_id"],
            user_id=calculation["user_id"],
            expression=calculation["expression"],
            result=calculation["result"],
            explanation=calculation.get("explanation"),
            created_at=calculation.get("created_at", ""),
            metadata=calculation.get("metadata", {})
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error retrieving calculation: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error retrieving calculation: {str(e)}"
        )

@router.post("/search", response_model=List[CalculationResponse])
async def search_calculations(
    request: SearchCalculationsRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
    db: CalculatorAdapter = Depends(get_db_adapter)
):
    """
    Search for calculations based on a query string using vector similarity.
    """
    try:
        user_id = current_user.get("id")
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication credentials"
            )
            
        results = await db.search_calculations(
            query=request.query,
            user_id=user_id,
            limit=request.limit
        )
        
        # Convert to response model format
        response = []
        for result in results:
            response.append(CalculationResponse(
                id=result["_id"],
                user_id=result["user_id"],
                expression=result["expression"],
                result=result["result"],
                explanation=result.get("explanation"),
                created_at=result.get("created_at", ""),
                metadata=result.get("metadata", {})
            ))
            
        return response
        
    except Exception as e:
        logger.error(f"Error searching calculations: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error searching calculations: {str(e)}"
        )

@router.post("/generate-flashcards", response_model=FlashcardResponse)
async def generate_flashcards(
    request: FlashcardGenerationRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
    db: CalculatorAdapter = Depends(get_db_adapter)
):
    """
    Generate flashcards based on a calculation.
    """
    try:
        user_id = current_user.get("id")
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication credentials"
            )
            
        # Get the calculation first to verify ownership
        calculation = await db.get_calculation(request.calculation_id)
        
        if not calculation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Calculation with ID {request.calculation_id} not found"
            )
            
        # Check if user has access to this calculation
        if calculation["user_id"] != user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You don't have permission to access this calculation"
            )
            
        # Generate flashcards
        flashcards = await db.generate_flashcards(
            calculation_id=request.calculation_id,
            num_cards=request.num_cards
        )
        
        return FlashcardResponse(
            calculation_id=request.calculation_id,
            flashcards=flashcards
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error generating flashcards: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error generating flashcards: {str(e)}"
        )

@router.delete("/calculation/{calculation_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_calculation(
    calculation_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
    db: CalculatorAdapter = Depends(get_db_adapter)
):
    """
    Delete a calculation by ID.
    """
    try:
        user_id = current_user.get("id")
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication credentials"
            )
            
        # Get the calculation first to verify ownership
        calculation = await db.get_calculation(calculation_id)
        
        if not calculation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Calculation with ID {calculation_id} not found"
            )
            
        # Check if user has access to this calculation
        if calculation["user_id"] != user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You don't have permission to delete this calculation"
            )
            
        # Delete the calculation
        success = await db.delete_calculation(calculation_id)
        
        if not success:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to delete calculation"
            )
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting calculation: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error deleting calculation: {str(e)}"
        ) 