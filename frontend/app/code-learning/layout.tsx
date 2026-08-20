import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import Link from "next/link"
import { Code, BookOpen, BarChart3, FolderOpen, Settings, BookMarked } from "lucide-react"

export const metadata = {
  title: "FlashRAG - Code Learning Module",
  description: "Interactive code learning with exercises and AI assistance",
}

export default function CodeLearningLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)] bg-background">
      <div className="border-b">
        <div className="container flex h-14 max-w-screen-xl items-center">
          <Tabs defaultValue="/code-learning" className="w-full">
            <TabsList className="w-full justify-start h-12 px-1">
              <Link href="/code-learning" passHref legacyBehavior>
                <TabsTrigger value="/code-learning" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <Code className="h-4 w-4" />
                    <span>Overview</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/code-learning/ai-tutor" passHref legacyBehavior>
                <TabsTrigger value="/code-learning/ai-tutor" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <Code className="h-4 w-4" />
                    <span>AI Tutor</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/code-learning/exercises" passHref legacyBehavior>
                <TabsTrigger value="/code-learning/exercises" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <BookOpen className="h-4 w-4" />
                    <span>Exercises</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/code-learning/subjects" passHref legacyBehavior>
                <TabsTrigger value="/code-learning/subjects" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <BookMarked className="h-4 w-4" />
                    <span>Subjects</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/code-learning/library" passHref legacyBehavior>
                <TabsTrigger value="/code-learning/library" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <FolderOpen className="h-4 w-4" />
                    <span>Library</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/code-learning/progress" passHref legacyBehavior>
                <TabsTrigger value="/code-learning/progress" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <BarChart3 className="h-4 w-4" />
                    <span>Progress</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/code-learning/settings" passHref legacyBehavior>
                <TabsTrigger value="/code-learning/settings" className="flex items-center gap-2" asChild>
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
      <div className="flex-1">
        {children}
      </div>
    </div>
  )
} 