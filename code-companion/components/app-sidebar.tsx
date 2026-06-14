"use client"

import type React from "react"

import { usePathname, useRouter } from "next/navigation"
import { BookOpen, ChevronLeft, ChevronRight, Code, LayoutDashboard, Trophy } from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { ModeToggle } from "@/components/mode-toggle"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function AppSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { state, toggleSidebar } = useSidebar()
  const isCollapsed = state === "collapsed"

  const isActive = (path: string) => {
    return pathname === path || (path === "/" && pathname === "/")
  }

  const handleNavigation = (path: string) => (e: React.MouseEvent) => {
    e.preventDefault()
    router.push(path)
  }

  return (
    <>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <div className="flex items-center gap-2 px-4 py-2">
            <Code className="h-6 w-6 text-primary" />
            <span className={cn("text-lg font-bold transition-opacity", isCollapsed ? "opacity-0" : "opacity-100")}>
              CodeCompanion
            </span>
          </div>
          <div className="flex items-center justify-end px-4 py-2">
            <ModeToggle />
          </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Navigation</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={handleNavigation("/")} isActive={isActive("/")} tooltip="Dashboard">
                    <LayoutDashboard />
                    <span>Dashboard</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    onClick={handleNavigation("/editor")}
                    isActive={isActive("/editor")}
                    tooltip="Code Editor"
                  >
                    <Code />
                    <span>Code Editor</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    onClick={handleNavigation("/exercises")}
                    isActive={isActive("/exercises")}
                    tooltip="Exercises"
                  >
                    <BookOpen />
                    <span>Exercises</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    onClick={handleNavigation("/progress")}
                    isActive={isActive("/progress")}
                    tooltip="Progress"
                  >
                    <Trophy />
                    <span>Progress</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup>
            <SidebarGroupLabel>Learning Paths</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="JavaScript Fundamentals">
                    <span>JavaScript Fundamentals</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="React Development">
                    <span>React Development</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="TypeScript Mastery">
                    <span>TypeScript Mastery</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="Full-Stack Development">
                    <span>Full-Stack Development</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>{/* Footer content removed - no profile, settings, or logout */}</SidebarFooter>
      </Sidebar>

      {/* Toggle button positioned on the edge of the sidebar */}
      <div
        className="absolute top-1/2 z-30 -translate-y-1/2"
        style={{
          right: isCollapsed ? "25px" : "250px",
          transition: "right 0.2s ease-linear",
        }}
      >
        <Button
          variant="outline"
          size="icon"
          onClick={toggleSidebar}
          className="flex h-8 w-8 items-center justify-center rounded-full border bg-background shadow-md"
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
      </div>
    </>
  )
}
