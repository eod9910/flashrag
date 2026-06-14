/**
 * Tutor Feedback Display
 * Renders structured AI feedback
 * Part of AI Tutor Monaco Implementation
 */

"use client";

import { useAITutorStore } from "@/lib/ai-tutor-store";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, Code, Lightbulb, Target, FileText } from "lucide-react";
import { useState } from "react";

export function TutorFeedback() {
  const { currentFeedback, lastTestResult } = useAITutorStore();
  const [showPatch, setShowPatch] = useState(false);
  
  if (!currentFeedback && !lastTestResult) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Feedback</CardTitle>
          <CardDescription>
            Run "Check my code" to get AI feedback
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }
  
  return (
    <div className="space-y-4">
      {/* Test Results */}
      {lastTestResult && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              {lastTestResult.ok ? (
                <CheckCircle2 className="h-4 w-4 text-green-500" />
              ) : (
                <XCircle className="h-4 w-4 text-red-500" />
              )}
              Test Results
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span>Tests Passed:</span>
              <Badge variant={lastTestResult.ok ? "default" : "destructive"}>
                {lastTestResult.passedCount} / {lastTestResult.testCount}
              </Badge>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span>Execution Time:</span>
              <span className="font-mono">{lastTestResult.ms}ms</span>
            </div>
            
            {lastTestResult.firstError && (
              <div className="mt-4 p-3 bg-red-50 dark:bg-red-950 rounded-md">
                <p className="text-sm font-semibold text-red-700 dark:text-red-300">
                  Error: {lastTestResult.firstError.message}
                </p>
                {lastTestResult.firstError.lineHint && (
                  <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                    Line {lastTestResult.firstError.lineHint}
                    {lastTestResult.firstError.colHint && `, Column ${lastTestResult.firstError.colHint}`}
                  </p>
                )}
              </div>
            )}
            
            {lastTestResult.assertion && (
              <div className="mt-2 p-3 bg-yellow-50 dark:bg-yellow-950 rounded-md">
                <p className="text-sm font-semibold text-yellow-700 dark:text-yellow-300">
                  Assertion Failed: {lastTestResult.assertion.name}
                </p>
                <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-1">
                  {lastTestResult.assertion.message}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
      
      {/* AI Feedback */}
      {currentFeedback && (
        <>
          {/* Verdict */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                {currentFeedback.verdict === "pass" ? (
                  <CheckCircle2 className="h-5 w-5 text-green-500" />
                ) : (
                  <XCircle className="h-5 w-5 text-red-500" />
                )}
                {currentFeedback.verdict === "pass" ? "Passed!" : "Needs Work"}
              </CardTitle>
            </CardHeader>
          </Card>
          
          {/* Pinpoint Cause */}
          {currentFeedback.pinpoint && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Target className="h-4 w-4" />
                  Issue Identified
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm">{currentFeedback.pinpoint.reason}</p>
                {currentFeedback.pinpoint.spans.length > 0 && (
                  <div className="mt-2 text-xs text-muted-foreground">
                    {currentFeedback.pinpoint.spans.map((span, i) => (
                      <div key={i}>
                        Lines {span.startLine}-{span.endLine}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
          
          {/* Fix Steps */}
          {currentFeedback.fixSteps && currentFeedback.fixSteps.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Code className="h-4 w-4" />
                  How to Fix
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="list-decimal list-inside space-y-2 text-sm">
                  {currentFeedback.fixSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          )}
          
          {/* Quality Note */}
          {currentFeedback.qualityNote && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Lightbulb className="h-4 w-4" />
                  Code Quality
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm">{currentFeedback.qualityNote}</p>
              </CardContent>
            </Card>
          )}
          
          {/* Next Challenge */}
          {currentFeedback.nextChallenge && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Target className="h-4 w-4" />
                  Next Challenge
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm">{currentFeedback.nextChallenge}</p>
              </CardContent>
            </Card>
          )}
          
          {/* Optional Patch */}
          {currentFeedback.optionalPatch && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Suggested Fix
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Button
                  onClick={() => setShowPatch(!showPatch)}
                  size="sm"
                  variant="outline"
                  className="mb-2"
                >
                  {showPatch ? "Hide" : "Show"} Patch
                </Button>
                
                {showPatch && (
                  <pre className="mt-2 p-3 bg-muted rounded-md text-xs overflow-x-auto">
                    <code>{currentFeedback.optionalPatch.content}</code>
                  </pre>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

