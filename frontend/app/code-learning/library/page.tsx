"use client"

import { LibraryCardView } from "@/components/library/library-card-view"

export default function CodeLearningLibraryPage() {
  return (
    <LibraryCardView
      title="Code Learning Library"
      description="Select a subject to practice coding exercises and challenges."
      actions={["flashcards", "materials"]}
      showAddButton={false}
    />
  )
}
