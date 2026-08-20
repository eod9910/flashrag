import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import Link from "next/link"
import { BookOpen, BarChart3, FolderOpen, Settings, BookMarked } from "lucide-react"

export const metadata = {
  title: "FlashRAG - Flashcard Module",
  description: "Study with flashcards and interactive learning tools",
}

export default function StudyLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)] w-full bg-background">
      <div className="border-b w-full">
        <div className="flex h-14 px-4 items-center">
          <Tabs defaultValue="/study" className="w-full">
            <TabsList className="w-full justify-start h-12 px-1">
              <Link href="/study" passHref legacyBehavior>
                <TabsTrigger value="/study" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <BookOpen className="h-4 w-4" />
                    <span>Overview</span>
                  </a>
                </TabsTrigger>
              </Link>
              {/*
                Flashcards and Practice used to sit here, but neither answers
                "which flashcards?" on its own: one dead-ended on "No Document
                Selected" and the other quietly dealt three demo cards. Both are
                reached from a subject or a document instead.
              */}
              <Link href="/study/subjects" passHref legacyBehavior>
                <TabsTrigger value="/study/subjects" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <BookMarked className="h-4 w-4" />
                    <span>Subjects</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/study/library" passHref legacyBehavior>
                <TabsTrigger value="/study/library" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <FolderOpen className="h-4 w-4" />
                    <span>Library</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/study/progress" passHref legacyBehavior>
                <TabsTrigger value="/study/progress" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <BarChart3 className="h-4 w-4" />
                    <span>Progress</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/study/settings" passHref legacyBehavior>
                <TabsTrigger value="/study/settings" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <Settings className="h-4 w-4" />
                    <span>Settings</span>
                  </a>
                </TabsTrigger>
              </Link>
            </TabsList>
          </Tabs>
        </div>
      </div>
      <div className="flex-1 w-full overflow-auto">
        {children}
      </div>
    </div>
  )
} 