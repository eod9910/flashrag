const settingsService = require('./settings');

class HandwritingAnalyzer {
    constructor() {
        this.apiKey = null;
        this.endpoint = 'https://api.openai.com/v1/chat/completions';
        this.model = "gpt-4o"; // Default model if not specified in settings
        this.isInitialized = false;
    }

    async initialize() {
        try {
            // Get API key from settings service based on the handwriting service
            this.apiKey = settingsService.getServiceApiKey('handwriting');
            
            // Get model from settings service if specified
            const configuredModel = settingsService.getServiceModel('handwriting');
            if (configuredModel) {
                this.model = configuredModel;
            }
            
            // Get endpoint from settings service if specified
            const configuredEndpoint = settingsService.getServiceEndpoint('handwriting');
            if (configuredEndpoint) {
                this.endpoint = configuredEndpoint;
            }
            
            this.isInitialized = !!this.apiKey;
            
            if (this.isInitialized) {
                console.log(`Handwriting analyzer initialized with ${settingsService.getServiceProvider('handwriting')} model: ${this.model}`);
            } else {
                console.warn("No API key found in settings, handwriting recognition will not work");
            }
        } catch (error) {
            console.error("Error initializing handwriting analyzer:", error);
        }
    }

    async analyzeHandwriting(canvasData) {
        if (!this.isInitialized || !this.apiKey) {
            return {
                text: "",
                math: { expression: "", latex: "" },
                confidence: 0,
                error: "API key not set. Please initialize the handwriting analyzer."
            };
        }

        try {
            // Prepare the image data
            const imageData = this.prepareImageData(canvasData);
            
            // Recognize text using OpenAI
            const textResult = await this.recognizeText(imageData);
            
            // For math expressions, we can ask OpenAI specifically
            const mathResult = textResult.text.includes('=') || 
                              /[\+\-\*\/\^\(\)\[\]\{\}]/.test(textResult.text) ?
                              await this.recognizeMathExpression(imageData) :
                              { expression: "", latex: "", confidence: 0 };
            
            return {
                text: textResult.text,
                math: mathResult,
                confidence: textResult.confidence,
                raw: textResult.raw
            };
        } catch (error) {
            console.error("Error analyzing handwriting:", error);
            return {
                text: "",
                math: { expression: "", latex: "" },
                confidence: 0,
                error: error.message
            };
        }
    }

    prepareImageData(canvasData) {
        // Process canvas data for optimal OCR
        // For OpenAI, we just need to ensure it's a valid base64 image
        // Remove the data URL prefix if present
        return canvasData.startsWith('data:') ? 
            canvasData : 
            `data:image/png;base64,${canvasData}`;
    }

    async recognizeText(imageData) {
        try {
            // Extract base64 data from the data URL
            const base64Image = imageData.replace(/^data:image\/\w+;base64,/, '');
            
            const response = await fetch(this.endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.apiKey}`
                },
                body: JSON.stringify({
                    model: this.model,
                    messages: [
                        {
                            role: "user",
                            content: [
                                { 
                                    type: "text", 
                                    text: "What text or number is handwritten in this image? Only respond with the recognized text, nothing else." 
                                },
                                { 
                                    type: "image_url", 
                                    image_url: { 
                                        url: `data:image/png;base64,${base64Image}` 
                                    } 
                                }
                            ]
                        }
                    ],
                    max_tokens: 300
                })
            });

            const result = await response.json();
            
            if (!response.ok) {
                throw new Error(`API error: ${result.error?.message || 'Unknown error'}`);
            }

            // Extract the recognized text from the response
            const recognizedText = result.choices[0].message.content.trim();

            return {
                text: recognizedText,
                confidence: 0.9, // OpenAI doesn't provide confidence scores
                raw: result // Include the raw response for debugging
            };
        } catch (error) {
            console.error("Error recognizing text:", error);
            throw error;
        }
    }

    async recognizeMathExpression(imageData) {
        try {
            // Extract base64 data from the data URL
            const base64Image = imageData.replace(/^data:image\/\w+;base64,/, '');
            
            const response = await fetch(this.endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.apiKey}`
                },
                body: JSON.stringify({
                    model: this.model,
                    messages: [
                        {
                            role: "user",
                            content: [
                                { 
                                    type: "text", 
                                    text: "This image contains a mathematical expression. Provide the expression in LaTeX format. Only return the LaTeX code, nothing else." 
                                },
                                { 
                                    type: "image_url", 
                                    image_url: { 
                                        url: `data:image/png;base64,${base64Image}` 
                                    } 
                                }
                            ]
                        }
                    ],
                    max_tokens: 300
                })
            });

            const result = await response.json();
            
            if (!response.ok) {
                throw new Error(`API error: ${result.error?.message || 'Unknown error'}`);
            }

            // Extract the LaTeX from the response
            const latexExpression = result.choices[0].message.content.trim()
                .replace(/^\$/, '').replace(/\$$/, ''); // Remove wrapping $ if present

            return {
                expression: latexExpression,
                latex: latexExpression,
                confidence: 0.9 // OpenAI doesn't provide confidence scores
            };
        } catch (error) {
            console.error("Error recognizing math expression:", error);
            return {
                expression: "",
                latex: "",
                confidence: 0
            };
        }
    }

    validateAnswer(recognized, expected) {
        // Compare recognized answer with expected answer
        const normalizedRecognized = this.normalizeAnswer(recognized);
        const normalizedExpected = this.normalizeAnswer(expected);
        
        const exact = this.compareAnswers(normalizedRecognized, normalizedExpected);
        const similarity = this.calculateSimilarity(normalizedRecognized, normalizedExpected);
        
        return {
            correct: exact || similarity > 0.8, // Allow for close matches
            similarity: similarity,
            feedback: this.generateFeedback(normalizedRecognized, normalizedExpected, similarity)
        };
    }

    normalizeAnswer(answer) {
        if (!answer) return '';
        
        // Convert to string, trim whitespace, and lowercase
        let normalized = answer.toString().trim().toLowerCase();
        
        // Remove punctuation
        normalized = normalized.replace(/[.,;:!?()]/g, '');
        
        // Normalize whitespace
        normalized = normalized.replace(/\s+/g, ' ');
        
        // Handle number words
        const numberWords = {
            'zero': '0', 'one': '1', 'two': '2', 'three': '3', 'four': '4',
            'five': '5', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9',
            'ten': '10'
        };
        
        // Convert number words to digits
        Object.entries(numberWords).forEach(([word, digit]) => {
            normalized = normalized.replace(new RegExp(`\\b${word}\\b`, 'gi'), digit);
        });
        
        return normalized;
    }

    compareAnswers(recognized, expected) {
        // Simple exact match after normalization
        return recognized === expected;
    }

    calculateSimilarity(recognized, expected) {
        if (!recognized || !expected) return 0;
        if (recognized === expected) return 1.0;
        
        // Simple Levenshtein distance-based similarity
        const distance = this.levenshteinDistance(recognized, expected);
        const maxLength = Math.max(recognized.length, expected.length);
        
        return maxLength > 0 ? 1 - (distance / maxLength) : 0;
    }
    
    levenshteinDistance(a, b) {
        // Calculate Levenshtein distance between two strings
        if (a.length === 0) return b.length;
        if (b.length === 0) return a.length;
        
        const matrix = Array(a.length + 1).fill().map(() => Array(b.length + 1).fill(0));
        
        for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
        for (let j = 0; j <= b.length; j++) matrix[0][j] = j;
        
        for (let i = 1; i <= a.length; i++) {
            for (let j = 1; j <= b.length; j++) {
                const cost = a[i - 1] === b[j - 1] ? 0 : 1;
                matrix[i][j] = Math.min(
                    matrix[i - 1][j] + 1,
                    matrix[i][j - 1] + 1,
                    matrix[i - 1][j - 1] + cost
                );
            }
        }
        
        return matrix[a.length][b.length];
    }

    generateFeedback(recognized, expected, similarity) {
        if (similarity >= 0.9) {
            return {
                message: "Your answer is correct!",
                suggestions: [],
                commonMistakes: []
            };
        } else if (similarity >= 0.7) {
            return {
                message: "Your answer is close but not exact.",
                suggestions: ["Check your spelling or format"],
                commonMistakes: ["Minor spelling errors", "Format differences"]
            };
        } else {
            return {
                message: "Your answer needs improvement.",
                suggestions: ["Review the concept", "Practice more with similar questions"],
                commonMistakes: ["Conceptual misunderstanding", "Major errors"]
            };
        }
    }

    async providePracticeRecommendations(analysisHistory) {
        // Analyze practice history and provide recommendations
        return {
            areas: this.identifyWeakAreas(analysisHistory),
            recommendations: this.generateRecommendations(analysisHistory)
        };
    }

    identifyWeakAreas(analysisHistory) {
        // Identify areas needing improvement based on history
        return [
            {
                area: "Handwriting Clarity",
                confidence: 0.7,
                suggestions: ["Practice writing more clearly"]
            },
            {
                area: "Mathematical Notation",
                confidence: 0.8,
                suggestions: ["Review proper notation"]
            }
        ];
    }

    generateRecommendations(analysisHistory) {
        // Generate specific practice recommendations
        return [
            {
                type: "Practice Exercise",
                focus: "Clarity",
                description: "Write equations with more space between terms"
            },
            {
                type: "Review",
                focus: "Notation",
                description: "Review standard mathematical notation"
            }
        ];
    }
}

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = HandwritingAnalyzer;
}
