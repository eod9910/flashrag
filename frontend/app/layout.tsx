import type React from "react"
import { Inter } from "next/font/google"
import { ThemeProvider } from "@/components/theme-provider"
import { SidebarProvider } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { LibraryProvider } from "@/lib/library-context"
import { Toaster } from "@/components/ui/toaster"
import { Brain } from "lucide-react"
import "./globals.css"

const inter = Inter({ subsets: ["latin"] })

export const metadata = {
  title: "FlashRAG - Smart Flashcard Learning",
  description: "Educational application with RAG-powered flashcards",
    generator: 'v0.dev'
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
          <LibraryProvider>
            <SidebarProvider defaultOpen={false}>
              <div className="flex h-screen w-full">
                <AppSidebar />
                <main className="flex-1 w-full min-w-0 overflow-auto relative">
                  {/* Keep the toggle out of the way of left-aligned headers/tabs */}
                  <div className="fixed top-4 right-4 z-50">
                    <SidebarTrigger className="bg-background shadow-md border h-10 w-10 flex items-center justify-center rounded-md" />
                  </div>
                  {children}
                </main>
              </div>
            </SidebarProvider>
            <Toaster />
          </LibraryProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
