"use client"

import { LibraryCardView } from "@/components/library/library-card-view"

export default function StudyLibraryPage() {
  return (
    <LibraryCardView
      title="Study Library"
      description="Select a subject to study flashcards and review materials."
      actions={["flashcards", "materials"]}
      showAddButton={false}
    />
  )
}
