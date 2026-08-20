/**
 * AI Tutor Editor Page
 * Enhanced code editor with AI Tutor integration
 * Part of AI Tutor Monaco Implementation
 */

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { MessageSquareText, Play } from "lucide-react";
import { CodeEditor } from "@/components/editor/code-editor";
import { AIAssistant } from "@/components/editor/ai-assistant";
import { TutorStatusChip } from "@/components/editor/tutor-status-chip";
import { TutorControls } from "@/components/editor/tutor-controls";
import { TutorFeedback } from "@/components/editor/tutor-feedback";
import { LiveHintsPanel } from "@/components/editor/live-hints-panel";
import { useAITutorStore } from "@/lib/ai-tutor-store";
import { MonacoSnapshotManager, type ExerciseInfo } from "@/lib/monaco-snapshot";
import { analyzeCodeForHints } from "@/lib/live-hints";
import { CodeExecutor } from "@/lib/code-executor";
import type { Monaco as MonacoInstance } from "@monaco-editor/react";
import type * as monaco from "monaco-editor";

// Mock exercise data (in real implementation, this would come from a database)
const mockExercise: ExerciseInfo = {
  id: "js-basics-greet",
  topic: "Functions and String Interpolation",
  promptSummary: "Write a function that greets a person by name",
  requiredExports: ["greet"],
  constraints: ["Must use template literals", "Must return a string"]
};

export default function AITutorPage() {
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const snapshotManagerRef = useRef<MonacoSnapshotManager | null>(null);
  const codeExecutorRef = useRef<CodeExecutor | null>(null);
  const [code, setCode] = useState(`// Write a function that greets a person by name
// Export it as 'greet'
// Example: greet("Alice") should return "Hello, Alice!"

function greet(name) {
  // Your code here
}

export { greet }
`);
  const [consoleOutput, setConsoleOutput] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [markers, setMarkers] = useState<
    Array<{
      lineNumber: number;
      startColumn: number;
      endColumn: number;
      endLineNumber?: number;
      message: string;
      severity?: "error" | "warning" | "info";
    }>
  >([]);
  
  const {
    updateSnapshot,
    setLiveHints,
    liveHints,
    lastTestResult,
    currentFeedback,
    status,
    statusMessage,
    lastCheckTimestamp,
  } = useAITutorStore();
  
  // Initialize snapshot manager when editor is ready
  const handleEditorMount = (
    editor: monaco.editor.IStandaloneCodeEditor,
    _monacoInstance: MonacoInstance
  ) => {
    editorRef.current = editor;
    
    // Initialize code executor
    codeExecutorRef.current = new CodeExecutor();
    
    // Create snapshot manager
    snapshotManagerRef.current = new MonacoSnapshotManager(
      editor,
      mockExercise,
      (snapshot) => {
        // Update store with new snapshot
        updateSnapshot(snapshot);
        
        // Analyze code for hints
        const hints = analyzeCodeForHints(
          snapshot.code,
          mockExercise.requiredExports,
          mockExercise.constraints
        );
        setLiveHints(hints);
      }
    );
  };

  const derivedMarkers = useMemo(() => {
    const m: Array<{
      lineNumber: number;
      startColumn: number;
      endColumn: number;
      endLineNumber?: number;
      message: string;
      severity?: "error" | "warning" | "info";
    }> = [];

    const codeLines = code.split("\n");
    const tutorMsg = (msg: string) => (msg.startsWith("Tutor:") ? msg : `Tutor: ${msg}`);
    const findKeywordRange = (lineText: string, keyword: string) => {
      const idx = lineText.indexOf(keyword);
      if (idx >= 0) {
        const start = idx + 1;
        return { startColumn: start, endColumn: start + keyword.length };
      }
      // fallback: first non-whitespace char
      const first = lineText.match(/\S/);
      const start = (first?.index ?? 0) + 1;
      return { startColumn: start, endColumn: start + 1 };
    };

    // Live hints (local heuristics)
    // Only start highlighting these AFTER the first "Check my code" has been run.
    if (lastCheckTimestamp > 0) {
      for (const hint of liveHints) {
        const startColumn = hint.startColumn ?? 1;
        const endColumn = hint.endColumn ?? startColumn + 1;

        m.push({
          lineNumber: hint.line,
          startColumn,
          endColumn,
          endLineNumber: hint.endLineNumber,
          message: tutorMsg(hint.message),
          severity: hint.severity === "warning" ? "warning" : "info",
        });
      }
    }

    // Test failures
    if (lastTestResult && !lastTestResult.ok) {
      const line = lastTestResult.firstError?.lineHint ?? 1;
      const col = lastTestResult.firstError?.colHint ?? 1;
      const msg =
        lastTestResult.firstError?.message ||
        lastTestResult.assertion?.message ||
        "Test failed";

      m.push({
        lineNumber: line,
        startColumn: col,
        endColumn: col + 1,
        message: tutorMsg(msg),
        severity: "error",
      });
    }

    // Structured AI feedback pinpoint spans (line ranges)
    if (currentFeedback?.pinpoint?.spans?.length) {
      for (const span of currentFeedback.pinpoint.spans) {
        // If it's a single-line pinpoint, don't blanket-highlight the whole line.
        if (span.startLine === span.endLine) {
          const lineText = codeLines[span.startLine - 1] ?? "";
          const reason = currentFeedback.pinpoint.reason.toLowerCase();

          // Heuristic: if the reason mentions a token, highlight just that token.
          if (reason.includes("export")) {
            const { startColumn, endColumn } = findKeywordRange(lineText, "export");
            m.push({
              lineNumber: span.startLine,
              startColumn,
              endColumn,
              message: tutorMsg(currentFeedback.pinpoint.reason),
              severity: currentFeedback.verdict === "fail" ? "error" : "info",
            });
            continue;
          }

          if (reason.includes("template") || reason.includes("backtick") || reason.includes("literal")) {
            // Highlight the first quote/backtick on the line if present.
            const quoteMatch = lineText.match(/[`"']/);
            const start = (quoteMatch?.index ?? 0) + 1;
            m.push({
              lineNumber: span.startLine,
              startColumn: start,
              endColumn: start + 1,
              message: tutorMsg(currentFeedback.pinpoint.reason),
              severity: currentFeedback.verdict === "fail" ? "error" : "info",
            });
            continue;
          }

          // Default: highlight the first token only.
          const { startColumn, endColumn } = findKeywordRange(lineText, lineText.trim().split(/\s+/)[0] ?? "");
          m.push({
            lineNumber: span.startLine,
            startColumn,
            endColumn,
            message: tutorMsg(currentFeedback.pinpoint.reason),
            severity: currentFeedback.verdict === "fail" ? "error" : "info",
          });
          continue;
        }

        m.push({
          lineNumber: span.startLine,
          endLineNumber: span.endLine,
          startColumn: 1,
          endColumn: 9999,
          message: tutorMsg(currentFeedback.pinpoint.reason),
          severity: currentFeedback.verdict === "fail" ? "error" : "info",
        });
      }
    }

    return m;
  }, [liveHints, lastTestResult, currentFeedback, lastCheckTimestamp, code]);

  useEffect(() => {
    setMarkers(derivedMarkers);
  }, [derivedMarkers]);
  
  // Run code and show console output
  const handleRunCode = async () => {
    if (!code.trim()) return;
    
    setIsRunning(true);
    setConsoleOutput([]);
    
    try {
      // Execute code without tests to just get console output
      const emptyTests = '// No tests, just run the code';
      const result = await codeExecutorRef.current?.executeCode(code, emptyTests, 2000);
      
      if (result) {
        setConsoleOutput(result.logs.length > 0 ? result.logs : ['// Code executed successfully (no output)']);
      }
    } catch (error: any) {
      setConsoleOutput([`Error: ${error.message}`]);
    } finally {
      setIsRunning(false);
    }
  };
  
  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (snapshotManagerRef.current) {
        snapshotManagerRef.current.dispose();
        snapshotManagerRef.current = null;
      }
      if (codeExecutorRef.current) {
        codeExecutorRef.current.dispose();
        codeExecutorRef.current = null;
      }
    };
  }, []);
  
  const handleCodeChange = (value: string | undefined) => {
    if (value !== undefined) {
      setCode(value);
    }
  };
  
  return (
    <div className="container max-w-screen-2xl mx-auto py-8">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">AI Tutor - Code Editor</h1>
          <p className="text-muted-foreground mt-1">
            {mockExercise.topic}
          </p>
        </div>
        <TutorStatusChip />
      </div>
      
      {/* Exercise Prompt */}
      <Card className="mb-6 p-4">
        <h2 className="font-semibold mb-2">Exercise</h2>
        <p className="text-sm text-muted-foreground mb-3">
          {mockExercise.promptSummary}
        </p>
        <div className="flex gap-4 text-xs">
          <div>
            <span className="font-semibold">Required:</span>{" "}
            {mockExercise.requiredExports.join(", ")}
          </div>
          {mockExercise.constraints && (
            <div>
              <span className="font-semibold">Constraints:</span>{" "}
              {mockExercise.constraints.join(", ")}
            </div>
          )}
        </div>
      </Card>
      
      {/* Controls */}
      <div className="mb-6 flex items-center gap-4">
        <TutorControls />
        <Button
          onClick={handleRunCode}
          variant="outline"
          size="sm"
          className="gap-2"
        >
          <Play className="h-4 w-4" />
          Run Code
        </Button>

        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" size="sm" className="gap-2">
              <MessageSquareText className="h-4 w-4" />
              Feedback & Hints
            </Button>
          </SheetTrigger>
          <SheetContent
            side="bottom"
            className="h-[75vh] p-0"
          >
            <div className="h-full p-6">
              <SheetHeader className="mb-4">
                <SheetTitle>Feedback & Hints</SheetTitle>
              </SheetHeader>

              <Tabs defaultValue="feedback" className="h-[calc(100%-3rem)] w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="feedback">Feedback</TabsTrigger>
                  <TabsTrigger value="hints">Hints</TabsTrigger>
                </TabsList>

                <TabsContent value="feedback" className="mt-4 h-[calc(100%-3rem)]">
                  <div className="h-full overflow-y-auto pr-2">
                    <TutorFeedback />
                  </div>
                </TabsContent>

                <TabsContent value="hints" className="mt-4 h-[calc(100%-3rem)]">
                  <div className="h-full overflow-y-auto pr-2">
                    <LiveHintsPanel />
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          </SheetContent>
        </Sheet>
      </div>
      
      {/* Main Layout */}
      <ResizablePanelGroup
        direction="horizontal"
        className="min-h-[740px] w-full gap-6 rounded-md"
      >
        <ResizablePanel defaultSize={70} minSize={45}>
          <div className="h-full space-y-6">
          <Card className="border rounded-md h-[500px] overflow-hidden">
            <div className="bg-muted/50 p-2 text-sm border-b flex justify-between">
              <span className="font-medium">main.js</span>
              <span className="text-muted-foreground">JavaScript</span>
            </div>
            <div className="h-[calc(100%-2.5rem)]">
              <CodeEditor 
                language="javascript"
                value={code}
                onChange={handleCodeChange}
                onMount={handleEditorMount}
                markers={markers}
              />
            </div>
          </Card>
          
          {/* Console Output - Always Visible */}
          <Card className="border rounded-md h-[200px] overflow-hidden">
            <div className="bg-muted/50 p-2 text-sm border-b flex justify-between items-center">
              <span className="font-medium">Console Output</span>
              <span className="text-xs text-muted-foreground">
                {isRunning ? 'Running...' : consoleOutput.length > 0 ? 'Ready' : 'Press "Run Code" to execute'}
              </span>
            </div>
            <div className="h-[calc(100%-2.5rem)] p-3 font-mono text-xs bg-black text-green-400 overflow-auto whitespace-pre-wrap">
              {isRunning ? (
                <div className="text-yellow-400">Executing code...</div>
              ) : consoleOutput.length > 0 ? (
                consoleOutput.map((log, i) => (
                  <div key={i} className="mb-1">{log}</div>
                ))
              ) : (
                <div className="text-gray-500">
                  {"// Console output will appear here\n// Click \"Run Code\" to execute your code\n// Use console.log() to print output"}
                </div>
              )}
            </div>
          </Card>
          </div>
        </ResizablePanel>

        <ResizableHandle withHandle />

        <ResizablePanel defaultSize={30} minSize={20}>
          <div className="h-[740px]">
            <AIAssistant
              currentCode={code}
              currentLanguage="javascript"
              tutorContext={{
                lastTestResult,
                currentFeedback,
                lastRunLogs: consoleOutput,
                status,
                statusMessage,
                lastCheckTimestamp,
              }}
              autoCoachOnFail
            />
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}

