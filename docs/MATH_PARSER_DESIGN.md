# FlashRAG Math Parser - Design Document

Based on Seshat's architecture (Álvaro et al., Pattern Recognition 2016)

## Overview

A Windows-native handwritten math expression parser that:
- Recognizes handwritten math using Windows Ink
- Parses spatial relationships to understand structure
- Builds expression trees
- Evaluates expressions deterministically

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        INPUT: Strokes                           │
│                  (x, y, pressure, timestamp)                    │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│              STEP 1: Stroke Segmentation                        │
│         Group strokes that form a single symbol                 │
│    (Based on: proximity, timing, overlap)                       │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│              STEP 2: Symbol Recognition                         │
│         Recognize each symbol group                             │
│    (Using: Windows Ink API)                                     │
│    Output: symbol, bounding box, confidence                     │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│              STEP 3: Spatial Relationship Analysis              │
│         Determine relationships between symbols                 │
│    - HORIZONTAL: same level (a + b)                            │
│    - SUPERSCRIPT: smaller, above-right (x²)                    │
│    - SUBSCRIPT: smaller, below-right (x₁)                      │
│    - ABOVE: fraction numerator                                  │
│    - BELOW: fraction denominator                                │
│    - INSIDE: parentheses content                                │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│              STEP 4: Expression Tree Building                   │
│         Build AST from symbols + relationships                  │
│    Using: Grammar-based parsing (simplified 2D-CYK)            │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│              STEP 5: Evaluation                                 │
│         Calculate result from expression tree                   │
│    Output: numeric result or symbolic expression               │
└─────────────────────────────────────────────────────────────────┘

## Implementation Phases

### Phase 1: Linear Expressions (Current Session)
- Recognize symbols using Windows Ink
- Parse left-to-right (no spatial complexity)
- Evaluate basic arithmetic: +, -, *, /, ()
- Examples: `2 + 2`, `3 * 5`, `(1 + 2) * 3`

### Phase 2: Symbol Bounding Boxes
- Extract bounding box for each recognized symbol
- Store position and size information
- Prepare for spatial analysis

### Phase 3: Spatial Relationships
- Implement relationship classifier:
  - `isAbove(a, b)`: a's bottom < b's vertical center
  - `isBelow(a, b)`: a's top > b's vertical center  
  - `isSuperscript(a, b)`: isAbove + smaller + right-aligned
  - `isHorizontalBar(stroke)`: long horizontal line
- Detect fraction bars and exponents

### Phase 4: Fraction Support
- Detect horizontal bar strokes
- Group symbols above → numerator
- Group symbols below → denominator
- Build Fraction(num, denom) node

### Phase 5: Exponent Support
- Detect superscript positioning
- Build Power(base, exponent) node
- Handle nested exponents

### Phase 6: Extended Symbols
- Square root (√)
- Parentheses grouping
- Variables (x, y, z)
- Common functions (sin, cos, log) - future

## Data Structures

### Stroke
```typescript
interface Stroke {
  points: Point[];
  boundingBox: BoundingBox;
  timestamp: number;
}

interface Point {
  x: number;
  y: number;
  pressure?: number;
  time?: number;
}

interface BoundingBox {
  x: number;      // left
  y: number;      // top
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}
```

### Symbol
```typescript
interface RecognizedSymbol {
  text: string;           // "2", "+", "x"
  type: SymbolType;       // DIGIT, OPERATOR, VARIABLE, GROUPING
  boundingBox: BoundingBox;
  confidence: number;
  strokes: Stroke[];
}

enum SymbolType {
  DIGIT,      // 0-9
  OPERATOR,   // +, -, *, /, =
  VARIABLE,   // x, y, z, a, b, c
  GROUPING,   // (, ), [, ]
  FRACTION_BAR,
  SPECIAL     // √, ∫, etc.
}
```

### Expression Tree
```typescript
type Expression = 
  | NumberNode
  | VariableNode
  | BinaryOpNode
  | UnaryOpNode
  | FractionNode
  | PowerNode
  | GroupNode;

interface NumberNode {
  type: 'number';
  value: number;
}

interface BinaryOpNode {
  type: 'binary';
  operator: '+' | '-' | '*' | '/' | '=';
  left: Expression;
  right: Expression;
}

interface FractionNode {
  type: 'fraction';
  numerator: Expression;
  denominator: Expression;
}

interface PowerNode {
  type: 'power';
  base: Expression;
  exponent: Expression;
}
```

## Spatial Relationship Detection (from Seshat)

Based on symbol bounding boxes, classify relationships:

```
Symbol A and Symbol B relationship:

HORIZONTAL (same level):
  |A.centerY - B.centerY| < threshold
  A is left of B or right of B

SUPERSCRIPT (exponent):
  B.bottom < A.centerY (B is above A's midline)
  B.width < A.width * 0.7 (B is smaller)
  B.left > A.centerX (B starts after A's center)

SUBSCRIPT:
  B.top > A.centerY (B is below A's midline)
  B.width < A.width * 0.7 (B is smaller)

ABOVE (fraction numerator):
  B.bottom < FractionBar.top
  horizontally overlaps with fraction bar

BELOW (fraction denominator):
  B.top > FractionBar.bottom
  horizontally overlaps with fraction bar
```

## Files to Create

### Backend (C#)
- `MathRecognizer.cs` - Extended Windows Ink recognizer with bounding boxes
- Update `Program.cs` to return symbol positions

### Backend (Node.js)
- `services/mathParserService.js` - Spatial analysis and tree building
- `services/mathEvaluatorService.js` - Expression evaluation

### Frontend
- Update `DrawingCanvas.tsx` to use new math recognition
- Add result display with step-by-step breakdown

## References

1. Álvaro, F., Sánchez, J.A., Benedí, J.M. (2016). "An Integrated Grammar-based 
   Approach for Mathematical Expression Recognition." Pattern Recognition.

2. Seshat source code: https://github.com/falvaro/seshat

3. Windows Ink API: https://docs.microsoft.com/en-us/windows/apps/develop/input/
