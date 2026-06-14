import { AdaptiveRecallSystem, Flashcard, FlashcardMetadata, ReviewResults } from './adaptive-recall';

export interface AdaptiveRecallServiceConfig {
  apiBaseUrl?: string;
  persistenceType?: 'local' | 'remote' | 'hybrid';
  syncInterval?: number; // in milliseconds
  userId?: string;
}

export interface StudySession {
  id: string;
  userId: string;
  startTime: string;
  endTime?: string;
  cardCount: number;
  correctCount: number;
  incorrectCount: number;
  averageMastery: number;
}

export class AdaptiveRecallService {
  private system: AdaptiveRecallSystem;
  private config: AdaptiveRecallServiceConfig;
  private syncTimer: NodeJS.Timeout | null = null;
  
  constructor(config: AdaptiveRecallServiceConfig = {}) {
    this.system = new AdaptiveRecallSystem();
    this.config = {
      apiBaseUrl: '/api',
      persistenceType: 'hybrid',
      syncInterval: 60000, // Default sync every minute
      ...config
    };
    
    if (this.config.persistenceType !== 'local') {
      this.startSync();
    }
  }

  /**
   * Load flashcards from storage (local or remote)
   */
  async loadCards(userId: string, topic?: string): Promise<Flashcard[]> {
    try {
      if (this.config.persistenceType === 'local') {
        return this.loadFromLocalStorage(userId, topic);
      } 
      
      // Load from remote API
      const response = await fetch(
        `${this.config.apiBaseUrl}/flashcards?userId=${userId}${topic ? `&topic=${topic}` : ''}`
      );
      
      if (!response.ok) {
        throw new Error(`Failed to load flashcards: ${response.statusText}`);
      }
      
      const cards = await response.json();
      this.system = new AdaptiveRecallSystem(cards);
      return cards;
    } catch (error) {
      console.error('Error loading flashcards:', error);
      // Fallback to local storage if remote fails
      if (this.config.persistenceType === 'hybrid') {
        return this.loadFromLocalStorage(userId, topic);
      }
      return [];
    }
  }

  /**
   * Save flashcards to storage
   */
  async saveCards(cards: Flashcard[]): Promise<boolean> {
    try {
      if (this.config.persistenceType === 'local' || this.config.persistenceType === 'hybrid') {
        this.saveToLocalStorage(cards);
      }
      
      if (this.config.persistenceType === 'remote' || this.config.persistenceType === 'hybrid') {
        const response = await fetch(`${this.config.apiBaseUrl}/flashcards`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(cards),
        });
        
        if (!response.ok) {
          throw new Error(`Failed to save flashcards: ${response.statusText}`);
        }
      }
      
      return true;
    } catch (error) {
      console.error('Error saving flashcards:', error);
      return false;
    }
  }

  /**
   * Process a review result and update the card
   */
  async processReview(cardId: string, isCorrect: boolean): Promise<Flashcard | undefined> {
    const result = this.system.processReview(cardId, isCorrect);
    
    // If we have a result and are using remote persistence, sync this card
    if (result && (this.config.persistenceType === 'remote' || this.config.persistenceType === 'hybrid')) {
      try {
        await fetch(`${this.config.apiBaseUrl}/flashcards/${cardId}/review`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            isCorrect,
            timestamp: new Date().toISOString()
          }),
        });
      } catch (error) {
        console.error('Error syncing review result:', error);
      }
    }
    
    return result;
  }

  /**
   * Get cards that are due for review
   */
  getDueCards(): Flashcard[] {
    return this.system.getDueCards();
  }

  /**
   * Get cards that need reinforcement (low mastery)
   */
  getCardsNeedingReinforcement(threshold: number = 0.3): Flashcard[] {
    return this.system.getCardsNeedingReinforcement(threshold);
  }

  /**
   * Create a new card
   */
  async createCard(card: Omit<Flashcard, 'id' | 'createdAt'>): Promise<Flashcard> {
    // Generate an ID if not provided
    const newCard: Flashcard = {
      id: this.generateId(),
      createdAt: new Date().toISOString(),
      ...card
    };
    
    this.system.addCard(newCard);
    
    // If using remote persistence, create the card on the server
    if (this.config.persistenceType === 'remote' || this.config.persistenceType === 'hybrid') {
      try {
        const response = await fetch(`${this.config.apiBaseUrl}/flashcards`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(newCard),
        });
        
        if (!response.ok) {
          throw new Error(`Failed to create flashcard: ${response.statusText}`);
        }
        
        // If server returns a different version, use that
        const serverCard = await response.json();
        if (serverCard.id !== newCard.id) {
          // Update our local version with the server's ID
          this.system.removeCard(newCard.id);
          this.system.addCard(serverCard);
          return serverCard;
        }
      } catch (error) {
        console.error('Error creating flashcard on server:', error);
      }
    }
    
    return newCard;
  }

  /**
   * Update an existing card
   */
  async updateCard(updatedCard: Flashcard): Promise<boolean> {
    const success = this.system.updateCard(updatedCard);
    
    if (success && (this.config.persistenceType === 'remote' || this.config.persistenceType === 'hybrid')) {
      try {
        const response = await fetch(`${this.config.apiBaseUrl}/flashcards/${updatedCard.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(updatedCard),
        });
        
        if (!response.ok) {
          throw new Error(`Failed to update flashcard: ${response.statusText}`);
        }
      } catch (error) {
        console.error('Error updating flashcard on server:', error);
        return false;
      }
    }
    
    return success;
  }

  /**
   * Delete a card
   */
  async deleteCard(cardId: string): Promise<boolean> {
    const success = this.system.removeCard(cardId);
    
    if (success && (this.config.persistenceType === 'remote' || this.config.persistenceType === 'hybrid')) {
      try {
        const response = await fetch(`${this.config.apiBaseUrl}/flashcards/${cardId}`, {
          method: 'DELETE'
        });
        
        if (!response.ok) {
          throw new Error(`Failed to delete flashcard: ${response.statusText}`);
        }
      } catch (error) {
        console.error('Error deleting flashcard on server:', error);
        return false;
      }
    }
    
    return success;
  }

  /**
   * Start a new study session
   */
  async startStudySession(userId: string): Promise<StudySession> {
    const session = {
      id: this.generateId(),
      userId,
      startTime: new Date().toISOString(),
      cardCount: 0,
      correctCount: 0,
      incorrectCount: 0,
      averageMastery: 0
    };
    
    if (this.config.persistenceType === 'remote' || this.config.persistenceType === 'hybrid') {
      try {
        const response = await fetch(`${this.config.apiBaseUrl}/study-sessions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(session),
        });
        
        if (!response.ok) {
          throw new Error(`Failed to start study session: ${response.statusText}`);
        }
        
        return await response.json();
      } catch (error) {
        console.error('Error starting study session:', error);
      }
    }
    
    return session;
  }

  /**
   * End a study session
   */
  async endStudySession(sessionId: string, stats: {
    cardCount: number,
    correctCount: number,
    incorrectCount: number,
    averageMastery: number
  }): Promise<StudySession | null> {
    if (this.config.persistenceType === 'remote' || this.config.persistenceType === 'hybrid') {
      try {
        const response = await fetch(`${this.config.apiBaseUrl}/study-sessions/${sessionId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            endTime: new Date().toISOString(),
            ...stats
          }),
        });
        
        if (!response.ok) {
          throw new Error(`Failed to end study session: ${response.statusText}`);
        }
        
        return await response.json();
      } catch (error) {
        console.error('Error ending study session:', error);
      }
    }
    
    return null;
  }

  /**
   * Get study statistics for a user
   */
  async getStudyStats(userId: string): Promise<{
    totalCards: number;
    masteredCards: number;
    averageMastery: number;
    sessionsCompleted: number;
    totalTimeStudied: number; // in minutes
  }> {
    if (this.config.persistenceType === 'remote' || this.config.persistenceType === 'hybrid') {
      try {
        const response = await fetch(`${this.config.apiBaseUrl}/users/${userId}/stats`);
        
        if (!response.ok) {
          throw new Error(`Failed to get study stats: ${response.statusText}`);
        }
        
        return await response.json();
      } catch (error) {
        console.error('Error getting study stats:', error);
      }
    }
    
    // Calculate stats from local data if we have to
    const cards = this.system.getAllCards();
    const masteredCards = cards.filter(card => this.system.calculateMastery(card) >= 0.8).length;
    
    return {
      totalCards: cards.length,
      masteredCards,
      averageMastery: cards.length > 0 
        ? cards.reduce((sum, card) => sum + this.system.calculateMastery(card), 0) / cards.length
        : 0,
      sessionsCompleted: 0, // Can't track this locally
      totalTimeStudied: 0   // Can't track this locally
    };
  }

  // Utility methods
  
  /**
   * Start syncing with the server
   */
  private startSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
    }
    
    this.syncTimer = setInterval(async () => {
      await this.syncWithServer();
    }, this.config.syncInterval);
  }

  /**
   * Stop syncing with the server
   */
  public stopSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }

  /**
   * Sync all data with the server
   */
  private async syncWithServer(): Promise<void> {
    if (!this.config.userId) return;
    
    try {
      // Get all cards
      const cards = this.system.getAllCards();
      
      // Only sync if we have cards
      if (cards.length === 0) return;
      
      await this.saveCards(cards);
    } catch (error) {
      console.error('Error during sync:', error);
    }
  }

  /**
   * Load flashcards from local storage
   */
  private loadFromLocalStorage(userId: string, topic?: string): Flashcard[] {
    try {
      const key = `flashcards_${userId}${topic ? `_${topic}` : ''}`;
      const stored = localStorage.getItem(key);
      
      if (stored) {
        const cards = JSON.parse(stored) as Flashcard[];
        this.system = new AdaptiveRecallSystem(cards);
        return cards;
      }
    } catch (error) {
      console.error('Error loading from local storage:', error);
    }
    
    return [];
  }

  /**
   * Save flashcards to local storage
   */
  private saveToLocalStorage(cards: Flashcard[], topic?: string): void {
    try {
      if (!this.config.userId) return;
      
      const key = `flashcards_${this.config.userId}${topic ? `_${topic}` : ''}`;
      localStorage.setItem(key, JSON.stringify(cards));
    } catch (error) {
      console.error('Error saving to local storage:', error);
    }
  }

  /**
   * Generate a unique ID
   */
  private generateId(): string {
    return Math.random().toString(36).substring(2, 15) + 
           Math.random().toString(36).substring(2, 15);
  }

  /**
   * Calculate mastery level for a card
   */
  calculateMastery(card: Flashcard): number {
    return this.system.calculateMastery(card);
  }
} 