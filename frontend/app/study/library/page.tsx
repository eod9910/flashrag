"use client"

import { DocumentLibraryList } from "@/components/document-library-list"

/**
 * The Library is the documents themselves, everywhere in the app. Grouping
 * those documents into subjects is a separate idea, and lives under Subjects.
 */
export default function StudyLibraryPage() {
  return <DocumentLibraryList />
}
