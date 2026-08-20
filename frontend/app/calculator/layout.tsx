import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import Link from "next/link"
import { Calculator, BookOpen, BarChart3, Navigation, Settings, BookMarked } from "lucide-react"

export const metadata = {
  title: "FlashRAG - Mathematics Module",
  description: "Learn mathematics through interactive tools and exercises",
}

export default function CalculatorLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)] bg-background">
      <div className="border-b">
        <div className="container flex h-14 max-w-screen-xl items-center">
          <Tabs defaultValue="/calculator" className="w-full">
            <TabsList className="w-full justify-start h-12 px-1">
              <Link href="/calculator" passHref legacyBehavior>
                <TabsTrigger value="/calculator" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <Navigation className="h-4 w-4" />
                    <span>Overview</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/calculator/practice" passHref legacyBehavior>
                <TabsTrigger value="/calculator/practice" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <Calculator className="h-4 w-4" />
                    <span>Practice</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/calculator/subjects" passHref legacyBehavior>
                <TabsTrigger value="/calculator/subjects" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <BookMarked className="h-4 w-4" />
                    <span>Subjects</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/calculator/library" passHref legacyBehavior>
                <TabsTrigger value="/calculator/library" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <BookOpen className="h-4 w-4" />
                    <span>Library</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/calculator/progress" passHref legacyBehavior>
                <TabsTrigger value="/calculator/progress" className="flex items-center gap-2" asChild>
                  <a className="data-[state=active]:text-primary">
                    <BarChart3 className="h-4 w-4" />
                    <span>Progress</span>
                  </a>
                </TabsTrigger>
              </Link>
              <Link href="/calculator/settings" passHref legacyBehavior>
                <TabsTrigger value="/calculator/settings" className="flex items-center gap-2" asChild>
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