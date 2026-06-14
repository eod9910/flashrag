import React, { useState, useEffect } from 'react';
import { useAdaptiveRecall } from '../lib/hooks/useAdaptiveRecall';
import { Flashcard } from '../lib/adaptive-recall';

interface FlashcardStudyProps {
  cards: Flashcard[];
  onComplete?: () => void;
  onStats?: (stats: any) => void;
}

/**
 * FlashcardStudy component for studying flashcards with spaced repetition
 */
export function FlashcardStudy({ cards, onComplete, onStats }: FlashcardStudyProps) {
  const {
    dueCards,
    currentCard,
    studyStats,
    answerCard,
    setCurrentCard,
    calculateMastery
  } = useAdaptiveRecall(cards);

  const [isFlipped, setIsFlipped] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);

  // Notify parent component about study stats changes
  useEffect(() => {
    if (onStats) {
      onStats(studyStats);
    }
  }, [studyStats, onStats]);

  // Handle case when there are no due cards
  useEffect(() => {
    if (dueCards.length === 0 && cards.length > 0) {
      setSessionEnded(true);
    }
  }, [dueCards, cards]);

  // Handle card flip
  const flipCard = () => {
    setIsFlipped(!isFlipped);
  };

  // Handle user feedback (correct/incorrect)
  const handleFeedback = (isCorrect: boolean) => {
    answerCard(isCorrect);
    setIsFlipped(false);
  };

  // Start a new session
  const startNewSession = () => {
    if (dueCards.length > 0) {
      setCurrentCard(dueCards[0]);
      setSessionEnded(false);
    }
  };

  // Complete the study session
  const completeSession = () => {
    setSessionEnded(true);
    if (onComplete) {
      onComplete();
    }
  };

  // If there are no cards at all
  if (cards.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 bg-gray-50 rounded-lg">
        <h2 className="text-2xl font-bold text-gray-700 mb-4">No Flashcards Available</h2>
        <p className="text-gray-600 mb-6">Add some flashcards to begin studying.</p>
      </div>
    );
  }

  // If the session is ended
  if (sessionEnded) {
    return (
      <div className="flex flex-col items-center justify-center p-8 bg-gray-50 rounded-lg">
        <h2 className="text-2xl font-bold text-gray-700 mb-4">Study Session Complete</h2>
        
        <div className="bg-white p-6 rounded-lg shadow-md w-full max-w-md mb-6">
          <h3 className="text-xl font-semibold mb-4 text-gray-800">Session Stats</h3>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-green-50 p-3 rounded-md">
              <p className="text-sm text-gray-600">Correct</p>
              <p className="text-2xl font-bold text-green-600">{studyStats.correct}</p>
            </div>
            
            <div className="bg-red-50 p-3 rounded-md">
              <p className="text-sm text-gray-600">Incorrect</p>
              <p className="text-2xl font-bold text-red-600">{studyStats.incorrect}</p>
            </div>
            
            <div className="bg-blue-50 p-3 rounded-md">
              <p className="text-sm text-gray-600">Total Reviewed</p>
              <p className="text-2xl font-bold text-blue-600">{studyStats.totalReviewed}</p>
            </div>
            
            <div className="bg-purple-50 p-3 rounded-md">
              <p className="text-sm text-gray-600">Mastery Level</p>
              <p className="text-2xl font-bold text-purple-600">
                {(studyStats.averageMastery * 100).toFixed(1)}%
              </p>
            </div>
          </div>
        </div>
        
        {dueCards.length > 0 && (
          <button
            onClick={startNewSession}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg shadow-md hover:bg-blue-700 mb-3"
          >
            Start New Session ({dueCards.length} cards due)
          </button>
        )}
        
        <button
          onClick={onComplete}
          className="px-6 py-2 bg-gray-200 text-gray-800 rounded-lg shadow-md hover:bg-gray-300"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  // Render the current flashcard for study
  return (
    <div className="flex flex-col items-center w-full max-w-2xl mx-auto">
      <div className="flex justify-between w-full mb-4">
        <span className="text-gray-600">
          Card {dueCards.indexOf(currentCard!) + 1} of {dueCards.length}
        </span>
        <span className="text-gray-600">
          Mastery: {currentCard ? 
            (calculateMastery(currentCard) * 100).toFixed(1) + '%' : 
            '0%'
          }
        </span>
      </div>
      
      {currentCard && (
        <div 
          className={`w-full bg-white rounded-xl shadow-lg transition-all duration-300 transform cursor-pointer ${
            isFlipped ? 'rotate-y-180' : ''
          }`}
          style={{ perspective: '1000px', height: '300px' }}
          onClick={flipCard}
        >
          <div className="relative w-full h-full">
            {/* Front of card */}
            <div 
              className={`absolute w-full h-full backface-hidden transition-all duration-300 ${
                isFlipped ? 'opacity-0' : 'opacity-100'
              }`}
            >
              <div className="flex flex-col justify-center items-center h-full p-6">
                <h3 className="text-lg font-medium text-gray-600 mb-2">Question</h3>
                <p className="text-xl text-center">{currentCard.front}</p>
              </div>
            </div>
            
            {/* Back of card */}
            <div 
              className={`absolute w-full h-full backface-hidden transition-all duration-300 ${
                isFlipped ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <div className="flex flex-col justify-center items-center h-full p-6">
                <h3 className="text-lg font-medium text-gray-600 mb-2">Answer</h3>
                <p className="text-xl text-center">{currentCard.back}</p>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {isFlipped && (
        <div className="flex justify-center gap-4 mt-6">
          <button
            onClick={() => handleFeedback(false)}
            className="px-6 py-2 bg-red-500 text-white rounded-lg shadow-md hover:bg-red-600"
          >
            Incorrect
          </button>
          <button
            onClick={() => handleFeedback(true)}
            className="px-6 py-2 bg-green-500 text-white rounded-lg shadow-md hover:bg-green-600"
          >
            Correct
          </button>
        </div>
      )}
      
      <div className="mt-6 flex justify-between w-full">
        <button
          onClick={completeSession}
          className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg shadow-md hover:bg-gray-300"
        >
          End Session
        </button>
        
        {!isFlipped && (
          <button
            onClick={flipCard}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg shadow-md hover:bg-blue-700"
          >
            Reveal Answer
          </button>
        )}
      </div>
    </div>
  );
} 