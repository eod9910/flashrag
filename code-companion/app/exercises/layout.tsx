"use client"

import type React from "react"

import { SidebarProvider } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import { useEffect, useState } from "react"

export default function ExercisesLayout({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false)

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return null
  }

  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex min-h-screen relative">
        <AppSidebar />
        <main className="flex-1 w-full p-4 md:p-6 lg:p-8 overflow-x-hidden">{children}</main>
      </div>
    </SidebarProvider>
  )
}
