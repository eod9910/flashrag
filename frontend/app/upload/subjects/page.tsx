"use client"

import { useState } from "react"
import { FolderTreeNode } from "@/lib/library-api"
import { useLibrary } from "@/lib/library-context"
import { FolderDialog, DeleteFolderDialog } from "@/components/library/folder-dialog"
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
  MoreHorizontal,
  Pencil,
  Trash2,
  BookMarked,
  MessageSquare,
  ClipboardList,
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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

export default function ManageSubjectsPage() {
  const { folders, loading, createFolder, updateFolder, deleteFolder } = useLibrary()
  const [searchQuery, setSearchQuery] = useState("")
  
  // Dialog states
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedFolder, setSelectedFolder] = useState<FolderTreeNode | null>(null)
  const [dialogLoading, setDialogLoading] = useState(false)

  // Filter folders by search
  const filteredFolders = searchQuery
    ? folders.filter(f => 
        f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.description?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : folders

  // Handlers
  const handleCreateSubmit = async (data: { name: string; icon: string; color: string; description: string }) => {
    setDialogLoading(true)
    await createFolder(data)
    setCreateDialogOpen(false)
    setDialogLoading(false)
  }

  const handleEditSubmit = async (data: { name: string; icon: string; color: string; description: string }) => {
    if (!selectedFolder) return
    setDialogLoading(true)
    await updateFolder(selectedFolder.id, data)
    setEditDialogOpen(false)
    setDialogLoading(false)
  }

  const handleDeleteConfirm = async (recursive: boolean) => {
    if (!selectedFolder) return
    setDialogLoading(true)
    await deleteFolder(selectedFolder.id, recursive)
    setDeleteDialogOpen(false)
    setDialogLoading(false)
  }

  return (
    <div className="container py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Manage Subjects</h1>
          <p className="text-muted-foreground">Create and organize subjects for your learning materials.</p>
        </div>
        <Button onClick={() => setCreateDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Add Subject
        </Button>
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
              : "Create your first subject to organize your learning materials"}
          </p>
          {!searchQuery && (
            <Button onClick={() => setCreateDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Subject
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredFolders.map((folder) => {
            const IconComponent = iconMap[folder.icon] || FileText
            return (
              <Card key={folder.id} className="group hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className="h-10 w-10 rounded-lg flex items-center justify-center"
                        style={{ backgroundColor: folder.color + "20" }}
                      >
                        <IconComponent className="h-5 w-5" style={{ color: folder.color }} />
                      </div>
                      <CardTitle className="text-xl">{folder.name}</CardTitle>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => { setSelectedFolder(folder); setEditDialogOpen(true); }}>
                          <Pencil className="h-4 w-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem 
                          onClick={() => { setSelectedFolder(folder); setDeleteDialogOpen(true); }}
                          className="text-destructive focus:text-destructive"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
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
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/study/writing-mode?folder=${folder.id}`}>
                      <BookMarked className="h-4 w-4 mr-1" />
                      Flashcards
                    </Link>
                  </Button>
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/upload/study-materials?folder=${folder.id}`}>
                      <ClipboardList className="h-4 w-4 mr-1" />
                      Materials
                    </Link>
                  </Button>
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/query?folder=${folder.id}`}>
                      <MessageSquare className="h-4 w-4 mr-1" />
                      Discuss
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}

      {/* Dialogs */}
      <FolderDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        mode="create"
        onSubmit={handleCreateSubmit}
        isLoading={dialogLoading}
      />

      <FolderDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        mode="edit"
        folder={selectedFolder}
        onSubmit={handleEditSubmit}
        isLoading={dialogLoading}
      />

      <DeleteFolderDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        folder={selectedFolder}
        onConfirm={handleDeleteConfirm}
        isLoading={dialogLoading}
      />
    </div>
  )
}
