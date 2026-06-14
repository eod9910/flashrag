"use client";

import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Folder as FolderType } from "@/lib/library-api";
import {
  Folder,
  BookOpen,
  GraduationCap,
  Globe,
  Calculator,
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
} from "lucide-react";
import { cn } from "@/lib/utils";

// Icon options with components
const iconOptions = [
  { id: "folder", Icon: Folder },
  { id: "book-open", Icon: BookOpen },
  { id: "graduation-cap", Icon: GraduationCap },
  { id: "globe", Icon: Globe },
  { id: "calculator", Icon: Calculator },
  { id: "music", Icon: Music },
  { id: "palette", Icon: Palette },
  { id: "code", Icon: Code },
  { id: "cpu", Icon: Cpu },
  { id: "heart", Icon: Heart },
  { id: "star", Icon: Star },
  { id: "bookmark", Icon: Bookmark },
  { id: "file-text", Icon: FileText },
  { id: "lightbulb", Icon: Lightbulb },
  { id: "target", Icon: Target },
  { id: "trophy", Icon: Trophy },
  { id: "users", Icon: Users },
  { id: "briefcase", Icon: Briefcase },
];

// Color options
const colorOptions = [
  "#ef4444", // Red
  "#f97316", // Orange
  "#eab308", // Yellow
  "#22c55e", // Green
  "#14b8a6", // Teal
  "#06b6d4", // Cyan
  "#3b82f6", // Blue
  "#6366f1", // Indigo
  "#8b5cf6", // Violet
  "#d946ef", // Fuchsia
  "#ec4899", // Pink
  "#64748b", // Slate
];

interface FolderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  folder?: FolderType | null;
  parentFolder?: FolderType | null;
  onSubmit: (data: { name: string; icon: string; color: string; description: string }) => void;
  isLoading?: boolean;
}

export function FolderDialog({
  open,
  onOpenChange,
  mode,
  folder,
  parentFolder,
  onSubmit,
  isLoading = false,
}: FolderDialogProps) {
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("folder");
  const [color, setColor] = useState("#6366f1");
  const [description, setDescription] = useState("");

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      if (mode === "edit" && folder) {
        setName(folder.name);
        setIcon(folder.icon);
        setColor(folder.color);
        setDescription(folder.description || "");
      } else {
        setName("");
        setIcon("folder");
        setColor(parentFolder?.color || "#6366f1");
        setDescription("");
      }
    }
  }, [open, mode, folder, parentFolder]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit({ name: name.trim(), icon, color, description: description.trim() });
  };

  const title = mode === "create" 
    ? parentFolder 
      ? `Create subfolder in "${parentFolder.name}"` 
      : "Create new folder"
    : "Edit folder";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              {mode === "create" 
                ? "Create a folder to organize your documents."
                : "Update the folder details."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {/* Name */}
            <div className="grid gap-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Biology, History, Math..."
                autoFocus
              />
            </div>

            {/* Icon selection */}
            <div className="grid gap-2">
              <Label>Icon</Label>
              <div className="flex flex-wrap gap-1">
                {iconOptions.map(({ id, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setIcon(id)}
                    className={cn(
                      "p-2 rounded-md border transition-colors",
                      icon === id
                        ? "border-primary bg-primary/10"
                        : "border-transparent hover:bg-muted"
                    )}
                  >
                    <Icon className="h-4 w-4" style={{ color }} />
                  </button>
                ))}
              </div>
            </div>

            {/* Color selection */}
            <div className="grid gap-2">
              <Label>Color</Label>
              <div className="flex flex-wrap gap-1">
                {colorOptions.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={cn(
                      "w-7 h-7 rounded-md border-2 transition-all",
                      color === c
                        ? "border-foreground scale-110"
                        : "border-transparent hover:scale-105"
                    )}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            {/* Description */}
            <div className="grid gap-2">
              <Label htmlFor="description">Description (optional)</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief description of this folder..."
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!name.trim() || isLoading}>
              {isLoading ? "Saving..." : mode === "create" ? "Create" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Delete confirmation dialog
interface DeleteFolderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  folder: FolderType | null;
  onConfirm: (recursive: boolean) => void;
  isLoading?: boolean;
}

export function DeleteFolderDialog({
  open,
  onOpenChange,
  folder,
  onConfirm,
  isLoading = false,
}: DeleteFolderDialogProps) {
  const hasChildren = folder && (folder as any).childFolderCount > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Delete folder</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete "{folder?.name}"?
            {folder?.documentCount && folder.documentCount > 0 && (
              <span className="block mt-2 text-amber-600">
                This folder contains {folder.documentCount} document(s). They will be untagged but not deleted.
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            Cancel
          </Button>
          {hasChildren && (
            <Button
              type="button"
              variant="outline"
              onClick={() => onConfirm(false)}
              disabled={isLoading}
            >
              Delete (keep subfolders)
            </Button>
          )}
          <Button
            type="button"
            variant="destructive"
            onClick={() => onConfirm(true)}
            disabled={isLoading}
          >
            {isLoading ? "Deleting..." : hasChildren ? "Delete all" : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
