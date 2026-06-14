/**
 * Adaptive Recall System for FlashRAG
 * 
 * This module implements a spaced repetition system for flashcards
 * to optimize memory retention through adaptive scheduling.
 */

export interface Flashcard {
  id: string;
  question: string;
  answer: string;
  difficulty: 'easy' | 'medium' | 'hard';
  topic: string;
  source?: {
    documentId: string;
    location: string;
  };
  createdAt: Date;
  // Recall metrics
  reviewHistory: ReviewEntry[];
  lastReviewed?: Date;
  nextReview?: Date;
  masteryLevel: number; // 0 to 1, where 1 is fully mastered
}

export interface ReviewEntry {
  timestamp: Date;
  isCorrect: boolean;
  responseTime?: number; // in milliseconds
  confidence?: number; // 0 to 1
  masteryLevelAfter: number;
}

export interface FlashcardDeck {
  id: string;
  name: string;
  description?: string;
  cards: Flashcard[];
  createdAt: Date;
  lastStudied?: Date;
  statistics: DeckStatistics;
}

export interface DeckStatistics {
  totalCards: number;
  masteredCards: number; // cards with mastery level above threshold
  averageMastery: number;
  cardsStudiedToday: number;
  studyStreak: number; // consecutive days studied
}

/**
 * Calculate the next review time for a flashcard based on its mastery level
 * Uses the SuperMemo-2 algorithm with some modifications
 */
export function calculateNextReview(
  card: Flashcard, 
  isCorrect: boolean, 
  easeFactor: number = 2.5
): Date {
  const now = new Date();
  let interval: number;
  let newMasteryLevel = card.masteryLevel;
  
  // Update mastery level
  if (isCorrect) {
    // Increase mastery level (max 1.0)
    newMasteryLevel = Math.min(1.0, card.masteryLevel + 0.1);
    
    // Calculate interval using an exponential spacing algorithm
    const prevInterval = card.lastReviewed 
      ? Math.max(1, (now.getTime() - card.lastReviewed.getTime()) / (24 * 60 * 60 * 1000)) 
      : 1;
    
    interval = prevInterval * easeFactor * (1 + newMasteryLevel);
    interval = Math.min(interval, 365); // Cap at 1 year
  } else {
    // Decrease mastery level (min 0)
    newMasteryLevel = Math.max(0, card.masteryLevel - 0.05);
    
    // Short interval for incorrect answers
    interval = 0.25 + (newMasteryLevel * 2); // From 6 hours to ~2.5 days
  }
  
  // Convert interval (days) to milliseconds and add to current time
  const nextReviewTime = now.getTime() + (interval * 24 * 60 * 60 * 1000);
  return new Date(nextReviewTime);
}

/**
 * Determines if a card is due for review
 */
export function isCardDue(card: Flashcard): boolean {
  if (!card.nextReview) return true;
  
  const now = new Date();
  return now >= card.nextReview;
}

/**
 * Get all cards due for review from a deck
 */
export function getDueCards(deck: FlashcardDeck): Flashcard[] {
  return deck.cards.filter(isCardDue);
}

/**
 * Record a review session for a flashcard
 */
export function recordReview(
  card: Flashcard, 
  isCorrect: boolean, 
  responseTime?: number, 
  confidence?: number
): Flashcard {
  const now = new Date();
  
  // Calculate new mastery level
  let newMasteryLevel = card.masteryLevel;
  if (isCorrect) {
    // Increase mastery level (max 1.0)
    newMasteryLevel = Math.min(1.0, card.masteryLevel + 0.1);
  } else {
    // Decrease mastery level (min 0)
    newMasteryLevel = Math.max(0, card.masteryLevel - 0.05);
  }
  
  // Calculate next review time
  const nextReview = calculateNextReview(card, isCorrect);
  
  // Create review entry
  const reviewEntry: ReviewEntry = {
    timestamp: now,
    isCorrect,
    responseTime,
    confidence,
    masteryLevelAfter: newMasteryLevel,
  };
  
  // Update card with new review information
  return {
    ...card,
    lastReviewed: now,
    nextReview,
    masteryLevel: newMasteryLevel,
    reviewHistory: [...card.reviewHistory, reviewEntry],
  };
}

/**
 * Update deck statistics after a study session
 */
export function updateDeckStatistics(deck: FlashcardDeck): DeckStatistics {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  
  // Count cards studied today
  const cardsStudiedToday = deck.cards.filter(card => {
    if (!card.lastReviewed) return false;
    const reviewDate = new Date(card.lastReviewed);
    return reviewDate >= today;
  }).length;
  
  // Count mastered cards (using threshold of 0.8)
  const masteredCards = deck.cards.filter(card => card.masteryLevel >= 0.8).length;
  
  // Calculate average mastery
  const totalMastery = deck.cards.reduce(
    (sum, card) => sum + card.masteryLevel, 0
  );
  const averageMastery = deck.cards.length > 0 
    ? totalMastery / deck.cards.length 
    : 0;
  
  // Calculate study streak (this is simplified - would need persistence)
  // Ideally, you'd store lastStudyDate and streak in the user's profile
  const studyStreak = deck.lastStudied && 
    new Date(deck.lastStudied).toDateString() === new Date(Date.now() - 86400000).toDateString() 
    ? (deck.statistics.studyStreak || 0) + 1 
    : 1;
  
  return {
    totalCards: deck.cards.length,
    masteredCards,
    averageMastery,
    cardsStudiedToday,
    studyStreak,
  };
}

/**
 * Creates a new flashcard with default values
 */
export function createFlashcard(
  question: string, 
  answer: string, 
  topic: string,
  difficulty: 'easy' | 'medium' | 'hard' = 'medium',
  source?: { documentId: string; location: string }
): Flashcard {
  return {
    id: `card_${Date.now()}_${Math.round(Math.random() * 1000)}`,
    question,
    answer,
    difficulty,
    topic,
    source,
    createdAt: new Date(),
    reviewHistory: [],
    masteryLevel: 0,
  };
}

/**
 * Creates a new flashcard deck
 */
export function createDeck(name: string, description?: string): FlashcardDeck {
  return {
    id: `deck_${Date.now()}_${Math.round(Math.random() * 1000)}`,
    name,
    description,
    cards: [],
    createdAt: new Date(),
    statistics: {
      totalCards: 0,
      masteredCards: 0,
      averageMastery: 0,
      cardsStudiedToday: 0,
      studyStreak: 0,
    },
  };
}

/**
 * Add a flashcard to a deck
 */
export function addCardToDeck(deck: FlashcardDeck, card: Flashcard): FlashcardDeck {
  return {
    ...deck,
    cards: [...deck.cards, card],
    statistics: {
      ...deck.statistics,
      totalCards: deck.statistics.totalCards + 1,
    },
  };
} 