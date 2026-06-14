"use client"

import { ScrollArea } from "@/components/ui/scroll-area"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Search, FileCode, FolderOpen, Folder, File, Plus, ChevronDown } from "lucide-react"
import { useSidebar } from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import { useState } from "react"

export function EditorSidebar() {
  const { state } = useSidebar()
  const isCollapsed = state === "collapsed"
  const [openFolders, setOpenFolders] = useState<string[]>(["exercises", "project"])

  const toggleFolder = (folder: string) => {
    setOpenFolders((prev) => (prev.includes(folder) ? prev.filter((f) => f !== folder) : [...prev, folder]))
  }

  return (
    <div className="flex h-full flex-col border-r">
      <div className="flex items-center gap-2 border-b p-4">
        <Search className="h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search files..." className="h-8" />
      </div>
      <ScrollArea className="flex-1">
        <div className="p-4">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-medium">Files</h3>
            <Button variant="ghost" size="icon" className="h-6 w-6">
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          <div className="space-y-2">
            {/* Exercises Folder */}
            <div className="rounded-md">
              <Button
                variant="ghost"
                className="flex w-full cursor-pointer items-center justify-between rounded-md p-2 hover:bg-muted"
                onClick={() => toggleFolder("exercises")}
              >
                <div className="flex items-center gap-2">
                  {openFolders.includes("exercises") ? (
                    <FolderOpen className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Folder className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span className="text-sm">Exercises</span>
                </div>
                <ChevronDown
                  className={`h-4 w-4 text-muted-foreground transition-transform ${
                    openFolders.includes("exercises") ? "rotate-180" : ""
                  }`}
                />
              </Button>

              {openFolders.includes("exercises") && (
                <div className="ml-6 mt-1 space-y-1">
                  <Button variant="ghost" className="h-8 w-full justify-start px-2 text-xs">
                    <FileCode className="mr-2 h-4 w-4 text-blue-500" />
                    <span className="truncate">arrays.js</span>
                  </Button>
                  <Button variant="ghost" className="h-8 w-full justify-start px-2 text-xs">
                    <FileCode className="mr-2 h-4 w-4 text-blue-500" />
                    <span className="truncate">functions.js</span>
                  </Button>
                  <Button variant="ghost" className="h-8 w-full justify-start px-2 text-xs">
                    <FileCode className="mr-2 h-4 w-4 text-blue-500" />
                    <span className="truncate">objects.js</span>
                  </Button>
                </div>
              )}
            </div>

            {/* Project Folder */}
            <div className="rounded-md">
              <Button
                variant="ghost"
                className="flex w-full cursor-pointer items-center justify-between rounded-md p-2 hover:bg-muted"
                onClick={() => toggleFolder("project")}
              >
                <div className="flex items-center gap-2">
                  {openFolders.includes("project") ? (
                    <FolderOpen className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Folder className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span className="text-sm">Project</span>
                </div>
                <ChevronDown
                  className={`h-4 w-4 text-muted-foreground transition-transform ${
                    openFolders.includes("project") ? "rotate-180" : ""
                  }`}
                />
              </Button>

              {openFolders.includes("project") && (
                <div className="ml-6 mt-1 space-y-1">
                  <Button variant="ghost" className="h-8 w-full justify-start px-2 text-xs">
                    <FileCode className="mr-2 h-4 w-4 text-blue-500" />
                    <span className="truncate">main.js</span>
                  </Button>
                  <Button variant="ghost" className="h-8 w-full justify-start px-2 text-xs">
                    <File className="mr-2 h-4 w-4 text-orange-500" />
                    <span className="truncate">index.html</span>
                  </Button>
                  <Button variant="ghost" className="h-8 w-full justify-start px-2 text-xs">
                    <File className="mr-2 h-4 w-4 text-purple-500" />
                    <span className="truncate">styles.css</span>
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div className={cn("mt-6", isCollapsed ? "hidden" : "block")}>
            <h3 className="mb-2 text-sm font-medium">Current Exercise</h3>
            <div className="rounded-md border p-3">
              <h4 className="text-sm font-medium truncate">JavaScript Functions</h4>
              <p className="mt-1 text-xs text-muted-foreground line-clamp-3">
                Create a function that takes a name parameter and returns a greeting message.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" className="h-7 text-xs">
                  View Instructions
                </Button>
                <Button size="sm" className="h-7 text-xs">
                  Submit
                </Button>
              </div>
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}
