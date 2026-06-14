"use client"

import { useEffect, useRef, useState } from "react"
import { useTheme } from "next-themes"
import Editor, { Monaco } from "@monaco-editor/react"
import * as monaco from 'monaco-editor';

// Define the expected error structure (copied from parent)
interface ErrorMarkerData {
  lineNumber: number;
  startColumn: number;
  endColumn: number;
  endLineNumber?: number;
  message: string;
  severity?: "error" | "warning" | "info";
}

interface CodeEditorProps {
  language: string
  value: string
  onChange: (value: string | undefined) => void
  readOnly?: boolean
  markers?: ErrorMarkerData[];
  onMount?: (editor: monaco.editor.IStandaloneCodeEditor, monacoInstance: Monaco) => void;
}

export function CodeEditor({ language, value, onChange, readOnly = false, markers = [], onMount }: CodeEditorProps) {
  const { theme } = useTheme()
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null)
  const monacoRef = useRef<Monaco | null>(null)
  const [isEditorReady, setIsEditorReady] = useState(false)

  // Handle editor mount
  const handleEditorDidMount = (editor: monaco.editor.IStandaloneCodeEditor, monacoInstance: Monaco) => {
    editorRef.current = editor
    monacoRef.current = monacoInstance
    setIsEditorReady(true)
    console.log("Monaco Editor Mounted")

    // Configure Monaco's TS/JS language service to allow ESM syntax like `export ...`
    // (prevents Monaco diagnostics from squiggling valid `export` statements).
    try {
      const ts = monacoInstance.languages?.typescript
      if (ts) {
        const compilerOptions = {
          target: ts.ScriptTarget.ES2020,
          allowNonTsExtensions: true,
          module: ts.ModuleKind.ESNext,
          moduleResolution: ts.ModuleResolutionKind.NodeJs,
          // Keep JSX harmless if users paste it into JS exercises
          jsx: ts.JsxEmit.React,
        }

        ts.typescriptDefaults.setCompilerOptions(compilerOptions)
        ts.javascriptDefaults.setCompilerOptions(compilerOptions)
      }
    } catch {
      // Non-fatal: Monaco typescript service may not be available in some builds.
    }
    
    // Call parent's onMount callback if provided
    if (onMount) {
      onMount(editor, monacoInstance)
    }
  }

  // Update editor when value changes externally
  useEffect(() => {
    if (isEditorReady && editorRef.current && value !== editorRef.current.getValue()) {
      // editorRef.current.setValue(value); // Avoid resetting value if markers change it
    }
  }, [value, isEditorReady])
  
  // Apply markers using Monaco's native marker system (squiggles + gutter icons)
  useEffect(() => {
    if (!isEditorReady || !editorRef.current || !monacoRef.current) return

    const editor = editorRef.current
    const monacoInstance = monacoRef.current
    const model = editor.getModel()
    if (!model) return

    const toSeverity = (s?: ErrorMarkerData["severity"]) => {
      switch (s) {
        case "warning":
          return monacoInstance.MarkerSeverity.Warning
        case "info":
          return monacoInstance.MarkerSeverity.Info
        case "error":
        default:
          return monacoInstance.MarkerSeverity.Error
      }
    }

    const clampColumn = (lineNumber: number, column: number) => {
      const max = model.getLineMaxColumn(lineNumber)
      return Math.min(Math.max(column, 1), max)
    }

    const markerData = markers
      .filter((m) => typeof m.lineNumber === "number" && m.lineNumber >= 1)
      .map((m) => {
        const startLineNumber = m.lineNumber
        const endLineNumber = m.endLineNumber ?? m.lineNumber

        const safeStartLine = Math.min(Math.max(startLineNumber, 1), model.getLineCount())
        const safeEndLine = Math.min(Math.max(endLineNumber, 1), model.getLineCount())

        const startColRaw = m.startColumn ?? 1
        const endColRaw = m.endColumn ?? startColRaw + 1

        const startColumn = clampColumn(safeStartLine, startColRaw)
        const endColumn =
          safeStartLine === safeEndLine
            ? clampColumn(safeEndLine, endColRaw)
            : model.getLineMaxColumn(safeEndLine)

        return {
          severity: toSeverity(m.severity),
          message: m.message,
          startLineNumber: safeStartLine,
          startColumn,
          endLineNumber: safeEndLine,
          endColumn,
        }
      })

    monacoInstance.editor.setModelMarkers(model, "ai-tutor", markerData)
  }, [markers, isEditorReady])

  // Map language values to Monaco's expected formats
  const getMonacoLanguage = (lang: string) => {
    const languageMap: Record<string, string> = {
      javascript: "javascript",
      typescript: "typescript",
      python: "python",
      java: "java",
      csharp: "csharp",
      html: "html",
      css: "css",
      json: "json",
    }
    return languageMap[lang.toLowerCase()] || "plaintext"
  }

  return (
    <div className="h-full w-full border rounded-md overflow-hidden">
      <Editor
        height="100%"
        language={getMonacoLanguage(language)}
        value={value}
        theme={theme === "dark" ? "vs-dark" : "light"}
        onChange={onChange}
        onMount={handleEditorDidMount}
        options={{
          readOnly,
          glyphMargin: true,
          minimap: { enabled: true },
          scrollBeyondLastLine: false,
          fontSize: 14,
          tabSize: 2,
          automaticLayout: true,
          wordWrap: "on",
          padding: {
            top: 10,
          },
        }}
      />
    </div>
  )
} 