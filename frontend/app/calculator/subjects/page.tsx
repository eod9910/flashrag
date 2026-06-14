"use client"

import { LibraryCardView } from "@/components/library/library-card-view"

export default function MathSubjectsPage() {
  return (
    <LibraryCardView
      title="Library"
      description="Select a subject to practice math problems and calculations."
      actions={["problems", "flashcards", "discuss"]}
      showAddButton={false}
    />
  )
} 