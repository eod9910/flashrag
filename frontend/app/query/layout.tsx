import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import Link from "next/link"
import { Search, MessageSquare, History, BookmarkIcon, BarChart3, FolderOpen, Settings, BookMarked } from "lucide-react"

export const metadata = {
  title: "FlashRAG - Query Module",
  description: "Ask questions about your documents and get accurate answers",
}

export default function QueryLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)] bg-background">
      <div className="border-b">
        <div className="container flex h-14 max-w-screen-xl items-center">
          <Tabs defaultValue="/query" className="w-full">
            <TabsList className="w-full justify-start h-12 px-1">
              <Link href="/query" passHref legacyBehavior>
                <TabsTrigger value="/query" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <Search className="h-4 w-4" />
                    <span>Overview</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/query/chat" passHref legacyBehavior>
                <TabsTrigger value="/query/chat" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <MessageSquare className="h-4 w-4" />
                    <span>Chat</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/query/history" passHref legacyBehavior>
                <TabsTrigger value="/query/history" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <History className="h-4 w-4" />
                    <span>History</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/query/saved" passHref legacyBehavior>
                <TabsTrigger value="/query/saved" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <BookmarkIcon className="h-4 w-4" />
                    <span>Saved</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/query/subjects" passHref legacyBehavior>
                <TabsTrigger value="/query/subjects" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <BookMarked className="h-4 w-4" />
                    <span>Subjects</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/query/library" passHref legacyBehavior>
                <TabsTrigger value="/query/library" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <FolderOpen className="h-4 w-4" />
                    <span>Library</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/query/progress" passHref legacyBehavior>
                <TabsTrigger value="/query/progress" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <BarChart3 className="h-4 w-4" />
                    <span>Progress</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/query/settings" passHref legacyBehavior>
                <TabsTrigger value="/query/settings" className="flex items-center gap-2" asChild>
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