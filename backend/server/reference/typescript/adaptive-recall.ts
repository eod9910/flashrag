/**
 * AdaptiveRecallSystem - TypeScript port of the original JavaScript class
 * Implements spaced repetition algorithm for optimized learning
 */

// Types for flashcards and metadata
export interface FlashcardMetadata {
  k: number;               // Forgetting rate
  streak: number;          // Consecutive correct answers
  totalReviews: number;    // Total number of reviews
  correctReviews: number;  // Number of correct reviews
  lastReview: number;      // Timestamp of last review in seconds
  nextReview?: number;     // Timestamp of next scheduled review in seconds
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  topic: string;
  tags?: string[];
  createdAt: string;
  lastReviewed?: string;
  interval?: number;
  easeFactor?: number;
  consecutiveCorrect?: number;
  reviewHistory?: ReviewResults[];
  mastery?: number;
}

export interface ReviewResults {
  date: string;
  correct: boolean;
  responseTime?: number;
  confidence?: number;
}

export class AdaptiveRecallSystem {
  private defaultK: number = 0.2;        // Default forgetting rate
  private learningRate: number = 0.1;    // Alpha (α) for k adjustment
  private minInterval: number = 5 * 60;  // Minimum interval in seconds (5 minutes)
  private maxInterval: number = 30 * 24 * 60 * 60; // Maximum interval in seconds (30 days)
  private cards: Flashcard[] = [];

  constructor(initialCards: Flashcard[] = []) {
    this.cards = initialCards;
  }

  /**
   * Calculate predicted retention using the forgetting curve
   * R(t) = e^(-kt)
   */
  calculateRetention(initialRetention: number, k: number, timeDelta: number): number {
    return initialRetention * Math.exp(-k * timeDelta);
  }

  /**
   * Update forgetting rate (k) based on observed vs predicted retention
   * k = k + α * (predictedRetention - observedRetention)
   */
  updateK(currentK: number, predictedRetention: number, observedRetention: number): number {
    return currentK + this.learningRate * (predictedRetention - observedRetention);
  }

  /**
   * Calculate next review time based on current retention and k
   */
  calculateNextReview(k: number, targetRetention: number = 0.7): number {
    // Using inverse of forgetting curve to find time when retention hits target
    const timeDelta = -Math.log(targetRetention) / k;
    
    // Ensure interval is within bounds
    return Math.min(
      Math.max(timeDelta, this.minInterval),
      this.maxInterval
    );
  }

  /**
   * Process test results and update card metadata
   */
  processTestResult(card: Flashcard, isCorrect: boolean): Flashcard {
    const now = Date.now() / 1000; // Current time in seconds
    const timeDelta = now - (card.metadata?.lastReview || now);
    
    // Initialize card metadata if not exists
    if (!card.metadata) {
      card.metadata = {
        k: this.defaultK,
        streak: 0,
        totalReviews: 0,
        correctReviews: 0,
        lastReview: now
      };
    }

    // Calculate observed and predicted retention
    const observedRetention = isCorrect ? 1 : 0;
    const predictedRetention = this.calculateRetention(1, card.metadata.k, timeDelta);

    // Update card metadata
    card.metadata.k = this.updateK(card.metadata.k, predictedRetention, observedRetention);
    card.metadata.streak = isCorrect ? card.metadata.streak + 1 : 0;
    card.metadata.totalReviews++;
    card.metadata.correctReviews += isCorrect ? 1 : 0;
    card.metadata.lastReview = now;
    card.metadata.nextReview = now + this.calculateNextReview(card.metadata.k);

    return { ...card }; // Return a new object to ensure React state updates
  }

  /**
   * Get cards due for review
   */
  getDueCards(cards: Flashcard[]): Flashcard[] {
    const now = Date.now() / 1000;
    return cards.filter(card => {
      if (!card.metadata || !card.metadata.nextReview) {
        return true; // New cards are always due
      }
      return card.metadata.nextReview <= now;
    });
  }

  /**
   * Calculate mastery level (0-1) based on review history
   */
  calculateMastery(card: Flashcard): number {
    if (!card.metadata) return 0;
    
    const {streak, totalReviews, correctReviews, k} = card.metadata;
    const baseScore = correctReviews / Math.max(totalReviews, 1);
    const streakBonus = Math.min(streak * 0.1, 0.3);
    const kFactor = Math.exp(-k); // Better k values (lower) give higher scores

    return Math.min(baseScore + streakBonus * kFactor, 1);
  }

  /**
   * Create a review schedule for a set of cards
   */
  createReviewSchedule(cards: Flashcard[]): { card: Flashcard, dueDate: Date }[] {
    return cards.map(card => {
      const dueTimestamp = card.metadata?.nextReview || (Date.now() / 1000);
      return {
        card,
        dueDate: new Date(dueTimestamp * 1000)
      };
    }).sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
  }

  /**
   * Reset the learning progress of a card
   */
  resetCard(card: Flashcard): Flashcard {
    const now = Date.now() / 1000;
    return {
      ...card,
      metadata: {
        k: this.defaultK,
        streak: 0,
        totalReviews: 0,
        correctReviews: 0,
        lastReview: now,
        nextReview: now
      }
    };
  }

  /**
   * Customize the spaced repetition algorithm parameters
   */
  setParameters(params: {
    defaultK?: number;
    learningRate?: number;
    minInterval?: number;
    maxInterval?: number;
  }) {
    if (params.defaultK !== undefined) this.defaultK = params.defaultK;
    if (params.learningRate !== undefined) this.learningRate = params.learningRate;
    if (params.minInterval !== undefined) this.minInterval = params.minInterval;
    if (params.maxInterval !== undefined) this.maxInterval = params.maxInterval;
  }

  /**
   * Add a new card to the system
   */
  addCard(card: Flashcard): void {
    this.cards.push(card);
  }

  /**
   * Get all cards in the system
   */
  getAllCards(): Flashcard[] {
    return [...this.cards];
  }

  /**
   * Get cards that are due for review
   */
  getDueCards(): Flashcard[] {
    const now = new Date();
    return this.cards.filter(card => {
      if (!card.lastReviewed) return true; // Never reviewed cards are always due
      
      const lastReviewDate = new Date(card.lastReviewed);
      const intervalDays = card.interval || 1;
      const dueDate = new Date(lastReviewDate);
      dueDate.setDate(lastReviewDate.getDate() + intervalDays);
      
      return now >= dueDate;
    }).sort((a, b) => {
      // Sort by priority - cards with lowest mastery first
      return this.calculateMastery(a) - this.calculateMastery(b);
    });
  }

  /**
   * Process a review for a card
   * @param cardId The ID of the card being reviewed
   * @param isCorrect Whether the answer was correct
   * @returns The updated card or undefined if card not found
   */
  processReview(cardId: string, isCorrect: boolean): Flashcard | undefined {
    const cardIndex = this.cards.findIndex(c => c.id === cardId);
    if (cardIndex === -1) return undefined;
    
    // Get a copy of the card
    const card = { ...this.cards[cardIndex] };
    
    // Initialize review history if it doesn't exist
    if (!card.reviewHistory) {
      card.reviewHistory = [];
    }
    
    // Initialize other spaced repetition parameters
    if (!card.easeFactor) card.easeFactor = 2.5;
    if (!card.interval) card.interval = 1;
    if (!card.consecutiveCorrect) card.consecutiveCorrect = 0;
    
    // Record this review
    const reviewResult: ReviewResults = {
      date: new Date().toISOString(),
      correct: isCorrect
    };
    
    card.reviewHistory.push(reviewResult);
    card.lastReviewed = reviewResult.date;
    
    // Apply SM-2 algorithm
    if (isCorrect) {
      // Increment consecutive correct counter
      card.consecutiveCorrect += 1;
      
      // Calculate new interval based on SM-2
      if (card.consecutiveCorrect === 1) {
        card.interval = 1; // First correct response: 1 day
      } else if (card.consecutiveCorrect === 2) {
        card.interval = 6; // Second correct response: 6 days
      } else {
        // For 3+ consecutive correct: interval = interval * ease factor
        card.interval = Math.round(card.interval * card.easeFactor);
      }
      
      // Increase ease factor (capped at 2.5)
      card.easeFactor = Math.min(2.5, card.easeFactor + 0.1);
    } else {
      // Reset consecutive correct counter
      card.consecutiveCorrect = 0;
      
      // Reduce interval
      card.interval = 1;
      
      // Decrease ease factor (minimum 1.3)
      card.easeFactor = Math.max(1.3, card.easeFactor - 0.2);
    }
    
    // Calculate the new mastery level
    card.mastery = this.calculateMastery(card);
    
    // Update the card in the array
    this.cards[cardIndex] = card;
    
    return card;
  }

  /**
   * Get cards that need reinforcement (low mastery)
   */
  getCardsNeedingReinforcement(threshold: number = 0.3): Flashcard[] {
    return this.cards
      .filter(card => this.calculateMastery(card) < threshold)
      .sort((a, b) => this.calculateMastery(a) - this.calculateMastery(b));
  }

  /**
   * Update a card in the system
   */
  updateCard(updatedCard: Flashcard): boolean {
    const index = this.cards.findIndex(c => c.id === updatedCard.id);
    if (index === -1) return false;
    
    this.cards[index] = { ...updatedCard };
    return true;
  }

  /**
   * Remove a card from the system
   */
  removeCard(cardId: string): boolean {
    const initialLength = this.cards.length;
    this.cards = this.cards.filter(c => c.id !== cardId);
    return this.cards.length < initialLength;
  }
} 