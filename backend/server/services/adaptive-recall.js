class AdaptiveRecallSystem {
    constructor() {
        this.defaultK = 0.2;        // Default forgetting rate
        this.learningRate = 0.1;    // Alpha (α) for k adjustment
        this.minInterval = 5 * 60;  // Minimum interval in seconds (5 minutes)
        this.maxInterval = 30 * 24 * 60 * 60; // Maximum interval in seconds (30 days)
    }

    // Calculate predicted retention using the forgetting curve
    calculateRetention(initialRetention, k, timeDelta) {
        return initialRetention * Math.exp(-k * timeDelta);
    }

    // Update forgetting rate (k) based on observed vs predicted retention
    updateK(currentK, predictedRetention, observedRetention) {
        return currentK + this.learningRate * (predictedRetention - observedRetention);
    }

    // Calculate next review time based on current retention and k
    calculateNextReview(k, targetRetention = 0.7) {
        // Using inverse of forgetting curve to find time when retention hits target
        const timeDelta = -Math.log(targetRetention) / k;
        
        // Ensure interval is within bounds
        return Math.min(
            Math.max(timeDelta, this.minInterval),
            this.maxInterval
        );
    }

    // Process test results and update card metadata
    processTestResult(card, isCorrect) {
        const now = Date.now() / 1000; // Current time in seconds
        const timeDelta = now - (card.lastReview || now);
        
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

        return card;
    }

    // Get cards due for review
    getDueCards(cards) {
        const now = Date.now() / 1000;
        return cards.filter(card => {
            if (!card.metadata || !card.metadata.nextReview) {
                return true; // New cards are always due
            }
            return card.metadata.nextReview <= now;
        });
    }

    // Calculate mastery level (0-1) based on review history
    calculateMastery(card) {
        if (!card.metadata) return 0;
        
        const {streak, totalReviews, correctReviews, k} = card.metadata;
        const baseScore = correctReviews / Math.max(totalReviews, 1);
        const streakBonus = Math.min(streak * 0.1, 0.3);
        const kFactor = Math.exp(-k); // Better k values (lower) give higher scores

        return Math.min(baseScore + streakBonus * kFactor, 1);
    }
}

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AdaptiveRecallSystem;
}
