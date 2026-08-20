"use client"

import { useMemo, useRef, useState } from "react"
import Link from "next/link"
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core"
import { FolderTreeNode } from "@/lib/library-api"
import { useLibrary } from "@/lib/library-context"
import { canDrop, findFolder, flattenTree, resourceCount } from "@/lib/folder-tree"
import { FolderIcon } from "@/components/library/folder-icon"
import { FolderDialog, DeleteFolderDialog } from "@/components/library/folder-dialog"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Plus,
  Search,
  Folder,
  FileText,
  MoreHorizontal,
  Pencil,
  Trash2,
  BookMarked,
  MessageSquare,
  ClipboardList,
  ChevronDown,
  ChevronRight,
  GripVertical,
  CornerDownRight,
  Home,
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/** Drop target that pulls a nested subject back out to the top level. */
const TOP_LEVEL_DROP_ID = "__top_level__"

/**
 * Pressing a link or menu inside a card must not begin a drag, otherwise the
 * card's own buttons become unusable once it is draggable.
 */
const swallowDragStart = { onPointerDown: (event: React.PointerEvent) => event.stopPropagation() }

function ResourceLine({ folder }: { folder: FolderTreeNode }) {
  const total = resourceCount(folder)
  const nested = folder.children?.length || 0

  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground">
      <FileText className="h-4 w-4" />
      <span>{total} {total === 1 ? "resource" : "resources"}</span>
      {nested > 0 && (
        <span className="text-xs">
          across {nested} {nested === 1 ? "sub-subject" : "sub-subjects"}
        </span>
      )}
    </div>
  )
}

interface BranchProps {
  folder: FolderTreeNode
  activeFolder: FolderTreeNode | null
  /**
   * Cancels the click a finished drag leaves behind. Without it, dropping a
   * subject onto another one also counts as clicking its name, and the page
   * navigates away the moment the move lands.
   */
  guardNavigation: (event: React.MouseEvent) => void
  onEdit: (folder: FolderTreeNode) => void
  onDelete: (folder: FolderTreeNode) => void
}

interface RowActionProps {
  href: string
  label: string
  icon: React.ReactNode
  /** A subject with nothing in it has nothing to study, so say so rather than
   *  sending someone to an empty deck. */
  unavailableReason?: string
}

function RowAction({ href, label, icon, unavailableReason }: RowActionProps) {
  if (unavailableReason) {
    return (
      <Button
        variant="ghost"
        size="icon"
        className="h-6 w-6"
        disabled
        aria-label={`${label} unavailable: ${unavailableReason}`}
        title={`${label} — ${unavailableReason}`}
      >
        {icon}
      </Button>
    )
  }

  return (
    <Button variant="ghost" size="icon" className="h-6 w-6" asChild>
      <Link href={href} aria-label={label} title={label}>
        {icon}
      </Link>
    </Button>
  )
}

/** A nested subject, shown as a row inside its parent's card. */
function SubjectBranch({ folder, activeFolder, guardNavigation, onEdit, onDelete }: BranchProps) {
  const { attributes, listeners, setNodeRef: setDragRef, isDragging } = useDraggable({ id: folder.id })
  const { setNodeRef: setDropRef, isOver } = useDroppable({ id: folder.id })

  const isTarget = Boolean(activeFolder && isOver && canDrop(activeFolder, folder))
  const setRefs = (node: HTMLElement | null) => {
    setDragRef(node)
    setDropRef(node)
  }

  return (
    <div>
      <div
        ref={setRefs}
        {...listeners}
        {...attributes}
        className={`flex items-center gap-2 rounded-md border border-transparent px-2 py-1.5 text-sm cursor-grab active:cursor-grabbing hover:bg-muted/60 ${
          isDragging ? "opacity-40" : ""
        } ${isTarget ? "border-primary bg-primary/10" : ""}`}
      >
        <CornerDownRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <FolderIcon icon={folder.icon} color={folder.color} size="sm" />
        <Link
          href={`/upload/library/${folder.id}`}
          onClick={guardNavigation}
          className="truncate font-medium hover:underline"
          title={`Open ${folder.name}`}
        >
          {folder.name}
        </Link>
        <span className="ml-auto shrink-0 text-xs text-muted-foreground">
          {resourceCount(folder)}
        </span>

        {/* Each subject carries its own actions: Spanish's flashcards are not
            Russian's, and neither belongs to the subject holding them. */}
        <div className="flex shrink-0 items-center" {...swallowDragStart}>
          <RowAction
            href={`/study/writing-mode?folder=${folder.id}`}
            label={`Flashcards for ${folder.name}`}
            icon={<BookMarked className="h-3.5 w-3.5" />}
            unavailableReason={resourceCount(folder) === 0 ? "no materials in this subject yet" : undefined}
          />
          <RowAction
            href={`/upload/library/${folder.id}`}
            label={`Materials for ${folder.name}`}
            icon={<ClipboardList className="h-3.5 w-3.5" />}
          />
          <RowAction
            href="/query/chat"
            label={`Discuss ${folder.name}`}
            icon={<MessageSquare className="h-3.5 w-3.5" />}
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-6 w-6">
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onEdit(folder)}>
                <Pencil className="h-4 w-4 mr-2" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onDelete(folder)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {(folder.children?.length ?? 0) > 0 && (
        <div className="ml-4 border-l pl-2">
          {folder.children.map(child => (
            <SubjectBranch
              key={child.id}
              folder={child}
              activeFolder={activeFolder}
              guardNavigation={guardNavigation}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  )
}

interface SubjectCardProps extends BranchProps {
  expanded: boolean
  onToggleExpanded: (id: string) => void
}

function SubjectCard({
  folder,
  activeFolder,
  guardNavigation,
  expanded,
  onToggleExpanded,
  onEdit,
  onDelete,
}: SubjectCardProps) {
  const { attributes, listeners, setNodeRef: setDragRef, isDragging } = useDraggable({ id: folder.id })
  const { setNodeRef: setDropRef, isOver } = useDroppable({ id: folder.id })

  const isTarget = Boolean(activeFolder && isOver && canDrop(activeFolder, folder))
  const children = folder.children || []
  const setRefs = (node: HTMLElement | null) => {
    setDragRef(node)
    setDropRef(node)
  }

  return (
    <Card
      ref={setRefs}
      {...listeners}
      {...attributes}
      className={`group transition-shadow hover:shadow-md cursor-grab active:cursor-grabbing ${
        isDragging ? "opacity-40" : ""
      } ${isTarget ? "ring-2 ring-primary shadow-lg" : ""}`}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <GripVertical className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
            <FolderIcon icon={folder.icon} color={folder.color} />
            <CardTitle className="text-xl">
              <Link
                href={`/upload/library/${folder.id}`}
                onClick={guardNavigation}
                className="hover:underline"
                title={`Open ${folder.name}`}
              >
                {folder.name}
              </Link>
            </CardTitle>
          </div>
          <div className="flex shrink-0 items-center" {...swallowDragStart}>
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
                {children.length > 0 && (
                  // Its sub-subjects carry the visible actions, so this is the
                  // only way left into the subject's own page.
                  <>
                    <DropdownMenuItem asChild>
                      <Link href={`/upload/library/${folder.id}`}>
                        <ClipboardList className="h-4 w-4 mr-2" />
                        Open {folder.name}
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem onClick={() => onEdit(folder)}>
                  <Pencil className="h-4 w-4 mr-2" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => onDelete(folder)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <CardDescription className="mt-2">
          {folder.description || "No description"}
        </CardDescription>
      </CardHeader>

      <CardContent className="pb-3 space-y-3">
        <ResourceLine folder={folder} />

        {children.length > 0 && (
          <div className="rounded-md border bg-muted/30 p-1">
            <button
              type="button"
              onClick={() => onToggleExpanded(folder.id)}
              className="flex w-full items-center gap-1 px-1 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              {...swallowDragStart}
            >
              {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              {children.length} {children.length === 1 ? "sub-subject" : "sub-subjects"}
            </button>
            {expanded && (
              <div className="mt-1">
                  {children.map(child => (
                  <SubjectBranch
                    key={child.id}
                    folder={child}
                    activeFolder={activeFolder}
                    guardNavigation={guardNavigation}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>

      {/* Only a subject with no sub-subjects needs these: once its children are
          listed, each carries its own actions and the parent's moved to the
          header, so a full row of buttons here would just repeat them. */}
      {children.length === 0 && (
        <CardFooter className="flex flex-wrap gap-2 pt-0" {...swallowDragStart}>
          {resourceCount(folder) === 0 ? (
            <Button variant="outline" size="sm" disabled title="No materials in this subject yet">
              <BookMarked className="h-4 w-4 mr-1" />
              Flashcards
            </Button>
          ) : (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/study/writing-mode?folder=${folder.id}`}>
                <BookMarked className="h-4 w-4 mr-1" />
                Flashcards
              </Link>
            </Button>
          )}
          <Button variant="outline" size="sm" asChild>
            {/*
              Study materials are generated per document, so a subject opens its
              document list rather than the single-document workbench.
            */}
            <Link href={`/upload/library/${folder.id}`}>
              <ClipboardList className="h-4 w-4 mr-1" />
              Materials
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/query/chat">
              <MessageSquare className="h-4 w-4 mr-1" />
              Discuss
            </Link>
          </Button>
        </CardFooter>
      )}
    </Card>
  )
}

/**
 * Where a nested subject is dropped to become a top-level one again. It floats
 * over the page rather than sitting in the layout: appearing mid-drag, an
 * inline bar would push every card down while one is being held.
 */
function TopLevelDropZone({ subjectName }: { subjectName: string }) {
  const { setNodeRef, isOver } = useDroppable({ id: TOP_LEVEL_DROP_ID })

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      <div
        ref={setNodeRef}
        className={`pointer-events-auto flex items-center gap-2 rounded-full border-2 border-dashed bg-background/95 px-6 py-3 text-sm shadow-lg backdrop-blur transition-colors ${
          isOver ? "border-primary bg-primary/10 text-foreground" : "text-muted-foreground"
        }`}
      >
        <Home className="h-4 w-4" />
        Drop here to move {subjectName} out to the top level
      </div>
    </div>
  )
}

export default function ManageSubjectsPage() {
  const { folders, loading, createFolder, updateFolder, moveFolder, deleteFolder } = useLibrary()
  const { toast } = useToast()
  const [searchQuery, setSearchQuery] = useState("")
  const [activeId, setActiveId] = useState<string | null>(null)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())

  // Dialog states
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedFolder, setSelectedFolder] = useState<FolderTreeNode | null>(null)
  const [dialogLoading, setDialogLoading] = useState(false)

  const sensors = useSensors(
    // A plain click must still work on the cards' links, so a drag only starts
    // once the pointer has actually travelled.
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor)
  )

  const activeFolder = activeId ? findFolder(folders, activeId) : null

  // Releasing a drag over a subject's name also fires that name's click, which
  // would navigate away instead of leaving you looking at the move you made.
  const dragEndedAt = useRef(0)
  const guardNavigation = (event: React.MouseEvent) => {
    if (Date.now() - dragEndedAt.current < 250) event.preventDefault()
  }

  // Searching looks through nested subjects too, otherwise a subject would
  // become unfindable the moment it was filed inside another one.
  const searchResults = useMemo(() => {
    const query = searchQuery.toLowerCase().trim()
    if (!query) return null

    return flattenTree(folders).filter(
      ({ folder }) =>
        folder.name.toLowerCase().includes(query) ||
        folder.description?.toLowerCase().includes(query)
    )
  }, [folders, searchQuery])

  const toggleExpanded = (id: string) => {
    setCollapsed(previous => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleDragStart = (event: DragStartEvent) => setActiveId(String(event.active.id))

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    setActiveId(null)
    dragEndedAt.current = Date.now()
    if (!over) return

    const dragged = findFolder(folders, String(active.id))
    if (!dragged) return

    const movingToTopLevel = over.id === TOP_LEVEL_DROP_ID
    const target = movingToTopLevel ? null : findFolder(folders, String(over.id))

    if (movingToTopLevel) {
      if (!dragged.parentId) return
    } else {
      if (!target || !canDrop(dragged, target)) return
    }

    const result = await moveFolder(dragged.id, target ? target.id : null)

    if (result.ok) {
      // Reveal the move rather than hiding it inside a collapsed parent.
      if (target) setCollapsed(previous => {
        const next = new Set(previous)
        next.delete(target.id)
        return next
      })
      toast({
        title: "Subject moved",
        description: target
          ? `${dragged.name} is now inside ${target.name}.`
          : `${dragged.name} is now a top-level subject.`,
      })
    } else {
      toast({
        title: "Could not move that subject",
        description: result.error,
        variant: "destructive",
      })
    }
  }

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

  const openEdit = (folder: FolderTreeNode) => {
    setSelectedFolder(folder)
    setEditDialogOpen(true)
  }

  const openDelete = (folder: FolderTreeNode) => {
    setSelectedFolder(folder)
    setDeleteDialogOpen(true)
  }

  return (
    <div className="container py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Manage Subjects</h1>
          <p className="text-muted-foreground">
            Create and organize subjects. Drag one subject onto another to file it inside, the way Spanish belongs under Languages.
          </p>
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
      ) : searchResults ? (
        searchResults.length === 0 ? (
          <div className="text-center py-12">
            <Folder className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No subjects found</h3>
            <p className="text-muted-foreground">Try a different search term</p>
          </div>
        ) : (
          // Search flattens the tree, so results show where each subject lives
          // instead of silently dropping the nested ones.
          <div className="space-y-2">
            {searchResults.map(({ folder, ancestors }) => (
              <Link
                key={folder.id}
                href={`/upload/library/${folder.id}`}
                className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/60"
              >
                <FolderIcon icon={folder.icon} color={folder.color} size="sm" />
                <div className="min-w-0">
                  <div className="truncate font-medium">{folder.name}</div>
                  {ancestors.length > 0 && (
                    <div className="truncate text-xs text-muted-foreground">
                      in {ancestors.join(" / ")}
                    </div>
                  )}
                </div>
                <span className="ml-auto text-xs text-muted-foreground">
                  {resourceCount(folder)} resources
                </span>
              </Link>
            ))}
          </div>
        )
      ) : folders.length === 0 ? (
        <div className="text-center py-12">
          <Folder className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">No subjects yet</h3>
          <p className="text-muted-foreground mb-4">
            Create your first subject to organize your learning materials
          </p>
          <Button onClick={() => setCreateDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Create Subject
          </Button>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={pointerWithin}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={() => {
            setActiveId(null)
            dragEndedAt.current = Date.now()
          }}
        >
          {activeFolder?.parentId && <TopLevelDropZone subjectName={activeFolder.name} />}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {folders.map((folder) => (
              <SubjectCard
                key={folder.id}
                folder={folder}
                activeFolder={activeFolder}
                guardNavigation={guardNavigation}
                expanded={!collapsed.has(folder.id)}
                onToggleExpanded={toggleExpanded}
                onEdit={openEdit}
                onDelete={openDelete}
              />
            ))}
          </div>

          <DragOverlay>
            {activeFolder && (
              <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2 shadow-lg">
                <FolderIcon icon={activeFolder.icon} color={activeFolder.color} size="sm" />
                <span className="font-medium">{activeFolder.name}</span>
              </div>
            )}
          </DragOverlay>
        </DndContext>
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
