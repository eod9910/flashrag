"use client"

import { useState, useEffect, useRef } from "react"
import { UploadCloud, Loader2, Clock } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { AlertCircle } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Progress } from "@/components/ui/progress"

export default function UploadDocumentPage() {
  const [files, setFiles] = useState<File[]>([])
  const [dragActive, setDragActive] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadStatus, setUploadStatus] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [processingDocId, setProcessingDocId] = useState<string | null>(null)
  const [processingStatus, setProcessingStatus] = useState<'uploading' | 'processing' | 'completed' | null>(null)
  const [processingProgress, setProcessingProgress] = useState(0)
  const [elapsedTime, setElapsedTime] = useState(0)
  const processingStartTime = useRef<number | null>(null)
  const [fileName, setFileName] = useState<string>('')
  const hasRestoredState = useRef(false)

  // Restore processing state from localStorage on mount
  useEffect(() => {
    hasRestoredState.current = true
    console.log('[Upload] Checking for saved state...')
    const savedState = localStorage.getItem('uploadProcessingState')
    console.log('[Upload] Saved state:', savedState)
    
    if (savedState) {
      try {
        const state = JSON.parse(savedState)
        console.log('[Upload] Parsed state:', state)
        
        // Only restore if still processing (not completed)
        if (state.processingStatus === 'processing' && state.processingDocId) {
          console.log('[Upload] Restoring processing state for doc:', state.processingDocId)
          console.log('[Upload] Restoring start time:', state.startTime, 'Current time:', Date.now())
          setProcessingDocId(state.processingDocId)
          setProcessingStatus(state.processingStatus)
          setUploadStatus(state.uploadStatus)
          setFileName(state.fileName)
          processingStartTime.current = state.startTime
          console.log('[Upload] Start time set to:', processingStartTime.current)
        } else if (state.processingStatus === 'completed') {
          console.log('[Upload] Showing completed state')
          // Show completed message briefly
          setProcessingStatus('completed')
          setUploadStatus(state.uploadStatus)
          // Clear after showing
          setTimeout(() => {
            console.log('[Upload] Clearing completed state')
            localStorage.removeItem('uploadProcessingState')
            setProcessingStatus(null)
            setUploadStatus(null)
          }, 5000)
        }
      } catch (e) {
        console.error('Error restoring upload state:', e)
      }
    } else {
      console.log('[Upload] No saved state found')
    }
  }, [])
  
  // Handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const newFiles = Array.from(e.dataTransfer.files)
      setFiles(prev => [...prev, ...newFiles])
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files)
      setFiles(prev => [...prev, ...newFiles])
    }
  }

  const handleClearFiles = () => {
    setFiles([])
    setUploadStatus(null)
    setUploadError(null)
    setProcessingDocId(null)
    setProcessingStatus(null)
    setProcessingProgress(0)
    setElapsedTime(0)
    setFileName('')
    processingStartTime.current = null
    localStorage.removeItem('uploadProcessingState')
  }

  // Save processing state to localStorage whenever it changes
  useEffect(() => {
    // Don't clear on initial mount - wait for state to be restored first
    if (!hasRestoredState.current) {
      return
    }

    if (processingDocId && processingStatus === 'processing') {
      // Check if we already have a saved start time - DON'T overwrite it!
      let startTimeToSave = processingStartTime.current
      
      if (!startTimeToSave) {
        const savedState = localStorage.getItem('uploadProcessingState')
        if (savedState) {
          try {
            const state = JSON.parse(savedState)
            if (state.startTime) {
              startTimeToSave = state.startTime
              console.log('[Upload] Preserving existing start time from localStorage:', startTimeToSave)
            }
          } catch (e) {
            // Invalid JSON, create new start time
          }
        }
        
        // Only create new start time if none exists anywhere
        if (!startTimeToSave) {
          startTimeToSave = Date.now()
          console.log('[Upload] Creating NEW start time for save:', startTimeToSave)
        }
      }
      
      const state = {
        processingDocId,
        processingStatus,
        uploadStatus,
        fileName,
        startTime: startTimeToSave
      }
      console.log('[Upload] Saving processing state:', state)
      localStorage.setItem('uploadProcessingState', JSON.stringify(state))
    } else if (processingStatus === 'completed') {
      // Save completed state briefly
      const state = {
        processingStatus: 'completed',
        uploadStatus,
        fileName
      }
      console.log('[Upload] Saving completed state:', state)
      localStorage.setItem('uploadProcessingState', JSON.stringify(state))
    } else if (!processingDocId && !processingStatus) {
      // Only clear if localStorage doesn't have active processing
      // This prevents clearing during React Strict Mode remounts
      const savedState = localStorage.getItem('uploadProcessingState')
      if (savedState) {
        try {
          const state = JSON.parse(savedState)
          if (state.processingStatus === 'processing') {
            console.log('[Upload] NOT clearing - active processing in localStorage')
            return
          }
        } catch (e) {
          // Invalid JSON, safe to clear
        }
      }
      console.log('[Upload] Clearing state (no active processing)')
      localStorage.removeItem('uploadProcessingState')
    }
  }, [processingDocId, processingStatus, uploadStatus, fileName])

  // Update elapsed time during processing (progress now comes from backend)
  useEffect(() => {
    if (processingStatus === 'processing') {
      // Check localStorage first to see if we have a saved start time
      if (!processingStartTime.current) {
        const savedState = localStorage.getItem('uploadProcessingState')
        if (savedState) {
          try {
            const state = JSON.parse(savedState)
            if (state.startTime) {
              processingStartTime.current = state.startTime
              console.log('[Upload] Using SAVED start time from localStorage:', processingStartTime.current)
            }
          } catch (e) {
            // Invalid JSON, create new start time
          }
        }
        
        // If still no start time, create a new one
        if (!processingStartTime.current) {
          processingStartTime.current = Date.now()
          console.log('[Upload] Set NEW start time:', processingStartTime.current)
        }
      } else {
        console.log('[Upload] Using EXISTING start time:', processingStartTime.current)
      }

      const updateProgress = () => {
        if (!processingStartTime.current) return
        
        const elapsed = Math.floor((Date.now() - processingStartTime.current) / 1000)
        console.log('[Upload] Elapsed time:', elapsed, 'Start time:', processingStartTime.current)
        setElapsedTime(elapsed)
      }

      // Update immediately
      updateProgress()

      // Then update every second
      const timer = setInterval(updateProgress, 1000)

      return () => clearInterval(timer)
    } else if (processingStatus === 'completed') {
      // leave progress at whatever backend reported last; set to 100 as a fallback
      setProcessingProgress((p) => (p > 0 ? p : 100))
    } else {
      setProcessingProgress(0)
      setElapsedTime(0)
      processingStartTime.current = null
    }
  }, [processingStatus])

  // Poll for document status
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    if (!processingDocId || processingStatus === 'completed') {
      // Clear polling if no document or already completed
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current)
        pollIntervalRef.current = null
      }
      return
    }

    // Start polling
    const checkStatus = async () => {
      try {
        const response = await fetch(`/api/documents/${processingDocId}/status`)
        if (response.ok) {
          const data = await response.json()
          const status = data.status?.toLowerCase()
          const progress = typeof data.progress === 'number' ? data.progress : null
          const stage = data.stage

          if (progress !== null) {
            setProcessingProgress(progress)
          }
          
          if (status === 'processed') {
            setProcessingStatus('completed')
            setUploadStatus(`Ready for Q&A: "${fileName || data.filename || 'document'}" (LightRAG indexed).`)
            // Don't clear files yet - wait for user to see the success message
            if (pollIntervalRef.current) {
              clearInterval(pollIntervalRef.current)
              pollIntervalRef.current = null
            }
            // Clear files after 3 seconds
            setTimeout(() => {
              setFiles([])
            }, 3000)
          } else if (status === 'processing') {
            setProcessingStatus('processing')
            if (stage === 'lightrag_indexing') {
              setUploadStatus(`Docling finished. Indexing in LightRAG: "${fileName || data.filename || 'document'}"...`)
            } else {
              setUploadStatus(`Processing "${fileName || data.filename || 'document'}"...`)
            }
          } else if (status === 'cancelling' || status === 'cancel_requested') {
            setProcessingStatus('processing')
            setUploadStatus(`Cancellation requested. Stopping "${fileName || data.filename || 'document'}" as soon as possible...`)
          } else if (status === 'cancelled') {
            setProcessingStatus('completed')
            setUploadStatus(`Cancelled "${fileName || data.filename || 'document'}".`)
          } else if (status === 'failed') {
            setProcessingStatus('completed')
            setUploadStatus(`Failed processing "${fileName || data.filename || 'document'}".`)
          }
        }
      } catch (error) {
        console.error('Error checking status:', error)
      }
    }

    // Check immediately
    checkStatus()
    
    // Then check every 3 seconds
    pollIntervalRef.current = setInterval(checkStatus, 3000)

    // Cleanup on unmount
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current)
      }
    }
  }, [processingDocId, processingStatus, fileName])

  const handleCancelProcessing = async () => {
    if (!processingDocId) return
    try {
      const response = await fetch(`/api/documents/${processingDocId}/cancel`, { method: 'POST' })
      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        throw new Error(err.message || `Cancel failed (${response.status})`)
      }
      setUploadStatus(`Cancellation requested. Stopping "${fileName || 'document'}" as soon as possible...`)
    } catch (e: any) {
      setUploadError(e.message || 'Cancel failed.')
    }
  }

  const onSubmit = async () => {
    setUploadStatus(null)
    setUploadError(null)
    setProcessingDocId(null)
    setProcessingStatus(null)

    if (files.length === 0) {
      setUploadError("Please select a file to upload.")
      return
    }

    setIsUploading(true)
    setProcessingStatus('uploading')
    console.log("Files:", files)

    const fileToUpload = files[0]
    const formData = new FormData()

    formData.append('document', fileToUpload)

    try {
      const response = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
      })

      // Handle both JSON and non-JSON error responses
      const contentType = response.headers.get('content-type') || ''
      let result
      
      if (contentType.includes('application/json')) {
        result = await response.json()
      } else {
        // Non-JSON response (e.g., plain text error)
        const text = await response.text()
        result = { error: text || `Server error (${response.status})` }
      }

      if (!response.ok) {
        throw new Error(result.error || `HTTP error! status: ${response.status}`)
      }

      console.log('Upload successful:', result)
      
      // Start polling for status
      setProcessingDocId(result.docId)
      setProcessingStatus('processing')
      setFileName(fileToUpload.name)
      setUploadStatus(`Successfully uploaded "${fileToUpload.name}". Processing...`)
      setIsUploading(false)

    } catch (error: any) {
      console.error('Upload failed:', error)
      setUploadError(error.message || 'An unknown error occurred during upload.')
      setIsUploading(false)
      setProcessingStatus(null)
    }
  }

  return (
    <div className="container p-8">
      <div className="flex flex-col-reverse lg:flex-row gap-8">
        {/* Left side - upload area */}
        <div className="flex-1">
          <Card>
            <CardHeader>
              <CardTitle>Upload Documents</CardTitle>
              <CardDescription>Upload PDF, DOC, TXT, or Excel files to generate flashcards</CardDescription>
            </CardHeader>
            <CardContent>
              {/* Processing Status Indicator */}
              {processingStatus === 'processing' && (
                <Alert className="mb-4 border-blue-500 bg-blue-50 dark:bg-blue-950">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                  <AlertTitle className="text-blue-700 dark:text-blue-300 flex items-center justify-between">
                    <span>Processing Document</span>
                    <span className="text-sm font-normal flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {Math.floor(elapsedTime / 60)}:{(elapsedTime % 60).toString().padStart(2, '0')}
                    </span>
                  </AlertTitle>
                  <AlertDescription className="text-blue-600 dark:text-blue-400 space-y-2">
                    <p>{uploadStatus || "Your document is being processed. This usually takes 1-2 minutes..."}</p>
                    <div className="space-y-1">
                      <Progress value={processingProgress} className="h-2" />
                      <p className="text-xs text-blue-500">{Math.round(processingProgress)}% complete</p>
                    </div>
                    <div className="pt-2">
                      <Button variant="destructive" size="sm" onClick={handleCancelProcessing}>
                        Cancel processing
                      </Button>
                    </div>
                  </AlertDescription>
                </Alert>
              )}
              
              {processingStatus === 'completed' && uploadStatus && (
                <Alert variant={'default'} className="mb-4 border-green-500 bg-green-50 dark:bg-green-950">
                  <AlertCircle className="h-4 w-4 text-green-500" />
                  <AlertTitle className="text-green-700 dark:text-green-300">Success</AlertTitle>
                  <AlertDescription className="text-green-600 dark:text-green-400">{uploadStatus}</AlertDescription>
                </Alert>
              )}
              
              {uploadError && (
                <Alert variant="destructive" className="mb-4">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>Error</AlertTitle>
                  <AlertDescription>{uploadError}</AlertDescription>
                </Alert>
              )}
              <div
                className={`border-2 border-dashed rounded-lg p-6 flex flex-col items-center justify-center min-h-[300px] ${
                  dragActive ? "border-primary bg-primary/5" : "border-border"
                }`}
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
              >
                {files.length === 0 && !fileName ? (
                  <>
                    <UploadCloud className="h-12 w-12 text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium mb-2">Drag and drop files here</h3>
                    <p className="text-muted-foreground text-sm mb-4">or click to browse your files</p>
                    <Button variant="outline" onClick={() => document.getElementById('file-upload')?.click()}>
                      Select Files
                    </Button>
                    <input
                      id="file-upload"
                      type="file"
                      multiple
                      className="hidden"
                      onChange={handleFileChange}
                    />
                  </>
                ) : (
                  <div className="w-full">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="text-lg font-medium">Selected Files</h3>
                      <Button variant="ghost" size="sm" onClick={handleClearFiles}>
                        Clear All
                      </Button>
                    </div>
                    <div className="space-y-2">
                      {files.map((file, index) => (
                        <div key={index} className="flex items-center justify-between bg-muted p-2 rounded">
                          <span className="text-sm">{file.name}</span>
                          <span className="text-xs text-muted-foreground">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
          
          <div className="mt-4 text-right">
            <Button 
              onClick={onSubmit}
              disabled={files.length === 0 || isUploading || processingStatus === 'processing'}
              className="w-full md:w-auto"
            >
              {isUploading || processingStatus === 'uploading' ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Uploading...
                </>
              ) : processingStatus === 'processing' ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                'Upload and Process'
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
} 