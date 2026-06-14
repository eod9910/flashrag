"use client"

import { useState, useRef, useEffect, useMemo, useCallback } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Save, Trash, Check, Edit, HelpCircle, BookOpen, Library, FileText, Search, SplitSquareVertical, PenTool, Type, RotateCw, Eraser, Sparkles, BookMarked, RefreshCcw } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import dynamic from "next/dynamic"
import axios from 'axios'
import { Skeleton } from "@/components/ui/skeleton"
import { StudyMaterialsViewer } from "@/components/study-materials-viewer"

// Dynamically import SignatureCanvas to avoid SSR issues
const SignatureCanvas = dynamic(
  () => import("react-signature-canvas"),
  { ssr: false }
)

// --- Frontend Document Interface (Adjusted) ---
// Updated to better match the actual API response from GET /api/documents/library
export interface LibraryDocument {
  id: string; // This should be the UUID like doc-xxxxxxxx
  file_path: string; // Original filename (used as title for now)
  content_summary: string; // Summary from LightRAG status
  status: string; // e.g., "PROCESSING", "PROCESSED", "FAILED"
  metadata?: { // Optional metadata object from Gemini
    suggestedTitle?: string;
    summary?: string;
    keywords?: string[];
    // ... other potential metadata fields
  };
  // Add other fields from DocStatusResponse if needed (e.g., created_at, chunks_count)
}

// --- Existing Interfaces ---
interface DiscussionTopic {
  topic: string
  question: string
  level: "basic" | "intermediate" | "advanced"
}

// We'll use LibraryDocument for selection, but keep the original Document 
// interface for the activeDocument state IF it differs significantly or holds derived data.
// For now, let's assume activeDocument can also use LibraryDocument structure.
// interface Document {
//   id: string
//   title: string
//   type: string
//   pages: number
//   content?: string
// }

// Define props for the component
interface DiscussionWorkspaceProps {
  topic?: DiscussionTopic;
  // Use the updated interface for activeDocument
  activeDocument: LibraryDocument | null; 
  onDocumentSelect: (doc: LibraryDocument | null) => void; 
}

export function DiscussionWorkspace({ topic, activeDocument, onDocumentSelect }: DiscussionWorkspaceProps) {
  const [currentTopic, setCurrentTopic] = useState<DiscussionTopic | undefined>(topic)
  const [notes, setNotes] = useState("")
  const [showingGuide, setShowingGuide] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [splitView, setSplitView] = useState(true)
  const [noteMode, setNoteMode] = useState<"text" | "handwriting">("text")
  const [handwrittenNotes, setHandwrittenNotes] = useState<string[]>([])
  const [penColor, setPenColor] = useState("#000000")
  const sigCanvas = useRef<any>(null)
  const [documentContent, setDocumentContent] = useState<string | null>(null)
  const [isLoadingContent, setIsLoadingContent] = useState<boolean>(false)
  const [contentError, setContentError] = useState<string | null>(null)
  const [contentType, setContentType] = useState<string | null>(null)
  // Add state for fetched library documents
  const [libraryDocs, setLibraryDocs] = useState<LibraryDocument[]>([]);
  const [isLoadingLibrary, setIsLoadingLibrary] = useState<boolean>(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [lastLibraryRefreshAt, setLastLibraryRefreshAt] = useState<number>(0);
  
  // Study materials state
  const [hasStudyMaterials, setHasStudyMaterials] = useState<boolean>(false);
  const [isGeneratingMaterials, setIsGeneratingMaterials] = useState<boolean>(false);
  const [showStudyMaterials, setShowStudyMaterials] = useState<boolean>(false);

  // Study material settings (moved from Document Module -> used here)
  const [studySubject, setStudySubject] = useState<string>("General");
  const [studyFlashcardTypes, setStudyFlashcardTypes] = useState<string[]>(["question-answer", "term-definition"]);
  const [studyDifficultyLevel, setStudyDifficultyLevel] = useState<"beginner" | "intermediate" | "advanced" | "mixed">("mixed");
  const [studyCardsToGenerate, setStudyCardsToGenerate] = useState<number>(30);
  const [studyNotesDetail, setStudyNotesDetail] = useState<"brief" | "standard" | "comprehensive">("standard");

  // TOC items for proper chapter numbering in study materials viewer
  const [tocItems, setTocItems] = useState<Array<{
    heading: string;
    type: "chapter" | "study_section" | "reference_section" | "front_matter" | "junk";
  }>>([]);
  const [tocChapters, setTocChapters] = useState<string[]>([]);

  const toggleFlashcardType = (t: string) => {
    setStudyFlashcardTypes((prev) => {
      const set = new Set(prev);
      if (set.has(t)) set.delete(t);
      else set.add(t);
      const next = Array.from(set);
      // Ensure at least one type is selected
      return next.length ? next : prev;
    });
  };
  
  // Fetch TOC items for proper chapter numbering
  const fetchTocItems = useCallback(async (docId: string) => {
    try {
      const res = await axios.get(`/api/documents/${docId}/toc`, { timeout: 30_000 });
      const toc = res.data?.data?.toc;
      const items = toc?.items;
      const chapters = toc?.groups?.chapters;
      setTocItems(Array.isArray(items) ? items : []);
      setTocChapters(Array.isArray(chapters) ? chapters : []);
    } catch {
      setTocItems([]);
      setTocChapters([]);
    }
  }, []);

  // Check if study materials exist when document changes
  useEffect(() => {
    if (activeDocument?.id) {
      checkStudyMaterialsExist(activeDocument.id);
      fetchTocItems(activeDocument.id);
    } else {
      setHasStudyMaterials(false);
      setShowStudyMaterials(false);
      setTocItems([]);
      setTocChapters([]);
    }
  }, [activeDocument, fetchTocItems]);

  // Update current topic when prop changes
  useEffect(() => {
    if (topic !== currentTopic) {
        setCurrentTopic(topic);
        // Reset workspace when topic changes
        setNotes("");
        setShowingGuide(false);
        setHandwrittenNotes([]);
        if (sigCanvas.current) sigCanvas.current.clear();
        // Ensure document selection is cleared via parent if topic changes
        if (activeDocument) {
            onDocumentSelect(null); 
        }
    }
  }, [topic, currentTopic, activeDocument, onDocumentSelect]);
  
  const handleChangeNotes = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNotes(e.target.value)
  }
  
  const clearWorkspace = () => {
    setNotes("")
    setShowingGuide(false)
    onDocumentSelect(null); // Use prop handler to clear active document
    setHandwrittenNotes([])
    if (sigCanvas.current) {
      sigCanvas.current.clear()
    }
  }
  
  const showGuide = () => {
    // In a real app, this would fetch guidance from the API
    // For demo purposes, we'll just provide sample guidance
    
    if (currentTopic?.topic.includes("Cell Biology")) {
      setNotes("When discussing multicellular evolution, consider:\n\n1. Advantages of specialization\n2. Resource sharing among cells\n3. Enhanced survival through redundancy\n4. Ability to develop complex systems\n5. Adaptability to different environments\n\nConsider comparing single-celled and multicellular organisms in terms of:\n- Size limitations\n- Reproductive strategies\n- Metabolic efficiency\n- Information processing")
    } else if (currentTopic?.topic.includes("Photosynthesis")) {
      setNotes("When considering alternative energy pathways to photosynthesis:\n\n1. Examine chemosynthesis in deep-sea vent ecosystems\n2. Consider anaerobic metabolic processes\n3. Explore how energy might be captured from other electromagnetic wavelengths\n4. Think about ecosystem energy flow if plants weren't the primary producers\n\nRemember to discuss both advantages and disadvantages of these alternatives.")
    } else if (currentTopic?.topic.includes("Historical")) {
      setNotes("When analyzing historical events and conditions:\n\n1. Consider political, economic, social, technological, legal, and environmental factors\n2. Look for both long-term trends and immediate triggers\n3. Examine the role of individuals vs. structural forces\n4. Consider counterfactual scenarios - what would change if a condition were different?\n\nChoose a specific event like the Industrial Revolution, French Revolution, or World War II for your analysis.")
    } else if (currentTopic?.topic.includes("Ethical")) {
      setNotes("When discussing utilitarian vs. rights-based ethical frameworks:\n\n1. Define your terms clearly - what constitutes 'the good of many'?\n2. Consider concrete examples (medical triage, emergency situations, resource allocation)\n3. Explore philosophical traditions (Kant, Mill, Rawls)\n4. Consider edge cases and potential slippery slopes\n5. Reflect on how different cultures approach this dilemma")
    } else if (currentTopic?.topic.includes("Elements")) {
      setNotes("When exploring why elements form compounds:\n\n1. Consider electron stability and the octet rule\n2. Explore different types of chemical bonds (ionic, covalent, metallic)\n3. Discuss how electronegativity influences bond formation\n4. Consider energy states and how bond formation relates to energy release\n5. Think about how the periodic table organization reveals patterns in bonding behavior")
    } else {
      setNotes("Topic guidance would appear here. For effective Socratic discussion responses:\n\n1. Begin by clearly stating your position\n2. Support your ideas with specific examples or evidence\n3. Consider multiple perspectives on the issue\n4. Identify potential counterarguments\n5. Explain your reasoning process\n6. Connect to broader principles or concepts\n7. Conclude by reflecting on implications or remaining questions")
    }
    
    setShowingGuide(true)
  }
  
  // --- Fetch Library Documents --- 
  const fetchLibrary = useCallback(async () => {
    setIsLoadingLibrary(true);
    setLibraryError(null);
    try {
      console.log("[Workspace] Fetching library from /api/documents/library");
      const response = await axios.get('/api/documents/library');
      console.log("[Workspace] Library response received:", response.data);

      // --- Parse the response structure ---
      const fetchedStatuses = response.data?.statuses;
      let allDocs: LibraryDocument[] = [];
      if (fetchedStatuses && typeof fetchedStatuses === 'object') {
        // Flatten documents from all status categories into one list
        Object.values(fetchedStatuses).forEach((statusList: any) => {
          if (Array.isArray(statusList)) {
            allDocs = allDocs.concat(statusList as LibraryDocument[]);
          }
        });
        console.log(`[Workspace] Parsed ${allDocs.length} documents from statuses.`);
        setLibraryDocs(allDocs);
        setLastLibraryRefreshAt(Date.now());
      } else {
        console.warn("[Workspace] Library response missing or has unexpected structure:", response.data);
        setLibraryDocs([]);
        setLibraryError("Received invalid library data format.");
      }
    } catch (error: any) {
      console.error('[Workspace] Error fetching document library:', error);
      setLibraryError(error.message || 'Failed to load library.');
      setLibraryDocs([]);
    } finally {
      setIsLoadingLibrary(false);
    }
  }, []);

  useEffect(() => {
    fetchLibrary();

    // Poll so newly-uploaded docs + status changes show up without reload
    const interval = setInterval(() => {
      fetchLibrary();
    }, 5000);

    return () => clearInterval(interval);
  }, [fetchLibrary]);

  // Fetch Document Content
  useEffect(() => {
    if (activeDocument?.id && activeDocument.status === "PROCESSED") {
      const fetchContent = async () => {
        setIsLoadingContent(true);
        setDocumentContent(null);
        setContentError(null);
        setContentType(null);
        console.log(`[Workspace] Fetching content for docId: ${activeDocument.id}`);
        try {
          const response = await axios.get(`/api/documents/${activeDocument.id}/content`, {
            responseType: 'text', // Fetch as text initially
          });
          
          const fetchedContentType = response.headers['content-type'];
          setContentType(fetchedContentType || 'unknown'); // Store content type
          console.log(`[Workspace] Received content type: ${fetchedContentType}`);

          // Handle different content types
          if (fetchedContentType?.startsWith('text/')) {
            setDocumentContent(response.data);
          } else if (fetchedContentType?.startsWith('application/pdf')) {
            setDocumentContent("[PDF content - inline viewing not yet implemented]");
          } else if (fetchedContentType?.startsWith('application/vnd.openxmlformats-officedocument.wordprocessingml.document')) {
            setDocumentContent("[DOCX content - inline viewing not yet implemented]");
          } else {
            // Attempt to display other types as text, or show a generic message
             console.warn(`[Workspace] Received potentially unsupported content type: ${fetchedContentType}. Attempting to display as text.`);
             setDocumentContent(response.data || "[Unsupported content type]"); 
             // Alternative: setDocumentContent("[Unsupported content type]");
          }

        } catch (error: any) {
          console.error('[Workspace] Error fetching document content:', error);
          let errMsg = 'Failed to load document content.';
          if (error.response?.status === 404) {
            errMsg = 'Document content not found.';
          } else if (error.message) {
            errMsg = error.message;
          }
          setContentError(errMsg);
          setDocumentContent(null); // Ensure content is null on error
        } finally {
          setIsLoadingContent(false);
        }
      };

      fetchContent();
    } else {
      // Clear content if no document is active
      setDocumentContent(null);
      setIsLoadingContent(false);
      setContentError(null);
      setContentType(null);
    }
  }, [activeDocument?.id, activeDocument?.status]); // depend on id + readiness

  // Update openDocument handler to use the correct type
  const openDocument = (doc: LibraryDocument) => {
    onDocumentSelect(doc);
  }

  // Check if study materials exist for a document
  const checkStudyMaterialsExist = async (docId: string) => {
    try {
      const response = await axios.get(`/api/documents/${docId}/study-materials/exists`);
      setHasStudyMaterials(response.data.exists);
    } catch (error) {
      console.error('[Workspace] Error checking study materials:', error);
      setHasStudyMaterials(false);
    }
  };

  // Generate study materials
  const generateStudyMaterials = async () => {
    if (!activeDocument) return;

    setIsGeneratingMaterials(true);
    try {
      const settings = {
        subject: studySubject,
        flashcardTypes: studyFlashcardTypes,
        cardsToGenerate: studyCardsToGenerate,
        notesDetail: studyNotesDetail,
        // Extra hint (not required by backend, but useful if we support it later)
        difficultyLevel: studyDifficultyLevel,
      };

      const response = await axios.post(
        `/api/documents/${activeDocument.id}/generate-study-materials`,
        settings
      );

      if (response.data.success) {
        setHasStudyMaterials(true);
        setShowStudyMaterials(true);
        alert('Study materials generated successfully!');
      }
    } catch (error: any) {
      console.error('[Workspace] Error generating study materials:', error);
      const serverMessage = error.response?.data?.message;
      const serverError = error.response?.data?.error;
      alert(`Failed to generate study materials: ${serverError || serverMessage || error.message}`);
    } finally {
      setIsGeneratingMaterials(false);
    }
  }

  // --- Update Filtered Documents Logic ---
  const filteredDocuments = useMemo(() => {
      return libraryDocs.filter(doc => {
        const title = doc.metadata?.suggestedTitle || doc.file_path; // Use Gemini title or filename
        const matchesSearch = searchQuery === "" || 
                              title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                              doc.id.toLowerCase().includes(searchQuery.toLowerCase()); // Allow searching by ID
        
        // TODO: Re-implement topic-based filtering if needed, using actual document data
        // For now, just filter by search query
        return matchesSearch;
    });
  }, [libraryDocs, searchQuery]); // Recompute when library or query changes
  
  const toggleSplitView = () => {
    setSplitView(!splitView)
  }

  const toggleNoteMode = () => {
    setNoteMode(noteMode === "text" ? "handwriting" : "text")
  }
  
  const clearHandwritingCanvas = () => {
    if (sigCanvas.current) {
      sigCanvas.current.clear()
    }
  }
  
  const saveHandwrittenNote = () => {
    if (sigCanvas.current && !sigCanvas.current.isEmpty()) {
      const dataUrl = sigCanvas.current.toDataURL('image/png')
      setHandwrittenNotes(prev => [...prev, dataUrl])
      clearHandwritingCanvas()
    }
  }
  
  const clearHandwrittenNotes = () => {
    setHandwrittenNotes([])
    clearHandwritingCanvas()
  }
  
  const handleColorChange = (color: string) => {
    setPenColor(color)
    if (sigCanvas.current) {
      sigCanvas.current.penColor = color
    }
  }
  
  // Render notes based on current mode
  const renderNotes = () => {
    if (noteMode === "text") {
      return (
        <div className="flex flex-col h-full">
          <div className="p-2 bg-muted/20 border-b flex justify-between items-center">
            <div className="flex items-center">
              <FileText className="h-4 w-4 mr-2" />
              <span className="font-medium text-sm">Text Notes</span>
            </div>
            <Button variant="ghost" size="sm" onClick={toggleNoteMode}>
              <PenTool className="h-4 w-4 mr-2" />
              Switch to Handwriting
            </Button>
          </div>
          <div className="flex-grow p-3">
            <Textarea
              placeholder="Take notes on this document..."
              className="w-full h-full resize-none"
              value={notes}
              onChange={handleChangeNotes}
            />
          </div>
          <div className="border-t p-3">
            <div className="flex justify-end">
              <Button variant="outline" className="mr-2" onClick={() => setNotes("")}>
                <Trash className="h-4 w-4 mr-2" />
                Clear
              </Button>
              <Button>
                <Save className="h-4 w-4 mr-2" />
                Save
              </Button>
            </div>
          </div>
        </div>
      )
    } else {
      return (
        <div className="flex flex-col h-full">
          <div className="p-2 bg-muted/20 border-b flex justify-between items-center">
            <div className="flex items-center">
              <PenTool className="h-4 w-4 mr-2" />
              <span className="font-medium text-sm">Handwritten Notes</span>
            </div>
            <Button variant="ghost" size="sm" onClick={toggleNoteMode}>
              <Type className="h-4 w-4 mr-2" />
              Switch to Text
            </Button>
          </div>
          <div className="flex-grow overflow-auto p-3">
            <div className="mb-2 flex items-center gap-2">
              <span className="text-sm">Pen color:</span>
              <div className="flex gap-1">
                {["#000000", "#3B82F6", "#EF4444", "#10B981"].map(color => (
                  <button
                    key={color}
                    className={`w-6 h-6 rounded-full border ${penColor === color ? 'ring-2 ring-offset-2 ring-blue-500' : ''}`}
                    style={{ backgroundColor: color }}
                    onClick={() => handleColorChange(color)}
                  />
                ))}
              </div>
            </div>
            <div className="border rounded-md mb-3">
              {typeof window !== 'undefined' && (
                <SignatureCanvas
                  ref={sigCanvas}
                  penColor={penColor}
                  canvasProps={{
                    className: "w-full h-[250px]",
                    style: { touchAction: 'none' }
                  }}
                  backgroundColor="white"
                />
              )}
            </div>
            <div className="flex gap-2 mb-4">
              <Button variant="outline" size="sm" onClick={clearHandwritingCanvas}>
                <Eraser className="h-4 w-4 mr-2" />
                Clear
              </Button>
              <Button variant="outline" size="sm" onClick={() => {
                if (sigCanvas.current) {
                  sigCanvas.current.rotate();
                }
              }}>
                <RotateCw className="h-4 w-4 mr-2" />
                Rotate
              </Button>
              <Button size="sm" onClick={saveHandwrittenNote} className="ml-auto">
                <Save className="h-4 w-4 mr-2" />
                Save Note
              </Button>
            </div>
            
            {handwrittenNotes.length > 0 && (
              <div className="mt-4">
                <div className="text-sm font-medium mb-2">Saved Notes ({handwrittenNotes.length})</div>
                <div className="space-y-3">
                  {handwrittenNotes.map((note, index) => (
                    <div key={index} className="border rounded-md p-2">
                      <img 
                        src={note} 
                        alt={`Handwritten note ${index + 1}`}
                        className="w-full"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="border-t p-3">
            <div className="flex justify-end">
              <Button variant="outline" className="mr-2" onClick={clearHandwrittenNotes}>
                <Trash className="h-4 w-4 mr-2" />
                Clear All
              </Button>
              <Button>
                <Save className="h-4 w-4 mr-2" />
                Save All
              </Button>
            </div>
          </div>
        </div>
      )
    }
  }
  
  const renderDocumentContent = useMemo(() => {
    if (isLoadingContent) {
      return (
          <div className="p-4 space-y-3">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-full" />
          </div>
      );
    }
    if (contentError) {
      return <p className="p-4 text-destructive">Error: {contentError}</p>;
    }
    if (activeDocument && activeDocument.status !== "PROCESSED") {
      return (
        <div className="p-4 text-muted-foreground">
          <p>
            <span className="font-medium">{activeDocument.metadata?.suggestedTitle || activeDocument.file_path}</span>{" "}
            is still processing/indexing (<span className="font-medium">{activeDocument.status}</span>).
          </p>
          <p className="mt-2 text-sm">
            Once it becomes <span className="font-medium">PROCESSED</span>, you’ll be able to view content here and ask the AI about it.
          </p>
        </div>
      );
    }
    if (documentContent) {
      // Render markdown content with proper styling
      if (contentType?.includes('markdown') || contentType?.startsWith('text/')) {
         return (
            <div className="flex-1 min-h-0 overflow-auto">
              <div className="prose prose-sm dark:prose-invert max-w-none p-6">
                <div 
                  className="markdown-content"
                  dangerouslySetInnerHTML={{ 
                    __html: documentContent
                      .replace(/\n\n/g, '</p><p>')
                      .replace(/\n/g, '<br/>')
                      .replace(/^(.+)$/, '<p>$1</p>')
                      .replace(/^# (.+)$/gm, '<h1 class="text-2xl font-bold mt-6 mb-4">$1</h1>')
                      .replace(/^## (.+)$/gm, '<h2 class="text-xl font-bold mt-5 mb-3">$1</h2>')
                      .replace(/^### (.+)$/gm, '<h3 class="text-lg font-semibold mt-4 mb-2">$1</h3>')
                      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
                      .replace(/\*(.+?)\*/g, '<em>$1</em>')
                  }}
                />
              </div>
            </div>
          );
      } else {
          // Display placeholder for non-text content
          return (
            <div className="p-4 text-muted-foreground">
              <p>{documentContent}</p> 
              <p className="mt-2 text-xs">(Content type: {contentType || 'unknown'})</p>
            </div>
          );
      }
    }
    return <p className="p-4 text-muted-foreground">Select a document from the library to view its content.</p>;
  }, [isLoadingContent, contentError, documentContent, contentType, activeDocument]);

  return (
    <Card className="flex flex-col border rounded-md overflow-hidden h-full min-h-0">
      <div className="bg-muted/50 p-2 text-sm border-b flex justify-between items-center">
        <span className="font-medium">Discussion Workspace</span>
        <div className="flex gap-2">
          <Button 
            variant="ghost" 
            size="sm" 
            className="h-7 px-2 text-xs"
            onClick={clearWorkspace}
          >
            <Trash className="h-3.5 w-3.5 mr-1" />
            Clear
          </Button>
          {currentTopic && (
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-7 px-2 text-xs"
              onClick={showGuide}
            >
              <HelpCircle className="h-3.5 w-3.5 mr-1" />
              Guide
            </Button>
          )}
        </div>
      </div>
      
      <div className="flex flex-col flex-grow min-h-0">
        {currentTopic && (
          <div className="p-3 bg-muted/20 border-b">
            <div className="flex justify-between items-center mb-1">
              <div className="font-medium">{currentTopic.topic}</div>
              <div className="text-xs text-muted-foreground px-2 py-0.5 bg-muted/50 rounded-full">
                {currentTopic.level.charAt(0).toUpperCase() + currentTopic.level.slice(1)}
              </div>
            </div>
            <div>{currentTopic.question}</div>
          </div>
        )}
        
        {!activeDocument ? (
          <Tabs defaultValue="library" className="flex-grow flex flex-col min-h-0">
            <div className="border-b px-3 pt-2">
              <TabsList>
                <TabsTrigger value="library">
                  <Library className="h-4 w-4 mr-2" />
                  Library
                </TabsTrigger>
                <TabsTrigger value="notes">
                  <FileText className="h-4 w-4 mr-2" />
                  Notes
                </TabsTrigger>
              </TabsList>
            </div>
            
            <TabsContent value="library" className="flex-grow overflow-hidden p-0 m-0">
              <div className="p-3 h-full flex flex-col">
                <div className="flex items-center gap-2 mb-3">
                  <Input
                    placeholder="Search library by title or ID..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={fetchLibrary}
                    disabled={isLoadingLibrary}
                    title="Refresh library"
                  >
                    <RefreshCcw className={isLoadingLibrary ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
                  </Button>
                </div>
                <ScrollArea className="flex-grow">
                  {isLoadingLibrary && (
                        <div className="p-4 space-y-3">
                            <Skeleton className="h-10 w-full" />
                            <Skeleton className="h-10 w-full" />
                            <Skeleton className="h-10 w-full" />
                        </div>
                    )}
                  {libraryError && <p className="p-4 text-destructive">Error: {libraryError}</p>}
                  {!isLoadingLibrary && !libraryError && (
                    <ul className="space-y-2">
                      {filteredDocuments.length > 0 ? filteredDocuments.map((doc) => (
                        <li key={doc.id}> {/* Use the actual doc.id */} 
                          <Button
                            variant={activeDocument?.id === doc.id ? "secondary" : "ghost"}
                            className={`w-full justify-start h-auto py-2 px-3 text-left ${doc.status !== "PROCESSED" ? "opacity-70" : ""}`}
                            onClick={() => openDocument(doc)}
                          >
                            <div className="flex flex-col">
                              {/* Use fetched data */} 
                              <span className="font-medium text-sm truncate">{doc.metadata?.suggestedTitle || doc.file_path}</span>
                              <span className="text-xs text-muted-foreground">ID: {doc.id}</span>
                              <span className="text-xs text-muted-foreground">
                                Status: {doc.status}
                                {doc.status !== "PROCESSED" && " (not ready yet)"}
                              </span>
                              {/* Optionally display content summary or other details */}
                              {/* <span className="text-xs text-muted-foreground truncate">{doc.content_summary}</span> */} 
                            </div>
                          </Button>
                        </li>
                      )) : (
                        <p className="p-4 text-center text-muted-foreground">No documents found.</p>
                      )}
                    </ul>
                  )}
                </ScrollArea>
                <div className="mt-2 text-xs text-muted-foreground">
                  Last refresh: {lastLibraryRefreshAt ? new Date(lastLibraryRefreshAt).toLocaleTimeString() : "—"}
                </div>
              </div>
            </TabsContent>
            
            <TabsContent value="notes" className="flex-grow flex flex-col p-0 m-0">
              <div className="p-2 bg-muted/20 border-b flex justify-between items-center">
                <div className="flex items-center">
                  {noteMode === "text" ? (
                    <FileText className="h-4 w-4 mr-2" />
                  ) : (
                    <PenTool className="h-4 w-4 mr-2" />
                  )}
                  <span className="font-medium text-sm">
                    {noteMode === "text" ? "Text Notes" : "Handwritten Notes"}
                  </span>
                </div>
                <Button variant="ghost" size="sm" onClick={toggleNoteMode}>
                  {noteMode === "text" ? (
                    <>
                      <PenTool className="h-4 w-4 mr-2" />
                      Switch to Handwriting
                    </>
                  ) : (
                    <>
                      <Type className="h-4 w-4 mr-2" />
                      Switch to Text
                    </>
                  )}
                </Button>
              </div>
              {noteMode === "text" ? (
                <div className="p-3 flex-grow overflow-auto">
                  <Textarea
                    placeholder="Make notes or outline your ideas here..."
                    className="w-full h-full min-h-[300px] resize-none"
                    value={notes}
                    onChange={handleChangeNotes}
                  />
                  <div className="border-t mt-3 pt-3">
                    <div className="flex justify-end">
                      <Button variant="outline" className="mr-2" onClick={() => setNotes("")}>
                        <Trash className="h-4 w-4 mr-2" />
                        Clear
                      </Button>
                      <Button>
                        <Save className="h-4 w-4 mr-2" />
                        Save
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex-grow overflow-auto p-3">
                  <div className="mb-2 flex items-center gap-2">
                    <span className="text-sm">Pen color:</span>
                    <div className="flex gap-1">
                      {["#000000", "#3B82F6", "#EF4444", "#10B981"].map(color => (
                        <button
                          key={color}
                          className={`w-6 h-6 rounded-full border ${penColor === color ? 'ring-2 ring-offset-2 ring-blue-500' : ''}`}
                          style={{ backgroundColor: color }}
                          onClick={() => handleColorChange(color)}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="border rounded-md mb-3">
                    {typeof window !== 'undefined' && (
                      <SignatureCanvas
                        ref={sigCanvas}
                        penColor={penColor}
                        canvasProps={{
                          className: "w-full h-[250px]",
                          style: { touchAction: 'none' }
                        }}
                        backgroundColor="white"
                      />
                    )}
                  </div>
                  <div className="flex gap-2 mb-4">
                    <Button variant="outline" size="sm" onClick={clearHandwritingCanvas}>
                      <Eraser className="h-4 w-4 mr-2" />
                      Clear
                    </Button>
                    <Button size="sm" onClick={saveHandwrittenNote} className="ml-auto">
                      <Save className="h-4 w-4 mr-2" />
                      Save Note
                    </Button>
                  </div>
                  
                  {handwrittenNotes.length > 0 && (
                    <div className="mt-4">
                      <div className="text-sm font-medium mb-2">Saved Notes ({handwrittenNotes.length})</div>
                      <div className="space-y-3">
                        {handwrittenNotes.map((note, index) => (
                          <div key={index} className="border rounded-md p-2">
                            <img 
                              src={note} 
                              alt={`Handwritten note ${index + 1}`}
                              className="w-full"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  <div className="border-t mt-3 pt-3">
                    <div className="flex justify-end">
                      <Button variant="outline" className="mr-2" onClick={clearHandwrittenNotes}>
                        <Trash className="h-4 w-4 mr-2" />
                        Clear All
                      </Button>
                      <Button>
                        <Save className="h-4 w-4 mr-2" />
                        Save All
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </TabsContent>
          </Tabs>
        ) : (
          <div className="flex flex-col flex-grow min-h-0">
            <div className="p-3 bg-muted/20 border-b flex justify-between items-center">
              <div>
                <div className="font-medium">{activeDocument.file_path}</div>
                <div className="text-xs text-muted-foreground">{activeDocument.status}</div>
              </div>
              <div className="flex gap-2">
                {hasStudyMaterials ? (
                  <Button 
                    variant="default" 
                    size="sm" 
                    onClick={() => setShowStudyMaterials(!showStudyMaterials)}
                  >
                    <BookMarked className="h-4 w-4 mr-2" />
                    {showStudyMaterials ? "Hide" : "View"} Study Materials
                  </Button>
                ) : (
                  <Button 
                    variant="default" 
                    size="sm" 
                    onClick={generateStudyMaterials}
                    disabled={isGeneratingMaterials}
                  >
                    <Sparkles className="h-4 w-4 mr-2" />
                    {isGeneratingMaterials ? "Generating..." : "Generate Study Materials"}
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={toggleSplitView}>
                  <SplitSquareVertical className="h-4 w-4 mr-2" />
                  {splitView ? "Full Document" : "Split View"}
                </Button>
                <Button variant="outline" size="sm" onClick={() => onDocumentSelect(null)}>
                  Back to Library
                </Button>
              </div>
            </div>

            {!hasStudyMaterials && !showStudyMaterials && (
              <div className="border-b bg-background px-3 py-2">
                <Accordion type="single" collapsible defaultValue="study-settings">
                  <AccordionItem value="study-settings">
                    <AccordionTrigger>Study Material Settings</AccordionTrigger>
                    <AccordionContent>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Subject</Label>
                          <Select value={studySubject} onValueChange={setStudySubject}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a subject" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="General">General</SelectItem>
                              <SelectItem value="Mathematics">Mathematics</SelectItem>
                              <SelectItem value="Science">Science</SelectItem>
                              <SelectItem value="History">History</SelectItem>
                              <SelectItem value="Language">Language</SelectItem>
                              <SelectItem value="Computer Science">Computer Science</SelectItem>
                              <SelectItem value="Other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label>Difficulty Level</Label>
                          <Select
                            value={studyDifficultyLevel}
                            onValueChange={(v) =>
                              setStudyDifficultyLevel(v as "beginner" | "intermediate" | "advanced" | "mixed")
                            }
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Mixed" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="mixed">Mixed</SelectItem>
                              <SelectItem value="beginner">Beginner</SelectItem>
                              <SelectItem value="intermediate">Intermediate</SelectItem>
                              <SelectItem value="advanced">Advanced</SelectItem>
                            </SelectContent>
                          </Select>
                          <div className="text-xs text-muted-foreground">
                            Note: this currently influences the prompt only (study material generation).
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label>Notes Detail</Label>
                          <Select
                            value={studyNotesDetail}
                            onValueChange={(v) => setStudyNotesDetail(v as "brief" | "standard" | "comprehensive")}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Standard" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="brief">Brief</SelectItem>
                              <SelectItem value="standard">Standard</SelectItem>
                              <SelectItem value="comprehensive">Comprehensive</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label>Cards to Generate</Label>
                          <Select
                            value={String(studyCardsToGenerate)}
                            onValueChange={(v) => {
                              const n = Number(v);
                              setStudyCardsToGenerate(Number.isFinite(n) && n > 0 ? n : 30);
                            }}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="30" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="10">10</SelectItem>
                              <SelectItem value="25">25</SelectItem>
                              <SelectItem value="30">30</SelectItem>
                              <SelectItem value="50">50</SelectItem>
                              <SelectItem value="100">100</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2 md:col-span-2">
                          <Label>Flashcard Types</Label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {[
                              { id: "question-answer", label: "Question & Answer" },
                              { id: "term-definition", label: "Term & Definition" },
                              { id: "concept-example", label: "Concept & Example" },
                              { id: "problem-solution", label: "Problem & Solution" },
                            ].map((t) => (
                              <div key={t.id} className="flex items-center gap-2">
                                <Checkbox
                                  id={`flashcardType-${t.id}`}
                                  checked={studyFlashcardTypes.includes(t.id)}
                                  onCheckedChange={() => toggleFlashcardType(t.id)}
                                />
                                <Label htmlFor={`flashcardType-${t.id}`}>{t.label}</Label>
                              </div>
                            ))}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Pick one or more types. At least one is required.
                          </div>
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </div>
            )}
            
            {showStudyMaterials ? (
              <div className="flex-grow p-4 overflow-auto">
                <StudyMaterialsViewer 
                  documentId={activeDocument.id}
                  allChapters={tocChapters}
                  tocItems={tocItems}
                  onClose={() => setShowStudyMaterials(false)}
                />
              </div>
            ) : splitView ? (
              <div className="flex flex-grow overflow-hidden min-h-0">
                <div className="w-1/2 border-r flex flex-col overflow-hidden min-h-0">
                  {renderDocumentContent}
                </div>
                <div className="w-1/2 flex flex-col overflow-hidden min-h-0">
                  {renderNotes()}
                </div>
              </div>
            ) : (
              <Tabs defaultValue="document" className="flex-grow flex flex-col overflow-hidden min-h-0">
                <div className="border-b px-3 pt-2">
                  <TabsList>
                    <TabsTrigger value="document">
                      <BookOpen className="h-4 w-4 mr-2" />
                      Document
                    </TabsTrigger>
                    <TabsTrigger value="notes">
                      {noteMode === "text" ? (
                        <FileText className="h-4 w-4 mr-2" />
                      ) : (
                        <PenTool className="h-4 w-4 mr-2" />
                      )}
                      Notes
                    </TabsTrigger>
                  </TabsList>
                </div>
                
                <TabsContent value="document" className="flex-grow p-0 m-0 flex flex-col min-h-0">
                  {renderDocumentContent}
                </TabsContent>
                
                <TabsContent value="notes" className="flex-grow flex flex-col p-0 m-0">
                  {renderNotes()}
                </TabsContent>
              </Tabs>
            )}
          </div>
        )}
      </div>
    </Card>
  )
} 