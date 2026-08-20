"use client"

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Library, FolderOpen, Clock, Star } from "lucide-react"

export default function LibraryLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  
  const isActive = (path: string) => {
    if (path === '/library') return pathname === '/library'
    return pathname.startsWith(path)
  }

  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)] bg-background">
      <div className="border-b">
        <div className="container flex h-14 max-w-screen-xl items-center">
          <Tabs value={pathname} className="w-full">
            <TabsList className="w-full justify-start h-12 px-1">
              <Link href="/library" passHref legacyBehavior>
                <TabsTrigger 
                  value="/library" 
                  className={`flex items-center gap-2 ${isActive('/library') && !pathname.includes('/library/') ? 'data-[state=active]:text-primary' : ''}`}
                  asChild
                >
                  <a>
                    <Library className="h-4 w-4" />
                    <span>Documents</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/library/subjects" passHref legacyBehavior>
                <TabsTrigger
                  value="/library/subjects"
                  className={`flex items-center gap-2 ${isActive('/library/subjects') ? 'data-[state=active]:text-primary' : ''}`}
                  asChild
                >
                  <a>
                    <FolderOpen className="h-4 w-4" />
                    <span>Subjects</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/library/recent" passHref legacyBehavior>
                <TabsTrigger 
                  value="/library/recent" 
                  className={`flex items-center gap-2 ${isActive('/library/recent') ? 'data-[state=active]:text-primary' : ''}`}
                  asChild
                >
                  <a>
                    <Clock className="h-4 w-4" />
                    <span>Recent</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/library/favorites" passHref legacyBehavior>
                <TabsTrigger 
                  value="/library/favorites" 
                  className={`flex items-center gap-2 ${isActive('/library/favorites') ? 'data-[state=active]:text-primary' : ''}`}
                  asChild
                >
                  <a>
                    <Star className="h-4 w-4" />
                    <span>Favorites</span>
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
