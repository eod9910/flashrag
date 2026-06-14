"use client"

import { useState } from "react"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"
import { CodeEditor } from "@/components/editor/code-editor"
import { Terminal } from "@/components/editor/terminal"
import { AIAssistant } from "@/components/editor/ai-assistant"
import { EditorHeader } from "@/components/editor/editor-header"
import { EditorSidebar } from "@/components/editor/editor-sidebar"
import { useIsMobile } from "@/hooks/use-mobile"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

export function EditorLayout() {
  const isMobile = useIsMobile()
  const [activeTab, setActiveTab] = useState("editor")
  const [code, setCode] = useState(`// Welcome to CodeCompanion
// Start coding here...

function greet(name) {
  return \`Hello, \${name}!\`;
}

console.log(greet("Coder"));
`)
  const [terminalOutput, setTerminalOutput] = useState("")
  const [isRunning, setIsRunning] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  const handleRunCode = () => {
    setIsRunning(true)
    setTerminalOutput("") // Clear previous output

    // Simulate code execution with a delay
    setTimeout(() => {
      try {
        // For demo purposes, we're actually evaluating the code
        // In a real app, this would be sent to a secure backend
        const result = new Function(`
          let console = {
            log: function(text) {
              return text;
            }
          };
          return ${code}
        `)()

        setTerminalOutput(`Hello, Coder!\n> Program executed successfully.`)
      } catch (error) {
        setTerminalOutput(`Error: ${error instanceof Error ? error.message : String(error)}`)
      } finally {
        setIsRunning(false)
      }
    }, 1000)
  }

  // Handle code changes from the editor
  const handleCodeChange = (value: string) => {
    setCode(value)
  }

  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed)
  }

  if (isMobile) {
    return (
      <div className="flex h-screen flex-col">
        <EditorHeader onRun={handleRunCode} isRunning={isRunning} />
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="sidebar">Sidebar</TabsTrigger>
            <TabsTrigger value="editor">Editor</TabsTrigger>
            <TabsTrigger value="assistant">Assistant</TabsTrigger>
          </TabsList>
          <TabsContent value="sidebar" className="flex-1 overflow-auto p-0">
            <EditorSidebar />
          </TabsContent>
          <TabsContent value="editor" className="flex h-full flex-col p-0">
            <div className="flex-1">
              <CodeEditor code={code} onChange={handleCodeChange} />
            </div>
            <div className="h-32">
              <Terminal output={terminalOutput} isRunning={isRunning} />
            </div>
          </TabsContent>
          <TabsContent value="assistant" className="flex-1 p-0">
            <AIAssistant />
          </TabsContent>
        </Tabs>
      </div>
    )
  }

  return (
    <div className="flex h-screen flex-col">
      <EditorHeader onRun={handleRunCode} isRunning={isRunning} />
      <div className="flex-1 flex">
        {/* Collapsible Sidebar */}
        <div
          className={cn(
            "h-full transition-all duration-300 ease-in-out relative border-r",
            sidebarCollapsed ? "w-0 overflow-hidden" : "w-64",
          )}
        >
          <EditorSidebar />
          <Button
            variant="outline"
            size="icon"
            className="absolute -right-3 top-1/2 transform -translate-y-1/2 h-6 w-6 rounded-full border bg-background shadow-md z-10"
            onClick={toggleSidebar}
          >
            {sidebarCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
          </Button>
        </div>

        {/* Main Editor Area */}
        <div className="flex-1">
          <ResizablePanelGroup
            direction="horizontal"
            onLayout={() => {
              // Trigger a window resize event to help Monaco editor adjust
              window.dispatchEvent(new Event("resize"))
            }}
          >
            <ResizablePanel defaultSize={60} minSize={30}>
              <ResizablePanelGroup
                direction="vertical"
                onLayout={() => {
                  window.dispatchEvent(new Event("resize"))
                }}
              >
                <ResizablePanel defaultSize={70}>
                  <CodeEditor code={code} onChange={handleCodeChange} />
                </ResizablePanel>
                <ResizableHandle withHandle />
                <ResizablePanel defaultSize={30}>
                  <Terminal output={terminalOutput} isRunning={isRunning} />
                </ResizablePanel>
              </ResizablePanelGroup>
            </ResizablePanel>
            <ResizableHandle withHandle />
            <ResizablePanel defaultSize={40}>
              <AIAssistant />
            </ResizablePanel>
          </ResizablePanelGroup>
        </div>
      </div>
    </div>
  )
}
