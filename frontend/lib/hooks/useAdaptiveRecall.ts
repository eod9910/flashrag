import { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Flashcard, 
  isCardDue, 
  recordReview, 
  calculateNextReview,
  FlashcardDeck,
  updateDeckStatistics
} from '../adaptive-recall';

interface StudyStats {
  correct: number;
  incorrect: number;
  totalReviewed: number;
  averageMastery: number;
  masteredCards: number;
}

/**
 * React hook for using the Adaptive Recall system with flashcards
 */
export function useAdaptiveRecall(initialDeck: FlashcardDeck) {
  // State for the flashcard deck
  const [deck, setDeck] = useState<FlashcardDeck>(initialDeck);
  
  // State for the current study session
  const [currentCard, setCurrentCard] = useState<Flashcard | null>(null);
  const [studyStats, setStudyStats] = useState<StudyStats>({
    correct: 0,
    incorrect: 0,
    totalReviewed: 0,
    averageMastery: 0,
    masteredCards: 0
  });
  
  // Get cards due for review
  const dueCards = useMemo(() => {
    return deck.cards.filter(isCardDue).sort((a, b) => {
      // Sort by mastery level (lowest first)
      return a.masteryLevel - b.masteryLevel;
    });
  }, [deck.cards]);

  // Initialize session with first due card
  useEffect(() => {
    if (dueCards.length > 0 && !currentCard) {
      setCurrentCard(dueCards[0]);
    }
  }, [dueCards, currentCard]);

  // Answer the current card and move to the next one
  const answerCard = useCallback((isCorrect: boolean) => {
    if (!currentCard) return;

    // Record this review in the card's history
    const updatedCard = recordReview(currentCard, isCorrect);

    // Update the deck with the revised card
    const updatedDeck = {
      ...deck,
      cards: deck.cards.map(card => 
        card.id === updatedCard.id ? updatedCard : card
      ),
      lastStudied: new Date()
    };

    // Calculate updated statistics
    const newStats = updateDeckStatistics(updatedDeck);
    
    // Update study session stats
    setStudyStats(prev => {
      const correct = prev.correct + (isCorrect ? 1 : 0);
      const incorrect = prev.incorrect + (isCorrect ? 0 : 1);
      const totalReviewed = correct + incorrect;
      
      return {
        correct,
        incorrect,
        totalReviewed,
        averageMastery: newStats.averageMastery,
        masteredCards: newStats.masteredCards
      };
    });

    // Save the updated deck
    setDeck(updatedDeck);

    // Find the next card to study
    const remainingDueCards = dueCards
      .filter(card => card.id !== currentCard.id)
      .sort((a, b) => a.masteryLevel - b.masteryLevel);

    // Set the next card or null if none left
    setCurrentCard(remainingDueCards.length > 0 ? remainingDueCards[0] : null);
  }, [currentCard, deck, dueCards]);

  // Calculate mastery level for a card
  const calculateMastery = useCallback((card: Flashcard): number => {
    return card.masteryLevel;
  }, []);

  // Export the adaptive recall interface
  return {
    deck,
    dueCards,
    currentCard,
    studyStats,
    answerCard,
    setCurrentCard,
    calculateMastery,
    updateDeck: setDeck,
  };
} 