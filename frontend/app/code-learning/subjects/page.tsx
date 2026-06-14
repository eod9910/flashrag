"use client"

import { LibraryCardView } from "@/components/library/library-card-view"

export default function CodeLearningSubjectsPage() {
  return (
    <LibraryCardView
      title="Library"
      description="Select a subject to practice coding exercises and learn programming."
      actions={["code", "flashcards", "discuss"]}
      showAddButton={false}
    />
  )
} 