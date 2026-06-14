"use client"

import { useSearchParams } from "next/navigation"
import { StudyMaterialsWorkspace } from "@/components/query/study-materials-workspace"

export default function DocumentStudyMaterialsPage() {
  const searchParams = useSearchParams()
  const docId = searchParams.get("docId") || undefined
  return <StudyMaterialsWorkspace initialDocumentId={docId} />
}
