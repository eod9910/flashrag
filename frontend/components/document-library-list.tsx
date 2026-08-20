"use client"

import React, { useState, useEffect, useCallback } from 'react';
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle, CheckCircle2, Loader2, FileWarning, Trash2, Sparkles, FolderPlus, Check, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useLibrary } from "@/lib/library-context";
import { libraryApi } from "@/lib/library-api";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";

// Define the structure of a single document status coming from the backend
interface DocumentStatus {
    id: string;
    file_path: string;
    status: 'QUEUED' | 'PROCESSING' | 'PROCESSED' | 'FAILED';
    created_at: string;
    updated_at: string;
    content_summary: string;
    content_length: number;
    chunks_count?: number;
    error?: string;
    metadata?: Record<string, any>;
}

// LightRAG specific status
interface LightRAGStatus {
    chunks_processed?: number;
    chunks_total?: number;
    is_indexing?: boolean;
}

// Define the structure of the API response
interface LibraryResponse {
    statuses: {
        QUEUED?: DocumentStatus[];
        PROCESSING?: DocumentStatus[];
        PROCESSED?: DocumentStatus[];
        FAILED?: DocumentStatus[];
    };
}

// Helper function to format date strings
const formatDate = (dateString: string) => {
    try {
        return new Date(dateString).toLocaleString();
    } catch (e) {
        return dateString; // Return original if parsing fails
    }
};

// Helper to get badge variant based on status
const getStatusVariant = (status: DocumentStatus['status']): "default" | "secondary" | "destructive" | "outline" | null | undefined => {
    switch (status) {
        case 'PROCESSED':
            return "default";
        case 'FAILED':
            return "destructive";
        case 'PROCESSING':
            return "outline";
        case 'QUEUED':
            return "secondary";
        default:
            return "default";
    }
};

// Helper to format status text for display
const formatStatusText = (status: DocumentStatus['status']): string => {
    switch (status) {
        case 'PROCESSED':
            return "Completed";
        case 'FAILED':
            return "Failed";
        case 'PROCESSING':
            return "Processing";
        case 'QUEUED':
            return "Queued";
        default:
            return status;
    }
};

interface DocumentLibraryListProps {
    folderId?: string;  // Optional: filter documents by folder (virtual file system)
}

export function DocumentLibraryList({ folderId }: DocumentLibraryListProps = {}) {
    // State and hooks
    const [libraryData, setLibraryData] = useState<LibraryResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [lightragStatuses, setLightragStatuses] = useState<Record<string, LightRAGStatus>>({});
    const { toast } = useToast(); // Initialize toast hook
    
    // Library context for folders
    const { folders, refreshFolders } = useLibrary();
    
    // Track which folders each document belongs to
    const [documentFolders, setDocumentFolders] = useState<Record<string, string[]>>({});
    const [loadingTags, setLoadingTags] = useState<Record<string, boolean>>({});
    
    // Fetch folder memberships for all documents
    const fetchDocumentFolders = useCallback(async (documentIds: string[]) => {
        const folderMap: Record<string, string[]> = {};
        await Promise.all(
            documentIds.map(async (docId) => {
                try {
                    const response = await libraryApi.getDocumentFolders(docId);
                    if (response.success) {
                        folderMap[docId] = response.data.map(f => f.id);
                    }
                } catch (err) {
                    console.error(`Error fetching folders for doc ${docId}:`, err);
                    folderMap[docId] = [];
                }
            })
        );
        setDocumentFolders(folderMap);
    }, []);
    
    // Toggle folder membership for a document
    const toggleFolderMembership = async (documentId: string, folderId: string, isCurrentlyMember: boolean) => {
        setLoadingTags(prev => ({ ...prev, [documentId]: true }));
        try {
            if (isCurrentlyMember) {
                await libraryApi.untagDocument(folderId, documentId);
                setDocumentFolders(prev => ({
                    ...prev,
                    [documentId]: (prev[documentId] || []).filter(id => id !== folderId)
                }));
            } else {
                await libraryApi.tagDocument(folderId, documentId);
                setDocumentFolders(prev => ({
                    ...prev,
                    [documentId]: [...(prev[documentId] || []), folderId]
                }));
            }
            // Refresh folder counts
            await refreshFolders();
        } catch (err) {
            console.error('Error toggling folder membership:', err);
            toast({
                title: "Error",
                description: "Failed to update subject assignment.",
                variant: "destructive",
            });
        } finally {
            setLoadingTags(prev => ({ ...prev, [documentId]: false }));
        }
    };

    // Use useCallback to memoize fetchLibrary, preventing unnecessary re-renders
    const fetchLibrary = useCallback(async () => {
        console.log("fetchLibrary called"); // Debug log
        setIsLoading(true);
        setError(null);
        try {
            const response = await fetch('/api/documents/library');
            if (!response.ok) {
                let errorMsg = `Error fetching library: ${response.statusText}`;
                try {
                    const errData = await response.json();
                    errorMsg = errData.message || errorMsg;
                } catch (e) { /* Ignore if response is not JSON */ }
                throw new Error(errorMsg);
            }
            const data: LibraryResponse = await response.json();
            console.log("Fetched library data:", data); // Debug log
            setLibraryData(data);
        } catch (err: any) {
            console.error("Fetch library error:", err);
            setError(err.message || 'Failed to fetch document library.');
            setLibraryData(null); // Clear data on error
        } finally {
            setIsLoading(false);
        }
    }, []); // Empty dependency array: function definition doesn't change

    // Initial fetch on component mount
    useEffect(() => {
        fetchLibrary();
    }, [fetchLibrary]); // Depend on the memoized fetchLibrary function
    
    // Fetch folder memberships when documents are loaded
    useEffect(() => {
        if (libraryData) {
            const allDocs = Object.values(libraryData.statuses).flat().filter(doc => doc !== null) as DocumentStatus[];
            const docIds = allDocs.map(doc => doc.id);
            if (docIds.length > 0) {
                fetchDocumentFolders(docIds);
            }
        }
    }, [libraryData, fetchDocumentFolders]);

    // Fetch LightRAG status for all documents
    const fetchLightRAGStatus = useCallback(async () => {
        try {
            const response = await fetch('http://localhost:8000/documents');
            if (response.ok) {
                const data = await response.json();
                const statuses: Record<string, LightRAGStatus> = {};
                
                // Combine documents from all status groups (processing, processed, queued, failed)
                const allDocs = [
                    ...(data.statuses?.processing || []),
                    ...(data.statuses?.processed || []),
                    ...(data.statuses?.queued || []),
                    ...(data.statuses?.failed || [])
                ];
                
                allDocs.forEach((doc: any) => {
                    const isProcessing = doc.status === 'processing' || doc.status === 'queued';
                    
                    statuses[doc.id] = {
                        chunks_total: doc.chunks_count || 0,
                        chunks_processed: isProcessing ? 0 : (doc.chunks_count || 0),
                        is_indexing: isProcessing
                    };
                });
                
                setLightragStatuses(statuses);
            }
        } catch (error) {
            console.error('Error fetching LightRAG status:', error);
        }
    }, []);

    // Poll LightRAG status every 5 seconds
    useEffect(() => {
        fetchLightRAGStatus(); // Initial fetch
        
        const interval = setInterval(() => {
            fetchLightRAGStatus();
        }, 5000);
        
        return () => clearInterval(interval);
    }, [fetchLightRAGStatus]);

    // Wrap handleDelete in useCallback as it depends on toast and fetchLibrary
    const handleDelete = useCallback(async (documentId: string, documentName: string) => {
        console.log(`Attempting to delete document: ${documentId} (${documentName})`);
        
        try {
            // Delete from backend (backend will also delete the corresponding LightRAG doc
            // using the correct internal ID by matching file_path).
            console.log('Deleting from backend (includes LightRAG cleanup)...');
            const response = await fetch(`/api/documents/${documentId}`, {
                method: 'DELETE',
            });
            
            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || `Failed to delete from backend (status ${response.status})`);
            }
            console.log('✓ Deleted from backend');

            // On success, show toast and refresh
            toast({
                title: "Document Deleted",
                description: `Successfully deleted ${documentName} from all systems.`,
                variant: "default",
            });

            // Refresh the library and LightRAG status
            await fetchLibrary();
            await fetchLightRAGStatus();
            
        } catch (error: any) {
            console.error("Delete error:", error);
            toast({
                title: "Error Deleting Document",
                description: error.message || "An unknown error occurred.",
                variant: "destructive",
            });
        }
    }, [toast, fetchLibrary, fetchLightRAGStatus]); // Add dependencies

    const allDocuments = libraryData
        ? Object.values(libraryData.statuses).flat().filter(doc => doc !== null) as DocumentStatus[]
        : [];

    const totalDocuments = allDocuments.length;

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-40">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                <span className="ml-2 text-muted-foreground">Loading library...</span>
            </div>
        );
    }

    if (error) {
        return (
            <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
            </Alert>
        );
    }

    if (!libraryData || totalDocuments === 0) {
        return (
             <Alert variant="default">
                <FileWarning className="h-4 w-4" />
                <AlertTitle>Empty Library</AlertTitle>
                <AlertDescription>No documents found in the library. Upload some documents to get started.</AlertDescription>
            </Alert>
        );
    }

    // Sort documents by updated_at descending
    allDocuments.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

    return (
        <div className="container py-8 max-w-screen-xl">
             <h1 className="text-3xl font-bold tracking-tight mb-4">Document Library</h1>
             <p className="text-muted-foreground mb-6">
               Showing all documents processed by the system.
            </p>
            <Table>
                <TableCaption>A list of your uploaded and processed documents.</TableCaption>
                <TableHeader>
                    <TableRow>
                        <TableHead>Filename</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Subject</TableHead>
                        <TableHead>Title / Summary</TableHead>
                        <TableHead>Last Updated</TableHead>
                        <TableHead>Size</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {allDocuments.map((doc) => {
                        const docName = doc.metadata?.original_filename || doc.file_path;
                        const lightragStatus = lightragStatuses[doc.id];
                        const isLightRAGIndexing = lightragStatus?.is_indexing || false;
                        const chunksProcessed = lightragStatus?.chunks_processed || 0;
                        const chunksTotal = lightragStatus?.chunks_total || doc.chunks_count || 0;
                        
                        // Determine actual status including LightRAG
                        let displayStatus = doc.status;
                        let statusText = formatStatusText(doc.status);
                        
                        // If LightRAG says it's indexing, show that status
                        if (isLightRAGIndexing) {
                            displayStatus = 'PROCESSING';
                            statusText = `Indexing (0/${chunksTotal})`;
                        } else if (doc.status === 'PROCESSED' && chunksProcessed < chunksTotal) {
                            displayStatus = 'PROCESSING';
                            statusText = `Indexing (${chunksProcessed}/${chunksTotal})`;
                        }
                        
                        return (
                        <TableRow key={doc.id}>
                            <TableCell className="font-medium break-all">
                                {/* The document's name is the way into it: opening
                                    a document is what this table is for. */}
                                <Link
                                    href={`/upload/documents/${encodeURIComponent(doc.id)}`}
                                    className="hover:underline"
                                >
                                    {docName}
                                </Link>
                            </TableCell>
                            <TableCell>
                                <div className="flex items-center gap-2">
                                    {displayStatus === 'PROCESSING' && <Loader2 className="h-3 w-3 animate-spin" />}
                                    {displayStatus === 'PROCESSED' && <CheckCircle2 className="h-3 w-3 text-green-600" />}
                                    <Badge variant={getStatusVariant(displayStatus)}>{statusText}</Badge>
                                </div>
                            </TableCell>
                            <TableCell>
                                {/* Subject assignment popover */}
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button 
                                            variant="outline" 
                                            size="sm" 
                                            className="h-8 min-w-[120px] justify-start"
                                            disabled={loadingTags[doc.id]}
                                        >
                                            {loadingTags[doc.id] ? (
                                                <Loader2 className="h-3 w-3 animate-spin mr-2" />
                                            ) : (
                                                <FolderPlus className="h-3 w-3 mr-2" />
                                            )}
                                            {(() => {
                                                const docFolderIds = documentFolders[doc.id] || [];
                                                const assignedFolders = folders.filter(f => docFolderIds.includes(f.id));
                                                if (assignedFolders.length === 0) {
                                                    return <span className="text-muted-foreground">Assign...</span>;
                                                } else if (assignedFolders.length === 1) {
                                                    return <span>{assignedFolders[0].name}</span>;
                                                } else {
                                                    return <span>{assignedFolders.length} subjects</span>;
                                                }
                                            })()}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-56 p-0" align="start">
                                        <div className="p-2 border-b">
                                            <p className="text-sm font-medium">Assign to subjects</p>
                                        </div>
                                        <ScrollArea className="h-[200px]">
                                            <div className="p-2 space-y-1">
                                                {folders.length === 0 ? (
                                                    <p className="text-sm text-muted-foreground p-2">
                                                        No subjects yet. Create one in Subjects tab.
                                                    </p>
                                                ) : (
                                                    folders.map((folder) => {
                                                        const isAssigned = (documentFolders[doc.id] || []).includes(folder.id);
                                                        return (
                                                            <div
                                                                key={folder.id}
                                                                className="flex items-center gap-2 p-2 rounded hover:bg-muted cursor-pointer"
                                                                onClick={() => toggleFolderMembership(doc.id, folder.id, isAssigned)}
                                                            >
                                                                <Checkbox 
                                                                    checked={isAssigned}
                                                                    onCheckedChange={() => toggleFolderMembership(doc.id, folder.id, isAssigned)}
                                                                />
                                                                <div 
                                                                    className="w-3 h-3 rounded-sm"
                                                                    style={{ backgroundColor: folder.color }}
                                                                />
                                                                <span className="text-sm flex-1">{folder.name}</span>
                                                                {isAssigned && <Check className="h-3 w-3 text-primary" />}
                                                            </div>
                                                        );
                                                    })
                                                )}
                                            </div>
                                        </ScrollArea>
                                    </PopoverContent>
                                </Popover>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                                {doc.metadata?.suggestedTitle || doc.content_summary}
                                {doc.status === 'FAILED' && doc.error && (
                                    <p className="text-xs text-destructive mt-1">Error: {doc.error}</p>
                                )}
                            </TableCell>
                            <TableCell>{formatDate(doc.updated_at)}</TableCell>
                            <TableCell>{(doc.content_length / 1024).toFixed(2)} KB</TableCell>
                            <TableCell className="text-right">
                                <div className="flex justify-end gap-2">
                                    <Button
                                        asChild
                                        variant="ghost"
                                        size="icon"
                                        title="Generate study materials"
                                    >
                                        <Link href={`/upload/study-materials?docId=${encodeURIComponent(doc.id)}`}>
                                            <Sparkles className="h-4 w-4" />
                                        </Link>
                                    </Button>

                                    <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button variant="ghost" size="icon" title="Delete Document">
                                                <Trash2 className="h-4 w-4 text-destructive" />
                                            </Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                            <AlertDialogHeader>
                                                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                                                <AlertDialogDescription>
                                                    This action cannot be undone. This will permanently delete the document{" "}
                                                    <span className="font-semibold break-all">{docName}</span>{" "}
                                                    and remove its data from the system.
                                                </AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                <AlertDialogAction
                                                    onClick={() => handleDelete(doc.id, docName)}
                                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                                >
                                                    Delete
                                                </AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                    </AlertDialog>
                                </div>
                            </TableCell>
                        </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </div>
    );
} 
