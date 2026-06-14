"use client"

import { LibraryCardView } from "@/components/library/library-card-view"

export default function StudyLibraryPage() {
  return (
    <LibraryCardView
      title="Library"
      description="Select a subject to study with flashcards and review materials."
      actions={["flashcards", "materials", "discuss"]}
      showAddButton={false}
    />
  )
} 