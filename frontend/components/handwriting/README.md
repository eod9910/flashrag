# Handwriting Recognition for FlashRAG

This directory contains components for implementing handwriting recognition capabilities in the FlashRAG application. The feature allows users to write answers to flashcards and have them automatically recognized and validated.

## Components

### WritingCanvas.tsx
A component that provides a canvas for users to write their answers. Features include:
- Responsive canvas that adapts to different screen sizes
- Support for both mouse and touch input
- Buttons for clearing, rotating, and submitting drawings
- Captures drawing as PNG data URI for processing

### RecognitionResult.tsx
A component that displays the results of handwriting recognition:
- Shows recognized text from the user's handwriting
- Displays LaTeX for math expressions
- Shows validation results comparing against expected answers
- Provides feedback on correctness with similarity scoring

## Integration

The handwriting components are integrated with the FlashRAG application through:

1. **Handwriting Library** (`lib/handwriting.ts`):
   - `HandwritingAnalyzer` class using OpenAI's Vision models
   - Text recognition and validation functionality
   - Math expression parsing

2. **React Hook** (`lib/hooks/useHandwritingRecognition.ts`):
   - Provides React components with handwriting recognition capabilities
   - Manages API key initialization and state
   - Handles recognition requests and results

## Usage Example

The handwriting feature is showcased in the Writing Mode study interface (`app/study/writing-mode/page.tsx`), where users can:
1. Enter their OpenAI API key
2. View flashcard questions
3. Write answers on the canvas
4. Submit for recognition and validation
5. View feedback on their answers

## Requirements

- OpenAI API key with access to GPT-4o (Vision) capabilities
- Modern browser with canvas support
- React 18+ and Next.js 13+

## Future Improvements

- Offline recognition for basic text and numbers
- Support for multiple languages
- Enhanced math expression recognition
- Store API keys securely on the server
- Performance optimizations for mobile devices 