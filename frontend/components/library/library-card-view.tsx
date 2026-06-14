"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useLibrary } from "@/lib/library-context"
import { FolderTreeNode } from "@/lib/library-api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Plus,
  Search,
  Folder,
  FolderOpen,
  BookOpen,
  FlaskConical,
  Calculator,
  Globe,
  GraduationCap,
  Music,
  Palette,
  Code,
  Cpu,
  Heart,
  Star,
  Bookmark,
  FileText,
  Lightbulb,
  Target,
  Trophy,
  Users,
  Briefcase,
  BookMarked,
  MessageSquare,
  ClipboardList,
  Pencil,
} from "lucide-react"
import Link from "next/link"

// Icon mapping
const iconMap: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  folder: Folder,
  "folder-open": FolderOpen,
  book: BookOpen,
  "book-open": BookOpen,
  flask: FlaskConical,
  calculator: Calculator,
  globe: Globe,
  "graduation-cap": GraduationCap,
  music: Music,
  palette: Palette,
  code: Code,
  cpu: Cpu,
  heart: Heart,
  star: Star,
  bookmark: Bookmark,
  "file-text": FileText,
  lightbulb: Lightbulb,
  target: Target,
  trophy: Trophy,
  users: Users,
  briefcase: Briefcase,
}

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

  // Filter folders by search
  const filteredFolders = searchQuery
    ? folders.filter(f =>
        f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.description?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : folders

  // Action button configs
  const actionButtons: Record<LibraryCardAction, { icon: React.ReactNode; label: string; href: (folderId: string) => string }> = {
    flashcards: {
      icon: <BookMarked className="h-4 w-4 mr-1" />,
      label: "Flashcards",
      href: (id) => `/study/flashcards?folder=${id}`,
    },
    materials: {
      icon: <ClipboardList className="h-4 w-4 mr-1" />,
      label: "Materials",
      href: (id) => `/upload/study-materials?folder=${id}`,
    },
    discuss: {
      icon: <MessageSquare className="h-4 w-4 mr-1" />,
      label: "Discuss",
      href: (id) => `/query?folder=${id}`,
    },
    code: {
      icon: <Code className="h-4 w-4 mr-1" />,
      label: "Code",
      href: (id) => `/code-learning?folder=${id}`,
    },
    problems: {
      icon: <Pencil className="h-4 w-4 mr-1" />,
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
            const IconComponent = iconMap[folder.icon] || FileText
            const isSelected = selectedFolderId === folder.id
            return (
              <Card
                key={folder.id}
                className={`group hover:shadow-md transition-shadow cursor-pointer ${isSelected ? "ring-2 ring-primary" : ""}`}
                onClick={() => handleFolderClick(folder)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="h-10 w-10 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: folder.color + "20" }}
                    >
                      <IconComponent className="h-5 w-5" style={{ color: folder.color }} />
                    </div>
                    <CardTitle className="text-xl">{folder.name}</CardTitle>
                  </div>
                  <CardDescription className="mt-2">
                    {folder.description || "No description"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pb-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <FileText className="h-4 w-4" />
                    <span>{folder.documentCount || 0} resources</span>
                  </div>
                </CardContent>
                <CardFooter className="flex flex-wrap gap-2 pt-0">
                  {actions.map((action) => {
                    const config = actionButtons[action]
                    return (
                      <Button
                        key={action}
                        variant="outline"
                        size="sm"
                        asChild
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Link href={config.href(folder.id)}>
                          {config.icon}
                          {config.label}
                        </Link>
                      </Button>
                    )
                  })}
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
