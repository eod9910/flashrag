"use client"

import { useEffect, useRef } from "react"
import { useTheme } from "next-themes"
import { Skeleton } from "@/components/ui/skeleton"
import { useEditorStore } from "@/store/editor-store"

// Monaco editor will be loaded dynamically on the client
let monaco: any = null
let editor: any = null

interface CodeEditorProps {
  code: string
  onChange: (value: string) => void
}

export function CodeEditor({ code, onChange }: CodeEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null)
  const { theme } = useTheme()
  const { language, setEditorInstance } = useEditorStore()
  const isEditorReady = useRef(false)

  useEffect(() => {
    // Dynamically import Monaco editor
    import("monaco-editor").then((monacoModule) => {
      monaco = monacoModule

      // Add a small delay to ensure the container is stable before initializing
      const initEditor = () => {
        if (editorRef.current && !editor) {
          editor = monaco.editor.create(editorRef.current, {
            value: code,
            language: language,
            theme: theme === "dark" ? "vs-dark" : "vs",
            automaticLayout: false, // Disable automatic layout to prevent resize loops
            minimap: {
              enabled: true,
            },
            scrollBeyondLastLine: false,
            fontSize: 14,
            lineNumbers: "on",
            tabSize: 2,
            wordWrap: "on",
            padding: {
              top: 10,
            },
          })

          // Set up change event handler
          editor.onDidChangeModelContent(() => {
            const value = editor.getValue()
            onChange(value)
          })

          // Store editor instance in global state
          setEditorInstance(editor)
          isEditorReady.current = true

          // Manual layout update after a short delay
          setTimeout(() => {
            if (editor) {
              editor.layout()
            }
          }, 100)
        }
      }

      // Initialize with a small delay to avoid resize observer issues
      setTimeout(initEditor, 50)
    })

    return () => {
      if (editor) {
        editor.dispose()
        editor = null
      }
    }
  }, [])

  // Add a new useEffect to handle layout updates when the container size changes
  useEffect(() => {
    const handleResize = () => {
      if (editor && isEditorReady.current) {
        editor.layout()
      }
    }

    window.addEventListener("resize", handleResize)

    // Create a debounced layout function
    const debouncedLayout = () => {
      if (editor && isEditorReady.current) {
        setTimeout(() => {
          editor.layout()
        }, 10)
      }
    }

    // Set up a mutation observer to detect DOM changes that might affect layout
    if (editorRef.current) {
      const observer = new MutationObserver(debouncedLayout)
      observer.observe(editorRef.current.parentElement || document.body, {
        attributes: true,
        childList: true,
        subtree: true,
      })

      return () => {
        window.removeEventListener("resize", handleResize)
        observer.disconnect()
      }
    }

    return () => {
      window.removeEventListener("resize", handleResize)
    }
  }, [editor])

  // Update editor theme when theme changes
  useEffect(() => {
    if (monaco && editor) {
      monaco.editor.setTheme(theme === "dark" ? "vs-dark" : "vs")
    }
  }, [theme])

  // Update editor language when language changes
  useEffect(() => {
    if (monaco && editor && isEditorReady.current) {
      const model = editor.getModel()
      monaco.editor.setModelLanguage(model, language)
    }
  }, [language])

  // Update editor content when code prop changes
  useEffect(() => {
    if (editor && isEditorReady.current && code !== editor.getValue()) {
      editor.setValue(code)
    }
  }, [code])

  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex h-10 items-center justify-between border-b bg-muted/40 px-4">
        <div className="text-sm font-medium">main.js</div>
        <div className="text-xs text-muted-foreground">{language}</div>
      </div>
      <div className="relative flex-1">
        {!editor && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="space-y-2 p-8">
              <Skeleton className="h-4 w-[250px]" />
              <Skeleton className="h-4 w-[200px]" />
              <Skeleton className="h-4 w-[300px]" />
              <Skeleton className="h-4 w-[250px]" />
            </div>
          </div>
        )}
        <div ref={editorRef} className="h-full w-full" />
      </div>
    </div>
  )
}
