"use client"

import { LibraryCardView } from "@/components/library/library-card-view"

export default function QuerySubjectsPage() {
  return (
    <LibraryCardView
      title="Subjects"
      description="Choose a subject to discuss. Subjects group the documents you uploaded to the Library."
      actions={["discuss", "flashcards", "materials"]}
      showAddButton={false}
    />
  )
}
