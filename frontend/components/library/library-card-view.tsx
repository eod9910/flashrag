"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { useLibrary } from "@/lib/library-context"
import { FolderTreeNode } from "@/lib/library-api"
import { flattenTree, resourceCount } from "@/lib/folder-tree"
import { FolderIcon } from "@/components/library/folder-icon"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Plus,
  Search,
  Folder,
  Code,
  FileText,
  BookMarked,
  MessageSquare,
  ClipboardList,
  Pencil,
  CornerDownRight,
} from "lucide-react"
import Link from "next/link"

export type LibraryCardAction = "flashcards" | "materials" | "discuss" | "code" | "problems"

interface LibraryCardViewProps {
  title?: string
  description?: string
  actions?: LibraryCardAction[]  // Which action buttons to show
  showAddButton?: boolean        // Show "Add Subject" button
  onAddClick?: () => void        // Callback when Add is clicked
  onFolderClick?: (folder: FolderTreeNode) => void  // Callback when a card is clicked
  selectedFolderId?: string | null
}

export function LibraryCardView({
  title = "Library",
  description = "Browse educational resources and study materials across all subjects.",
  actions = ["flashcards", "materials", "discuss"],
  showAddButton = false,
  onAddClick,
  onFolderClick,
  selectedFolderId,
}: LibraryCardViewProps) {
  const router = useRouter()
  const { folders, loading } = useLibrary()
  const [searchQuery, setSearchQuery] = useState("")
  
  // Default folder click handler - navigate to library folder detail
  const handleFolderClick = (folder: FolderTreeNode) => {
    if (onFolderClick) {
      onFolderClick(folder)
    } else {
      // Navigate to the main Library module folder view
      router.push(`/library/${folder.id}`)
    }
  }

  // Searching reaches nested subjects, which are otherwise only visible on
  // the card of the subject that contains them.
  const filteredFolders = useMemo(() => {
    const query = searchQuery.toLowerCase().trim()
    if (!query) return folders

    return flattenTree(folders)
      .filter(({ folder }) =>
        folder.name.toLowerCase().includes(query) ||
        folder.description?.toLowerCase().includes(query)
      )
      .map(({ folder }) => folder)
  }, [folders, searchQuery])

  // Action button configs. The icon is a component rather than an element so
  // the same action can render full-width on a card and icon-only on a
  // sub-subject row.
  const actionButtons: Record<
    LibraryCardAction,
    { Icon: React.ComponentType<{ className?: string }>; label: string; href: (folderId: string) => string }
  > = {
    flashcards: {
      Icon: BookMarked,
      label: "Flashcards",
      // /study/flashcards reads only a docId and cannot open a subject, so this
      // pointed at a page that could never show the subject's cards.
      href: (id) => `/study/writing-mode?folder=${id}`,
    },
    materials: {
      Icon: ClipboardList,
      label: "Materials",
      // Study materials are generated per document, so a subject opens its
      // document list rather than the single-document workbench.
      href: (id) => `/upload/library/${id}`,
    },
    discuss: {
      Icon: MessageSquare,
      label: "Discuss",
      href: () => "/query/chat",
    },
    code: {
      Icon: Code,
      label: "Code",
      href: (id) => `/code-learning?folder=${id}`,
    },
    problems: {
      Icon: Pencil,
      label: "Problems",
      href: (id) => `/calculator?folder=${id}`,
    },
  }

  return (
    <div className="container py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="text-muted-foreground">{description}</p>
        </div>
        {showAddButton && (
          <Button onClick={onAddClick}>
            <Plus className="h-4 w-4 mr-2" />
            Add Subject
          </Button>
        )}
      </div>

      {/* Search */}
      <div className="relative mb-6 max-w-md">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search subjects..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader>
                <div className="h-6 bg-muted rounded w-3/4" />
                <div className="h-4 bg-muted rounded w-full mt-2" />
              </CardHeader>
              <CardContent>
                <div className="h-4 bg-muted rounded w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredFolders.length === 0 ? (
        <div className="text-center py-12">
          <Folder className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">
            {searchQuery ? "No subjects found" : "No subjects yet"}
          </h3>
          <p className="text-muted-foreground mb-4">
            {searchQuery
              ? "Try a different search term"
              : "Create subjects in the Document Module to organize your learning materials"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredFolders.map((folder) => {
            const isSelected = selectedFolderId === folder.id
            const children = folder.children || []
            const total = resourceCount(folder)
            return (
              <Card
                key={folder.id}
                className={`group hover:shadow-md transition-shadow cursor-pointer ${isSelected ? "ring-2 ring-primary" : ""}`}
                onClick={() => handleFolderClick(folder)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <FolderIcon icon={folder.icon} color={folder.color} />
                    <CardTitle className="truncate text-xl">{folder.name}</CardTitle>
                  </div>
                  <CardDescription className="mt-2">
                    {folder.description || "No description"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pb-3 space-y-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <FileText className="h-4 w-4" />
                    <span>{total} {total === 1 ? "resource" : "resources"}</span>
                  </div>

                  {children.length > 0 && (
                    <div className="rounded-md border bg-muted/30 p-1">
                      {children.map((child) => (
                        <div
                          key={child.id}
                          className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-muted"
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleFolderClick(child)
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left"
                          >
                            <CornerDownRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <FolderIcon icon={child.icon} color={child.color} size="sm" />
                            <span className="truncate">{child.name}</span>
                            <span className="ml-auto shrink-0 pl-2 text-xs text-muted-foreground">
                              {resourceCount(child)}
                            </span>
                          </button>

                          {/* A sub-subject's own actions. Spanish's flashcards
                              belong to Spanish, not to the subject holding it. */}
                          <div className="flex shrink-0 items-center" onClick={(e) => e.stopPropagation()}>
                            {actions.map((action) => {
                              const { Icon, label, href } = actionButtons[action]
                              const empty = action === "flashcards" && resourceCount(child) === 0
                              return empty ? (
                                <Button
                                  key={action}
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6"
                                  disabled
                                  title={`${label} — nothing in this subject yet`}
                                >
                                  <Icon className="h-3.5 w-3.5" />
                                </Button>
                              ) : (
                                <Button key={action} variant="ghost" size="icon" className="h-6 w-6" asChild>
                                  <Link
                                    href={href(child.id)}
                                    aria-label={`${label} for ${child.name}`}
                                    title={`${label} for ${child.name}`}
                                  >
                                    <Icon className="h-3.5 w-3.5" />
                                  </Link>
                                </Button>
                              )
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
                {/* Only a subject with no sub-subjects needs these: once its
                    children are listed each carries its own, and the parent's
                    have moved to the header. */}
                {children.length === 0 && (
                  <CardFooter className="flex flex-wrap gap-2 pt-0">
                    {actions.map((action) => {
                      const { Icon, label, href } = actionButtons[action]
                      const empty = action === "flashcards" && total === 0
                      return empty ? (
                        <Button
                          key={action}
                          variant="outline"
                          size="sm"
                          disabled
                          title="Nothing in this subject yet"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Icon className="h-4 w-4 mr-1" />
                          {label}
                        </Button>
                      ) : (
                        <Button
                          key={action}
                          variant="outline"
                          size="sm"
                          asChild
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Link href={href(folder.id)}>
                            <Icon className="h-4 w-4 mr-1" />
                            {label}
                          </Link>
                        </Button>
                      )
                    })}
                  </CardFooter>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
