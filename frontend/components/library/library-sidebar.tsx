"use client";

import React, { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { libraryApi, FolderTreeNode, Folder } from "@/lib/library-api";
import { FolderTreeItem } from "./folder-tree-item";
import { FolderDialog, DeleteFolderDialog } from "./folder-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  FolderPlus,
  Search,
  RefreshCw,
  Library,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface LibrarySidebarProps {
  className?: string;
  onFolderSelect?: (folder: FolderTreeNode | null) => void;
  selectedFolderId?: string | null;
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
}

export function LibrarySidebar({
  className,
  onFolderSelect,
  selectedFolderId = null,
  collapsed = false,
  onCollapsedChange,
}: LibrarySidebarProps) {
  const [tree, setTree] = useState<FolderTreeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Dialog states
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState<FolderTreeNode | null>(null);
  const [parentFolder, setParentFolder] = useState<FolderTreeNode | null>(null);
  const [dialogLoading, setDialogLoading] = useState(false);

  // Fetch folder tree
  const fetchTree = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await libraryApi.getFolderTree();
      if (response.success) {
        setTree(response.data);
      }
    } catch (err) {
      setError("Failed to load folders");
      console.error("Error fetching folder tree:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTree();
  }, [fetchTree]);

  // Filter tree by search query
  const filterTree = useCallback(
    (nodes: FolderTreeNode[], query: string): FolderTreeNode[] => {
      if (!query.trim()) return nodes;
      const q = query.toLowerCase();

      return nodes
        .map((node) => {
          const matchesName = node.name.toLowerCase().includes(q);
          const matchesDesc = node.description?.toLowerCase().includes(q);
          const filteredChildren = filterTree(node.children, query);

          if (matchesName || matchesDesc || filteredChildren.length > 0) {
            return {
              ...node,
              children: filteredChildren,
            };
          }
          return null;
        })
        .filter((node): node is FolderTreeNode => node !== null);
    },
    []
  );

  const filteredTree = searchQuery ? filterTree(tree, searchQuery) : tree;

  // Handlers
  const handleSelect = (folder: FolderTreeNode) => {
    onFolderSelect?.(folder);
  };

  const handleCreateRoot = () => {
    setParentFolder(null);
    setSelectedFolder(null);
    setCreateDialogOpen(true);
  };

  const handleCreateSubfolder = (parent: FolderTreeNode) => {
    setParentFolder(parent);
    setSelectedFolder(null);
    setCreateDialogOpen(true);
  };

  const handleEdit = (folder: FolderTreeNode) => {
    setSelectedFolder(folder);
    setEditDialogOpen(true);
  };

  const handleDelete = (folder: FolderTreeNode) => {
    setSelectedFolder(folder);
    setDeleteDialogOpen(true);
  };

  const handleCreateSubmit = async (data: {
    name: string;
    icon: string;
    color: string;
    description: string;
  }) => {
    try {
      setDialogLoading(true);
      await libraryApi.createFolder({
        ...data,
        parentId: parentFolder?.id || null,
      });
      setCreateDialogOpen(false);
      fetchTree();
    } catch (err) {
      console.error("Error creating folder:", err);
    } finally {
      setDialogLoading(false);
    }
  };

  const handleEditSubmit = async (data: {
    name: string;
    icon: string;
    color: string;
    description: string;
  }) => {
    if (!selectedFolder) return;
    try {
      setDialogLoading(true);
      await libraryApi.updateFolder(selectedFolder.id, data);
      setEditDialogOpen(false);
      fetchTree();
    } catch (err) {
      console.error("Error updating folder:", err);
    } finally {
      setDialogLoading(false);
    }
  };

  const handleDeleteConfirm = async (recursive: boolean) => {
    if (!selectedFolder) return;
    try {
      setDialogLoading(true);
      await libraryApi.deleteFolder(selectedFolder.id, recursive);
      setDeleteDialogOpen(false);
      // Clear selection if deleted folder was selected
      if (selectedFolderId === selectedFolder.id) {
        onFolderSelect?.(null);
      }
      fetchTree();
    } catch (err) {
      console.error("Error deleting folder:", err);
    } finally {
      setDialogLoading(false);
    }
  };

  // Collapsed view
  if (collapsed) {
    return (
      <TooltipProvider>
        <div
          className={cn(
            "flex flex-col items-center py-2 border-r bg-muted/30",
            className
          )}
          style={{ width: "48px" }}
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onCollapsedChange?.(false)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Expand library</TooltipContent>
          </Tooltip>

          <Separator className="my-2 w-8" />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" onClick={handleCreateRoot}>
                <FolderPlus className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">New folder</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" onClick={fetchTree}>
                <RefreshCw className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Refresh</TooltipContent>
          </Tooltip>
        </div>
      </TooltipProvider>
    );
  }

  return (
    <>
      <div
        className={cn(
          "flex flex-col border-r bg-muted/30 h-full",
          className
        )}
        style={{ width: "280px" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-3 border-b">
          <div className="flex items-center gap-2">
            <Library className="h-5 w-5 text-primary" />
            <span className="font-semibold">Library</span>
          </div>
          <div className="flex items-center gap-1">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={handleCreateRoot}
                  >
                    <FolderPlus className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>New folder</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={fetchTree}
                    disabled={loading}
                  >
                    <RefreshCw
                      className={cn("h-4 w-4", loading && "animate-spin")}
                    />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Refresh</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => onCollapsedChange?.(true)}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Collapse</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>

        {/* Search */}
        <div className="p-2 border-b">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search folders..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
        </div>

        {/* Tree */}
        <ScrollArea className="flex-1">
          <div className="p-2">
            {error ? (
              <div className="text-sm text-destructive text-center py-4">
                {error}
              </div>
            ) : loading ? (
              <div className="space-y-2 p-2">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-8 bg-muted animate-pulse rounded-md"
                  />
                ))}
              </div>
            ) : filteredTree.length === 0 ? (
              <div className="text-sm text-muted-foreground text-center py-8">
                {searchQuery ? (
                  "No folders match your search"
                ) : (
                  <div className="space-y-2">
                    <p>No folders yet</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCreateRoot}
                    >
                      <FolderPlus className="h-4 w-4 mr-2" />
                      Create folder
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              filteredTree.map((node) => (
                <FolderTreeItem
                  key={node.id}
                  node={node}
                  selectedFolderId={selectedFolderId}
                  onSelect={handleSelect}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                  onCreateSubfolder={handleCreateSubfolder}
                />
              ))
            )}
          </div>
        </ScrollArea>

        {/* Footer with stats */}
        <div className="p-2 border-t text-xs text-muted-foreground">
          {tree.length} folder{tree.length !== 1 ? "s" : ""}
        </div>
      </div>

      {/* Dialogs */}
      <FolderDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        mode="create"
        parentFolder={parentFolder}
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
    </>
  );
}
