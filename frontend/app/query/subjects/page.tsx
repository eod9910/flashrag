"use client"

import { LibraryCardView } from "@/components/library/library-card-view"

export default function QuerySubjectsPage() {
  return (
    <LibraryCardView
      title="Library"
      description="Select a subject to start a Socratic discussion or explore content."
      actions={["discuss", "flashcards", "materials"]}
      showAddButton={false}
    />
  )
} 