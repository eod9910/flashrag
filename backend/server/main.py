from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import google.generativeai as genai
from pydantic import BaseModel
from typing import List, Dict, Optional
import json
import os

app = FastAPI()

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure Gemini
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
genai.configure(api_key=GEMINI_API_KEY)
model = genai.GenerativeModel(model_name="gemini-1.5-pro")

class CurriculumRequest(BaseModel):
    subject: str
    level: str
    topics: Optional[List[str]] = None

class HandwritingRequest(BaseModel):
    image_data: str
    expected_answer: str
    context: Dict

@app.post("/generate-curriculum")
async def generate_curriculum(request: CurriculumRequest):
    prompt = f"""
    Generate a comprehensive curriculum for {request.subject} at {request.level} level.
    If specific topics are provided, focus on: {', '.join(request.topics) if request.topics else 'all major topics'}

    Return the curriculum as a JSON object with this structure:
    {{
        "units": [
            {{
                "title": "Unit title",
                "topics": ["Topic 1", "Topic 2"],
                "learning_objectives": ["Objective 1", "Objective 2"],
                "flashcards": [
                    {{
                        "front": "Question/Concept",
                        "back": "Answer/Explanation",
                        "practice_exercises": ["Exercise 1", "Exercise 2"],
                        "difficulty": "beginner/intermediate/advanced"
                    }}
                ]
            }}
        ],
        "prerequisites": ["Prerequisite 1", "Prerequisite 2"],
        "estimated_duration": "X weeks",
        "learning_path": ["Step 1", "Step 2"]
    }}
    """
    
    response = model.generate_content(prompt)
    try:
        curriculum = json.loads(response.text)
        return curriculum
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="Failed to generate valid curriculum")

@app.post("/analyze-handwriting")
async def analyze_handwriting(request: HandwritingRequest):
    # Create a prompt that includes both the image and context
    prompt = f"""
    Analyze this handwritten answer. The expected answer is: {request.expected_answer}
    Context: {request.context}
    
    Return your analysis as JSON with this structure:
    {{
        "recognized_text": "what you see written",
        "is_correct": true/false,
        "confidence": 0.0-1.0,
        "feedback": "specific feedback about the answer",
        "areas_for_improvement": ["area 1", "area 2"],
        "next_steps": ["suggestion 1", "suggestion 2"]
    }}
    """
    
    response = model.generate_content([prompt, {"mime_type": "image/jpeg", "data": request.image_data}])
    try:
        analysis = json.loads(response.text)
        return analysis
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="Failed to analyze handwriting")

@app.post("/generate-practice")
async def generate_practice(topic: str, difficulty: str):
    prompt = f"""
    Generate practice exercises for {topic} at {difficulty} level.
    Include a mix of:
    - Concept questions
    - Problem-solving exercises
    - Real-world applications
    
    Return as JSON with structure:
    {{
        "exercises": [
            {{
                "question": "question text",
                "answer": "correct answer",
                "hints": ["hint 1", "hint 2"],
                "explanation": "detailed explanation",
                "type": "concept/problem/application"
            }}
        ],
        "progression": {{
            "prerequisites": ["topic 1", "topic 2"],
            "next_topics": ["topic 1", "topic 2"]
        }}
    }}
    """
    
    response = model.generate_content(prompt)
    try:
        exercises = json.loads(response.text)
        return exercises
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="Failed to generate practice exercises")
