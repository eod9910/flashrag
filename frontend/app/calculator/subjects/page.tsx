"use client"

import { LibraryCardView } from "@/components/library/library-card-view"

export default function CalculatorSubjectsPage() {
  return (
    <LibraryCardView
      title="Subjects"
      description="Choose a subject to practise. Subjects group the documents you uploaded to the Library."
      actions={["problems", "flashcards", "discuss"]}
      showAddButton={false}
    />
  )
}
