"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useLibrary } from "@/lib/library-context"
import { FolderTreeNode } from "@/lib/library-api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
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
  MoreVertical,
  Trash2,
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

export default function LibraryPage() {
  const router = useRouter()
  const { folders, loading, deleteFolder } = useLibrary()
  const [searchQuery, setSearchQuery] = useState("")
  const [folderToDelete, setFolderToDelete] = useState<FolderTreeNode | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Filter folders by search
  const filteredFolders = searchQuery
    ? folders.filter(f => 
        f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.description?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : folders

  const handleFolderClick = (folder: FolderTreeNode) => {
    router.push(`/library/${folder.id}`)
  }

  const handleDeleteFolder = async () => {
    if (!folderToDelete) return
    
    setIsDeleting(true)
    try {
      await deleteFolder(folderToDelete.id)
      setFolderToDelete(null)
    } catch (err) {
      console.error("Failed to delete folder:", err)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="container py-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Library</h1>
        <p className="text-muted-foreground">Browse and study your educational resources across all subjects.</p>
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
          {!searchQuery && (
            <Button asChild>
              <Link href="/upload/subjects">Create Subjects</Link>
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredFolders.map((folder) => {
            const IconComponent = iconMap[folder.icon] || FileText
            return (
              <Card 
                key={folder.id} 
                className="group hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => handleFolderClick(folder)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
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
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenuItem asChild>
                          <Link href={`/upload/subjects?edit=${folder.id}`}>
                            <Pencil className="h-4 w-4 mr-2" />
                            Edit
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => setFolderToDelete(folder)}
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
                    {folder.children && folder.children.length > 0 && (
                      <>
                        <span className="mx-1">•</span>
                        <FolderOpen className="h-4 w-4" />
                        <span>{folder.children.length} subfolders</span>
                      </>
                    )}
                  </div>
                </CardContent>
                <CardFooter className="flex flex-wrap gap-2 pt-0" onClick={(e) => e.stopPropagation()}>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/study/writing-mode?folder=${folder.id}`}>
                      <BookMarked className="h-4 w-4 mr-1" />
                      Flashcards
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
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

      {/* Delete Folder Confirmation Dialog */}
      <AlertDialog open={!!folderToDelete} onOpenChange={(open) => !open && setFolderToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Subject</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{folderToDelete?.name}"? This will permanently remove the subject 
              and all its subfolders. Documents will be untagged but not deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteFolder}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
