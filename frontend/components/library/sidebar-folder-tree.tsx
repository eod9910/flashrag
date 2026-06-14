"use client"

import React, { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { FolderTreeNode } from "@/lib/library-api"
import { libraryApi } from "@/lib/library-api"
import {
  ChevronRight,
  ChevronDown,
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
  File,
} from "lucide-react"
import { cn } from "@/lib/utils"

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

interface DocumentInfo {
  id: string
  name: string
}

interface SidebarFolderItemProps {
  folder: FolderTreeNode
  level?: number
}

function SidebarFolderItem({ folder, level = 0 }: SidebarFolderItemProps) {
  const pathname = usePathname()
  const [isExpanded, setIsExpanded] = useState(false)
  const [documents, setDocuments] = useState<DocumentInfo[]>([])
  const [loadingDocs, setLoadingDocs] = useState(false)
  
  const hasChildren = folder.children && folder.children.length > 0
  const hasDocuments = folder.documentCount > 0
  const isExpandable = hasChildren || hasDocuments
  const isActive = pathname === `/library/${folder.id}`
  
  const IconComponent = iconMap[folder.icon] || Folder
  
  // Fetch documents when expanded
  const fetchDocuments = useCallback(async () => {
    if (!hasDocuments || documents.length > 0) return
    
    try {
      setLoadingDocs(true)
      const folderDocsResponse = await libraryApi.getFolderDocuments(folder.id)
      if (folderDocsResponse.success) {
        const docIds = folderDocsResponse.data
        
        // Fetch document names from library
        const response = await fetch('/api/documents/library')
        if (response.ok) {
          const libraryData = await response.json()
          const allDocs = [
            ...(libraryData.statuses?.QUEUED || []),
            ...(libraryData.statuses?.PROCESSING || []),
            ...(libraryData.statuses?.PROCESSED || []),
            ...(libraryData.statuses?.FAILED || []),
          ]
          
          const folderDocs = allDocs
            .filter((doc: any) => docIds.includes(doc.id))
            .map((doc: any) => ({
              id: doc.id,
              name: doc.metadata?.original_filename || doc.metadata?.suggestedTitle || doc.file_path || doc.id,
            }))
          
          setDocuments(folderDocs)
        }
      }
    } catch (err) {
      console.error("Error fetching documents for folder:", err)
    } finally {
      setLoadingDocs(false)
    }
  }, [folder.id, hasDocuments, documents.length])
  
  // Fetch documents when first expanded
  useEffect(() => {
    if (isExpanded && hasDocuments && documents.length === 0) {
      fetchDocuments()
    }
  }, [isExpanded, hasDocuments, documents.length, fetchDocuments])
  
  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (isExpandable) {
      setIsExpanded(!isExpanded)
    }
  }
  
  return (
    <div>
      {/* Folder row */}
      <Link
        href={`/library/${folder.id}`}
        className={cn(
          "flex items-center gap-1 py-1.5 px-2 rounded-md text-sm transition-colors",
          "hover:bg-accent hover:text-accent-foreground",
          isActive && "bg-accent text-accent-foreground font-medium"
        )}
        style={{ paddingLeft: `${level * 12 + 8}px` }}
      >
        {/* Expand toggle */}
        <button
          onClick={handleToggle}
          className={cn(
            "p-0.5 rounded hover:bg-muted-foreground/20",
            !isExpandable && "invisible"
          )}
        >
          {isExpanded ? (
            <ChevronDown className="h-3 w-3" />
          ) : (
            <ChevronRight className="h-3 w-3" />
          )}
        </button>
        
        {/* Folder icon */}
        <IconComponent className="h-4 w-4 flex-shrink-0" style={{ color: folder.color }} />
        
        {/* Folder name */}
        <span className="flex-1 truncate">{folder.name}</span>
        
        {/* Document count */}
        {folder.documentCount > 0 && (
          <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">
            {folder.documentCount}
          </span>
        )}
      </Link>
      
      {/* Expanded content */}
      {isExpanded && (
        <div>
          {/* Child folders */}
          {hasChildren && folder.children.map((child) => (
            <SidebarFolderItem key={child.id} folder={child} level={level + 1} />
          ))}
          
          {/* Documents */}
          {loadingDocs ? (
            <div 
              className="py-1 px-2 text-xs text-muted-foreground"
              style={{ paddingLeft: `${(level + 1) * 12 + 24}px` }}
            >
              Loading...
            </div>
          ) : (
            documents.map((doc) => (
              <Link
                key={doc.id}
                href={`/upload/study-materials?docId=${encodeURIComponent(doc.id)}`}
                className={cn(
                  "flex items-center gap-2 py-1 px-2 rounded-md text-sm transition-colors",
                  "hover:bg-accent hover:text-accent-foreground text-muted-foreground"
                )}
                style={{ paddingLeft: `${(level + 1) * 12 + 24}px` }}
              >
                <File className="h-3 w-3 flex-shrink-0" />
                <span className="truncate text-xs">{doc.name}</span>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  )
}

interface SidebarFolderTreeProps {
  folders: FolderTreeNode[]
  loading?: boolean
}

export function SidebarFolderTree({ folders, loading = false }: SidebarFolderTreeProps) {
  if (loading) {
    return (
      <div className="px-3 py-2 space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-6 bg-muted animate-pulse rounded" />
        ))}
      </div>
    )
  }
  
  if (folders.length === 0) {
    return (
      <div className="px-3 py-2 text-sm text-muted-foreground">
        No subjects yet
      </div>
    )
  }
  
  return (
    <div className="space-y-0.5">
      {folders.map((folder) => (
        <SidebarFolderItem key={folder.id} folder={folder} />
      ))}
    </div>
  )
}
