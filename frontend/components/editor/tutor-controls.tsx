/**
 * Tutor Controls
 * Control buttons for AI Tutor (Check code, Explain failure, Auto-check)
 * Part of AI Tutor Monaco Implementation
 */

"use client";

import { useAITutorStore } from "@/lib/ai-tutor-store";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { PlayCircle, HelpCircle, Loader2 } from "lucide-react";
import { useEffect } from "react";

export function TutorControls() {
  const { 
    status,
    lastTestResult,
    autoCheckOnPause,
    checkCode,
    explainFailure,
    toggleAutoCheck
  } = useAITutorStore();
  
  const isChecking = status === "checking";
  const canExplain = lastTestResult && !lastTestResult.ok;
  
  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+Enter: Check code
      if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        if (!isChecking) {
          checkCode();
        }
      }
      
      // Ctrl+Shift+E: Explain failure
      if (e.ctrlKey && e.shiftKey && e.key === 'E') {
        e.preventDefault();
        if (canExplain && !isChecking) {
          explainFailure();
        }
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isChecking, canExplain, checkCode, explainFailure]);
  
  return (
    <div className="flex items-center gap-4">
      <Button
        onClick={checkCode}
        disabled={isChecking}
        size="sm"
        className="gap-2"
      >
        {isChecking ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <PlayCircle className="h-4 w-4" />
        )}
        Check my code
        <kbd className="ml-2 pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100">
          <span className="text-xs">Ctrl+↵</span>
        </kbd>
      </Button>
      
      <Button
        onClick={explainFailure}
        disabled={!canExplain || isChecking}
        size="sm"
        variant="outline"
        className="gap-2"
      >
        <HelpCircle className="h-4 w-4" />
        Explain this failure
        <kbd className="ml-2 pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100">
          <span className="text-xs">Ctrl+Shift+E</span>
        </kbd>
      </Button>
      
      <div className="flex items-center space-x-2">
        <Switch
          id="auto-check"
          checked={autoCheckOnPause}
          onCheckedChange={toggleAutoCheck}
        />
        <Label htmlFor="auto-check" className="text-sm">
          Auto-check on pause
        </Label>
      </div>
    </div>
  );
}

