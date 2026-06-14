import { useState, useEffect, useCallback } from 'react';
import { AdaptiveRecallService, AdaptiveRecallServiceConfig, StudySession } from '../adaptive-recall-service';
import { Flashcard } from '../adaptive-recall';

/**
 * React hook for using AdaptiveRecallService
 * Provides backend-connected spaced repetition functionality for flashcards
 */
export function useAdaptiveRecallService(config: AdaptiveRecallServiceConfig = {}, userId?: string) {
  const [service] = useState<AdaptiveRecallService>(() => new AdaptiveRecallService({
    ...config,
    userId
  }));
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [dueCards, setDueCards] = useState<Flashcard[]>([]);
  const [currentCard, setCurrentCard] = useState<Flashcard | null>(null);
  const [studySession, setStudySession] = useState<StudySession | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState({
    totalCards: 0,
    masteredCards: 0,
    averageMastery: 0,
    sessionsCompleted: 0,
    totalTimeStudied: 0
  });

  // Load cards from the service
  const loadCards = useCallback(async (topic?: string) => {
    if (!userId) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const loadedCards = await service.loadCards(userId, topic);
      setCards(loadedCards);
      updateDueCards();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load cards');
      console.error('Error loading cards:', err);
    } finally {
      setLoading(false);
    }
  }, [userId, service]);

  // Update the list of due cards
  const updateDueCards = useCallback(() => {
    const due = service.getDueCards();
    setDueCards(due);
    
    // Auto-select the first due card if none is selected
    if (due.length > 0 && !currentCard) {
      setCurrentCard(due[0]);
    }
  }, [service, currentCard]);

  // Process a card review
  const processReview = useCallback(async (cardId: string, isCorrect: boolean) => {
    setLoading(true);
    
    try {
      const updatedCard = await service.processReview(cardId, isCorrect);
      
      if (updatedCard) {
        // Update the cards array with the updated card
        setCards(prevCards => 
          prevCards.map(card => 
            card.id === updatedCard.id ? updatedCard : card
          )
        );
        
        // Update study session stats
        if (studySession) {
          const updatedStats = {
            cardCount: studySession.cardCount + 1,
            correctCount: studySession.correctCount + (isCorrect ? 1 : 0),
            incorrectCount: studySession.incorrectCount + (isCorrect ? 0 : 1),
            averageMastery: service.calculateMastery(updatedCard)
          };
          
          setStudySession({
            ...studySession,
            ...updatedStats
          });
        }
        
        // Move to next card if available
        const currentIndex = dueCards.findIndex(card => card.id === cardId);
        const nextIndex = currentIndex + 1;
        
        if (nextIndex < dueCards.length) {
          setCurrentCard(dueCards[nextIndex]);
        } else {
          // End of session
          setCurrentCard(null);
          updateDueCards(); // Check if any new cards became due
        }
      }
      
      return updatedCard;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process review');
      console.error('Error processing review:', err);
      return null;
    } finally {
      setLoading(false);
    }
  }, [service, dueCards, studySession]);

  // Create a new card
  const createCard = useCallback(async (card: Omit<Flashcard, 'id' | 'createdAt'>) => {
    setLoading(true);
    
    try {
      const newCard = await service.createCard(card);
      setCards(prevCards => [...prevCards, newCard]);
      return newCard;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create card');
      console.error('Error creating card:', err);
      return null;
    } finally {
      setLoading(false);
    }
  }, [service]);

  // Update an existing card
  const updateCard = useCallback(async (updatedCard: Flashcard) => {
    setLoading(true);
    
    try {
      const success = await service.updateCard(updatedCard);
      
      if (success) {
        setCards(prevCards => 
          prevCards.map(card => 
            card.id === updatedCard.id ? updatedCard : card
          )
        );
      }
      
      return success;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update card');
      console.error('Error updating card:', err);
      return false;
    } finally {
      setLoading(false);
    }
  }, [service]);

  // Delete a card
  const deleteCard = useCallback(async (cardId: string) => {
    setLoading(true);
    
    try {
      const success = await service.deleteCard(cardId);
      
      if (success) {
        setCards(prevCards => prevCards.filter(card => card.id !== cardId));
        
        if (currentCard?.id === cardId) {
          setCurrentCard(null);
        }
      }
      
      return success;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete card');
      console.error('Error deleting card:', err);
      return false;
    } finally {
      setLoading(false);
    }
  }, [service, currentCard]);

  // Start a new study session
  const startStudySession = useCallback(async () => {
    if (!userId) return null;
    
    setLoading(true);
    
    try {
      const session = await service.startStudySession(userId);
      setStudySession(session);
      return session;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start study session');
      console.error('Error starting study session:', err);
      return null;
    } finally {
      setLoading(false);
    }
  }, [userId, service]);

  // End the current study session
  const endStudySession = useCallback(async () => {
    if (!studySession) return;
    
    setLoading(true);
    
    try {
      const stats = {
        cardCount: studySession.cardCount,
        correctCount: studySession.correctCount,
        incorrectCount: studySession.incorrectCount,
        averageMastery: studySession.averageMastery
      };
      
      const completedSession = await service.endStudySession(studySession.id, stats);
      setStudySession(null);
      
      // Refresh user stats
      await loadUserStats();
      
      return completedSession;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to end study session');
      console.error('Error ending study session:', err);
    } finally {
      setLoading(false);
    }
  }, [studySession, service]);

  // Load user study statistics
  const loadUserStats = useCallback(async () => {
    if (!userId) return;
    
    try {
      const userStats = await service.getStudyStats(userId);
      setStats(userStats);
    } catch (err) {
      console.error('Error loading user stats:', err);
    }
  }, [userId, service]);

  // Calculate mastery level for a card
  const calculateMastery = useCallback((card: Flashcard) => {
    return service.calculateMastery(card);
  }, [service]);

  // Get cards that need reinforcement
  const getCardsNeedingReinforcement = useCallback((threshold = 0.3) => {
    return service.getCardsNeedingReinforcement(threshold);
  }, [service]);

  // Load data on hook initialization or when userId changes
  useEffect(() => {
    if (userId) {
      loadCards();
      loadUserStats();
    }
    
    // Cleanup function to stop syncing when component unmounts
    return () => {
      service.stopSync();
    };
  }, [userId, loadCards, loadUserStats, service]);

  return {
    // State
    cards,
    dueCards,
    currentCard,
    studySession,
    loading,
    error,
    stats,
    
    // Card operations
    loadCards,
    createCard,
    updateCard,
    deleteCard,
    processReview,
    calculateMastery,
    getCardsNeedingReinforcement,
    
    // Study session operations
    startStudySession,
    endStudySession,
    
    // UI helpers
    setCurrentCard,
    clearError: () => setError(null)
  };
} 