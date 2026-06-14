/**
 * Tutor Status Chip
 * Displays current AI Tutor status
 * Part of AI Tutor Monaco Implementation
 */

"use client";

import { useAITutorStore } from "@/lib/ai-tutor-store";
import { Badge } from "@/components/ui/badge";

const statusColors = {
  idle: "bg-gray-500",
  "snapshot-updated": "bg-blue-500",
  "ready-to-check": "bg-green-500",
  checking: "bg-yellow-500 animate-pulse",
  "feedback-ready": "bg-purple-500",
  error: "bg-red-500"
};

export function TutorStatusChip() {
  const { status, statusMessage } = useAITutorStore();
  
  return (
    <Badge 
      className={`${statusColors[status]} text-white border-none`}
      variant="outline"
    >
      {statusMessage}
    </Badge>
  );
}

