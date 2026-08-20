"use client"

import { DocumentLibraryList } from "@/components/document-library-list"

/**
 * The Library is every document you uploaded. Grouping them into subjects is
 * a separate idea and lives on the Subjects tab; this page used to show those
 * subjects, which left the app with two meanings for one word.
 */
export default function LibraryPage() {
  return <DocumentLibraryList />
}
