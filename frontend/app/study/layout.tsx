import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import Link from "next/link"
import { BookOpen, PenTool, BarChart3, FolderOpen, Settings, BookMarked } from "lucide-react"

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
              <Link href="/study/flashcards" passHref legacyBehavior>
                <TabsTrigger value="/study/flashcards" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <BookMarked className="h-4 w-4" />
                    <span>Flashcards</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/study/writing-mode" passHref legacyBehavior>
                <TabsTrigger value="/study/writing-mode" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <PenTool className="h-4 w-4" />
                    <span>Practice</span>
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