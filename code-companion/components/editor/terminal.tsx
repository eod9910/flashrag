"use client"

import { useEffect, useRef } from "react"
import { Loader2 } from "lucide-react"

interface TerminalProps {
  output: string
  isRunning: boolean
}

export function Terminal({ output, isRunning }: TerminalProps) {
  const terminalRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom when output changes
  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight
    }
  }, [output])

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-10 items-center justify-between border-b bg-muted/40 px-4">
        <div className="text-sm font-medium">Terminal</div>
        {isRunning && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            Running...
          </div>
        )}
      </div>
      <div ref={terminalRef} className="flex-1 overflow-auto bg-black p-4 font-mono text-sm text-green-400">
        {output ? (
          output.split("\n").map((line, i) => (
            <div key={i} className="whitespace-pre-wrap">
              {line}
            </div>
          ))
        ) : (
          <div className="text-muted-foreground">Run your code to see output here...</div>
        )}
      </div>
    </div>
  )
}
