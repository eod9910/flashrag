"use client"

import { LibraryCardView } from "@/components/library/library-card-view"

/**
 * Subjects are how documents get grouped. The documents themselves are the
 * Library, one tab across.
 */
export default function LibrarySubjectsPage() {
  return (
    <LibraryCardView
      title="Subjects"
      description="Subjects group the documents you uploaded. Open one to study it, or drag subjects into each other under Manage Subjects."
      actions={["flashcards", "materials", "discuss"]}
      showAddButton={false}
    />
  )
}
