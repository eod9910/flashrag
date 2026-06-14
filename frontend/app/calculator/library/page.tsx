"use client"

import { LibraryCardView } from "@/components/library/library-card-view"

export default function CalculatorLibraryPage() {
  return (
    <LibraryCardView
      title="Mathematics Library"
      description="Select a subject to practice mathematics problems and exercises."
      actions={["flashcards", "materials"]}
      showAddButton={false}
    />
  )
}
