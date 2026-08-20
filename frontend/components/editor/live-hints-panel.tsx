/**
 * Live Hints Panel
 * Displays local code quality hints
 * Part of AI Tutor Monaco Implementation
 */

"use client";

import { useAITutorStore } from "@/lib/ai-tutor-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { X, AlertCircle, Info } from "lucide-react";
import type { HintCategory } from "@/lib/live-hints";

const hintIcons: Record<HintCategory, typeof AlertCircle> = {
  "missing-export": AlertCircle,
  "export-style": Info,
  "duplicate-export": AlertCircle,
  "no-return": Info,
  "unused-param": Info,
  "shadowed-variable": Info,
  "unreachable-code": AlertCircle,
  "template-literal-required": AlertCircle,
};

export function LiveHintsPanel() {
  const { liveHints, dismissHint } = useAITutorStore();
  
  if (liveHints.length === 0) {
    return null;
  }
  
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">Live Hints</h3>
      <div className="space-y-2">
        {liveHints.map((hint) => {
          const Icon = hintIcons[hint.category];
          
          return (
            <div
              key={hint.id}
              className={`flex items-start gap-2 p-3 rounded-md border ${
                hint.severity === "warning"
                  ? "bg-yellow-50 dark:bg-yellow-950 border-yellow-200 dark:border-yellow-800"
                  : "bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800"
              }`}
            >
              <Icon 
                className={`h-4 w-4 mt-0.5 flex-shrink-0 ${
                  hint.severity === "warning"
                    ? "text-yellow-600 dark:text-yellow-400"
                    : "text-blue-600 dark:text-blue-400"
                }`}
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm">{hint.message}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Line {hint.line}
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="h-6 w-6 p-0 flex-shrink-0"
                onClick={() => dismissHint(hint.id)}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

