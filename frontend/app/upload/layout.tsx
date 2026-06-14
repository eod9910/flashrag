import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import Link from "next/link"
import { Upload, Library, FolderIcon, Settings, FolderOpen, BarChart3 } from "lucide-react"

export const metadata = {
  title: "FlashRAG - Document Module",
  description: "Upload and manage your documents for learning",
}

export default function UploadLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)] bg-background">
      <div className="border-b">
        <div className="container flex h-14 max-w-screen-xl items-center">
          <Tabs defaultValue="/upload" className="w-full">
            <TabsList className="w-full justify-start h-12 px-1">
              <Link href="/upload" passHref legacyBehavior>
                <TabsTrigger value="/upload" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <FolderIcon className="h-4 w-4" />
                    <span>Overview</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/upload/new" passHref legacyBehavior>
                <TabsTrigger value="/upload/new" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <Upload className="h-4 w-4" />
                    <span>Upload</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/upload/library" passHref legacyBehavior>
                <TabsTrigger value="/upload/library" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <Library className="h-4 w-4" />
                    <span>Library</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/upload/subjects" passHref legacyBehavior>
                <TabsTrigger value="/upload/subjects" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <FolderOpen className="h-4 w-4" />
                    <span>Subjects</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/upload/progress" passHref legacyBehavior>
                <TabsTrigger value="/upload/progress" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <BarChart3 className="h-4 w-4" />
                    <span>Progress</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/upload/settings" passHref legacyBehavior>
                <TabsTrigger value="/upload/settings" className="flex items-center gap-2" asChild>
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