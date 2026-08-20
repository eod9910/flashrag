"use client";

import React, { useState } from "react";
import { cn } from "@/lib/utils";
import { FolderTreeNode } from "@/lib/library-api";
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
  MoreHorizontal,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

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
};

interface FolderTreeItemProps {
  node: FolderTreeNode;
  level?: number;
  selectedFolderId?: string | null;
  onSelect?: (folder: FolderTreeNode) => void;
  onEdit?: (folder: FolderTreeNode) => void;
  onDelete?: (folder: FolderTreeNode) => void;
  onCreateSubfolder?: (parentFolder: FolderTreeNode) => void;
}

export function FolderTreeItem({
  node,
  level = 0,
  selectedFolderId,
  onSelect,
  onEdit,
  onDelete,
  onCreateSubfolder,
}: FolderTreeItemProps) {
  const [isExpanded, setIsExpanded] = useState(level < 2); // Auto-expand first 2 levels
  const hasChildren = node.children && node.children.length > 0;
  const isSelected = selectedFolderId === node.id;

  const IconComponent = iconMap[node.icon] || Folder;

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsExpanded(!isExpanded);
  };

  const handleSelect = () => {
    onSelect?.(node);
  };

  return (
    <div className="select-none">
      <div
        className={cn(
          "group flex items-center gap-1 py-1 px-2 rounded-md cursor-pointer transition-colors",
          "hover:bg-accent hover:text-accent-foreground",
          isSelected && "bg-accent text-accent-foreground"
        )}
        style={{ paddingLeft: `${level * 12 + 8}px` }}
        onClick={handleSelect}
      >
        {/* Expand/Collapse toggle */}
        <button
          onClick={handleToggle}
          className={cn(
            "p-0.5 rounded hover:bg-muted",
            !hasChildren && "invisible"
          )}
        >
          {isExpanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
          )}
        </button>

        {/* Folder icon */}
        <IconComponent
          className="h-4 w-4 flex-shrink-0"
          style={{ color: node.color }}
        />

        {/* Folder name */}
        <span className="flex-1 truncate text-sm">{node.name}</span>

        {/* Document count badge */}
        {node.documentCount > 0 && (
          <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">
            {node.documentCount}
          </span>
        )}

        {/* Context menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={(e) => e.stopPropagation()}
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={() => onCreateSubfolder?.(node)}>
              Create subfolder
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onEdit?.(node)}>
              Edit folder
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => onDelete?.(node)}
              className="text-destructive focus:text-destructive"
            >
              Delete folder
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Children */}
      {hasChildren && isExpanded && (
        <div>
          {node.children.map((child) => (
            <FolderTreeItem
              key={child.id}
              node={child}
              level={level + 1}
              selectedFolderId={selectedFolderId}
              onSelect={onSelect}
              onEdit={onEdit}
              onDelete={onDelete}
              onCreateSubfolder={onCreateSubfolder}
            />
          ))}
        </div>
      )}
    </div>
  );
}
