/**
 * Monaco Snapshot System
 * Maintains live local snapshot of editor state without calling AI models
 * Part of AI Tutor Monaco Implementation
 */

import * as monaco from 'monaco-editor';

export interface CursorPosition {
  line: number;
  column: number;
}

export interface CursorRange {
  start: CursorPosition;
  end: CursorPosition;
}

export interface EditorMeta {
  language: string;
  lineCount: number;
  charCount: number;
  hash: string;
}

export interface ExerciseInfo {
  id: string;
  topic: string;
  promptSummary: string;
  requiredExports: string[];
  constraints?: string[];
}

export interface MonacoSnapshot {
  exercise: ExerciseInfo;
  editor: EditorMeta;
  cursor: CursorRange;
  code: string;
  timestamp: number;
}

/**
 * Generate a simple rolling hash for code content
 */
function generateHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(36);
}

/**
 * MonacoSnapshotManager
 * Manages debounced snapshots of Monaco editor state
 */
export class MonacoSnapshotManager {
  private editor: monaco.editor.IStandaloneCodeEditor;
  private currentSnapshot: MonacoSnapshot | null = null;
  private debounceTimer: NodeJS.Timeout | null = null;
  private debounceDelay: number = 1500; // 1.5 seconds idle
  private onSnapshotUpdate?: (snapshot: MonacoSnapshot) => void;
  private exerciseInfo: ExerciseInfo;

  constructor(
    editor: monaco.editor.IStandaloneCodeEditor,
    exerciseInfo: ExerciseInfo,
    onSnapshotUpdate?: (snapshot: MonacoSnapshot) => void
  ) {
    this.editor = editor;
    this.exerciseInfo = exerciseInfo;
    this.onSnapshotUpdate = onSnapshotUpdate;
    
    // Initialize with first snapshot
    this.updateSnapshot();
    
    // Set up event listeners
    this.setupListeners();
  }

  private setupListeners(): void {
    // Listen to content changes with debounce
    this.editor.onDidChangeModelContent(() => {
      this.scheduleSnapshotUpdate();
    });

    // Listen to cursor changes (no debounce needed, just update cursor)
    this.editor.onDidChangeCursorSelection(() => {
      this.updateCursorOnly();
    });
  }

  private scheduleSnapshotUpdate(): void {
    // Clear existing timer
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }

    // Schedule new snapshot after debounce delay
    this.debounceTimer = setTimeout(() => {
      this.updateSnapshot();
    }, this.debounceDelay);
  }

  private updateCursorOnly(): void {
    if (!this.currentSnapshot) return;

    const selection = this.editor.getSelection();
    if (!selection) return;

    this.currentSnapshot.cursor = {
      start: {
        line: selection.startLineNumber,
        column: selection.startColumn,
      },
      end: {
        line: selection.endLineNumber,
        column: selection.endColumn,
      },
    };
  }

  private updateSnapshot(): void {
    const model = this.editor.getModel();
    if (!model) return;

    const code = model.getValue();
    const selection = this.editor.getSelection();
    const lineCount = model.getLineCount();
    const charCount = code.length;
    const hash = generateHash(code);

    const snapshot: MonacoSnapshot = {
      exercise: this.exerciseInfo,
      editor: {
        language: model.getLanguageId(),
        lineCount,
        charCount,
        hash,
      },
      cursor: selection ? {
        start: {
          line: selection.startLineNumber,
          column: selection.startColumn,
        },
        end: {
          line: selection.endLineNumber,
          column: selection.endColumn,
        },
      } : {
        start: { line: 1, column: 1 },
        end: { line: 1, column: 1 },
      },
      code,
      timestamp: Date.now(),
    };

    this.currentSnapshot = snapshot;

    // Notify listeners
    if (this.onSnapshotUpdate) {
      this.onSnapshotUpdate(snapshot);
    }
  }

  /**
   * Get current snapshot (force update if needed)
   */
  public getCurrentSnapshot(forceUpdate: boolean = false): MonacoSnapshot | null {
    if (forceUpdate) {
      this.updateSnapshot();
    }
    return this.currentSnapshot;
  }

  /**
   * Update exercise info
   */
  public updateExerciseInfo(exerciseInfo: ExerciseInfo): void {
    this.exerciseInfo = exerciseInfo;
    this.updateSnapshot();
  }

  /**
   * Clean up
   */
  public dispose(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
  }
}

