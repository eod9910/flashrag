"use client"

import { LibraryCardView } from "@/components/library/library-card-view"

export default function StudySubjectsPage() {
  return (
    <LibraryCardView
      title="Subjects"
      description="Choose a subject to study its flashcards. Subjects group the documents you uploaded to the Library."
      actions={["flashcards", "materials", "discuss"]}
      showAddButton={false}
    />
  )
}
