const settingsService = require('./settings');

class AITutor {
    constructor(ragSystem) {
        this.ragSystem = ragSystem;
        this.currentSession = null;
        this.learningStyles = ['visual', 'auditory', 'reading', 'kinesthetic'];
        this.difficultyLevels = ['beginner', 'intermediate', 'advanced'];
        
        // Add AI configuration
        this.apiKey = null;
        this.provider = 'openai'; // Default provider
        this.model = null;        // Will be loaded from settings
        this.endpoint = null;     // Will be loaded from settings
    }
    
    async initialize() {
        try {
            // Get provider configuration from settings for the chat service
            const providerConfig = settingsService.getServiceProviderConfig('chat');
            this.provider = providerConfig.provider;
            this.model = providerConfig.model;
            this.endpoint = providerConfig.endpoint;
            
            // Get API key
            this.apiKey = settingsService.getServiceApiKey('chat');
            
            const isInitialized = !!this.apiKey && !!this.model;
            if (isInitialized) {
                console.log(`AI Tutor initialized with ${this.provider} model: ${this.model}`);
                return true;
            } else {
                console.warn("Could not initialize AI Tutor: missing API key or model configuration");
                return false;
            }
        } catch (error) {
            console.error("Error initializing AI Tutor:", error);
            return false;
        }
    }

    async startSession(studentId) {
        // Get student's current state from RAG system
        const studentState = await this.ragSystem.getStudentState(studentId);
        
        this.currentSession = {
            studentId,
            startTime: Date.now(),
            state: studentState,
            interactions: [],
            adaptivePath: await this.generateLearningPath(studentState)
        };

        return this.generateInitialResponse(studentState);
    }

    async processInteraction(studentId, input) {
        // Record the interaction in RAG system
        await this.ragSystem.recordInteraction(studentId, {
            content: input,
            type: 'student_input',
            timestamp: Date.now()
        });

        // Get relevant context from both RAG systems
        const textbookContext = await this.ragSystem.queryRelevantContent(input, {
            type: 'textbook',
            studentId
        });

        const interactionContext = await this.ragSystem.queryRelevantContent(input, {
            type: 'interaction',
            studentId
        });

        // Generate personalized response
        const response = await this.generateResponse(input, textbookContext, interactionContext);
        
        // Record AI response
        await this.ragSystem.recordInteraction(studentId, {
            content: response,
            type: 'ai_response',
            timestamp: Date.now()
        });

        return response;
    }

    async updateForgettingCurve(studentId, testResults) {
        const currentState = await this.ragSystem.getStudentState(studentId);
        
        // Calculate new forgetting rate based on test results
        const newRate = this.calculateNewForgettingRate(
            currentState.forgettingRate,
            testResults
        );

        // Update student state with new forgetting rate
        await this.ragSystem.recordInteraction(studentId, {
            content: 'Forgetting rate update',
            type: 'system_update',
            forgettingRate: newRate,
            performance: testResults.score
        });

        // Generate new learning schedule
        return this.generateReviewSchedule(newRate);
    }

    async generateLearningPath(studentState) {
        // Create personalized learning path based on student state
        const weaknesses = studentState.weaknesses;
        const strengths = studentState.strengths;
        
        // Query relevant textbook content for weak areas
        const remedialContent = await Promise.all(
            weaknesses.map(topic => 
                this.ragSystem.queryRelevantContent(topic, { type: 'textbook' })
            )
        );

        return {
            topics: weaknesses,
            content: remedialContent,
            difficulty: this.adjustDifficulty(studentState.currentLevel),
            style: this.determineLearningStyle(studentState)
        };
    }

    calculateNewForgettingRate(currentRate, testResults) {
        const { expectedRetention, actualRetention, timeDelta } = testResults;
        
        // Implement forgetting curve adjustment
        const retentionDiff = actualRetention - expectedRetention;
        const adjustmentFactor = 0.1; // Learning rate
        
        return currentRate + (retentionDiff * adjustmentFactor);
    }

    generateReviewSchedule(forgettingRate) {
        // Calculate optimal review intervals
        const intervals = [];
        let retention = 1.0;
        let time = 0;

        while (retention > 0.5 && intervals.length < 10) {
            // Use forgetting curve formula: R = e^(-kt)
            time = -Math.log(0.7) / forgettingRate; // Time to 70% retention
            intervals.push(time);
            retention *= 0.7;
        }

        return intervals;
    }

    adjustDifficulty(currentLevel) {
        // Map current level to difficulty
        if (currentLevel < 0.4) return 'beginner';
        if (currentLevel < 0.7) return 'intermediate';
        return 'advanced';
    }

    determineLearningStyle(studentState) {
        // Analyze past interactions to determine preferred learning style
        const interactions = studentState.recentInteractions || [];
        
        // Count success rate with different learning styles
        const styleSuccess = this.learningStyles.reduce((acc, style) => {
            const styleInteractions = interactions.filter(i => i.style === style);
            if (styleInteractions.length === 0) return acc;
            
            acc[style] = styleInteractions.reduce((sum, i) => sum + i.performance, 0) 
                        / styleInteractions.length;
            return acc;
        }, {});

        // Return style with highest success rate, default to visual
        return Object.entries(styleSuccess)
            .sort(([,a], [,b]) => b - a)[0]?.[0] || 'visual';
    }

    async generateResponse(input, textbookContext, interactionContext) {
        // Implement AI response generation logic
        // This would typically integrate with an LLM API
        return {
            content: "AI response placeholder",
            suggestedExercises: [],
            followUpQuestions: []
        };
    }
}

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AITutor;
}
