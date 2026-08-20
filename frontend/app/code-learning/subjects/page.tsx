"use client"

import { LibraryCardView } from "@/components/library/library-card-view"

export default function CodeLearningSubjectsPage() {
  return (
    <LibraryCardView
      title="Subjects"
      description="Choose a subject to work through. Subjects group the documents you uploaded to the Library."
      actions={["code", "flashcards", "discuss"]}
      showAddButton={false}
    />
  )
}
