"use client"

import { useState, useEffect } from "react"
import { UploadCloud, Loader2, CheckCircle2, AlertCircle, Clock, Database } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

interface DocumentStatus {
  docId: string
  filename: string
  status: 'queued' | 'processing' | 'searchable' | 'fully_indexed' | 'failed' | 'cancelling' | 'cancelled'
  progress: number
  message?: string
  metadata?: {
    num_tables?: number
    num_pages?: number
    has_tables?: boolean
  }
}

export default function DocumentUploadWithStatus() {
  const [file, setFile] = useState<File | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [currentDoc, setCurrentDoc] = useState<DocumentStatus | null>(null)
  const [uploadHistory, setUploadHistory] = useState<DocumentStatus[]>([])
  
  // Poll for document status
  useEffect(() => {
    if (!currentDoc || !currentDoc.docId) return
    
    // Don't poll if already complete or failed
    if (currentDoc.status === 'fully_indexed' || currentDoc.status === 'failed' || currentDoc.status === 'cancelled') return
    
    const pollInterval = setInterval(async () => {
      try {
        // Use Next.js rewrite to backend
        const response = await fetch(`/api/documents/${currentDoc.docId}/status`)
        
        if (response.ok) {
          const data = await response.json()
          
          setCurrentDoc(prev => prev ? {
            ...prev,
            // map backend statuses into component status buckets
            status:
              data.status === 'processed'
                ? 'fully_indexed'
                : data.status === 'failed'
                  ? 'failed'
                  : data.status === 'cancelled'
                    ? 'cancelled'
                    : data.status === 'cancelling' || data.status === 'cancel_requested'
                      ? 'cancelling'
                      : 'processing',
            progress: typeof data.progress === 'number' ? data.progress : 0,
            message: data.message
          } : null)
            
          // If complete, add to history and clear current
          if (data.status === 'processed' || data.status === 'failed' || data.status === 'cancelled') {
            setUploadHistory(prev => [...prev, {
              ...currentDoc,
              status: data.status === 'processed' ? 'fully_indexed' : data.status === 'cancelled' ? 'cancelled' : 'failed',
              progress: typeof data.progress === 'number' ? data.progress : 0,
              message: data.message
            }])
              
            // Clear current after 2 seconds
            setTimeout(() => {
              setCurrentDoc(null)
              setFile(null)
            }, 2000)
          }
        }
      } catch (error) {
        console.error('Error polling status:', error)
      }
    }, 2000) // Poll every 2 seconds
    
    return () => clearInterval(pollInterval)
  }, [currentDoc])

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
      setFile(e.dataTransfer.files[0])
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0])
    }
  }

  const handleUpload = async () => {
    if (!file) return
    
    setIsUploading(true)
    
    const formData = new FormData()
    formData.append('document', file)
    
    try {
      const response = await fetch('http://localhost:3001/api/documents/upload', {
        method: 'POST',
        body: formData
      })
      
      if (response.ok) {
        const data = await response.json()
        
        // Set current document with initial status
        setCurrentDoc({
          docId: data.docId,
          filename: file.name,
          status: data.status || 'queued',
          progress: 0,
          message: data.message,
          metadata: data.metadata
        })
      } else {
        const error = await response.json()
        alert(`Upload failed: ${error.message || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('Upload error:', error)
      alert('Upload failed. Please try again.')
    } finally {
      setIsUploading(false)
    }
  }

  const getStatusIcon = (status: DocumentStatus['status']) => {
    switch (status) {
      case 'queued':
        return <Clock className="h-4 w-4" />
      case 'processing':
      case 'cancelling':
        return <Loader2 className="h-4 w-4 animate-spin" />
      case 'searchable':
        return <Database className="h-4 w-4" />
      case 'fully_indexed':
        return <CheckCircle2 className="h-4 w-4" />
      case 'failed':
      case 'cancelled':
        return <AlertCircle className="h-4 w-4" />
    }
  }

  const getStatusBadgeVariant = (status: DocumentStatus['status']) => {
    switch (status) {
      case 'queued':
        return 'secondary'
      case 'processing':
      case 'cancelling':
        return 'default'
      case 'searchable':
        return 'outline'
      case 'fully_indexed':
        return 'default'  // success variant
      case 'failed':
      case 'cancelled':
        return 'destructive'
    }
  }

  const getStatusLabel = (status: DocumentStatus['status']) => {
    switch (status) {
      case 'queued':
        return 'Queued'
      case 'processing':
        return 'Processing'
      case 'cancelling':
        return 'Cancelling'
      case 'searchable':
        return 'Searchable'
      case 'fully_indexed':
        return 'Complete'
      case 'failed':
        return 'Failed'
      case 'cancelled':
        return 'Cancelled'
    }
  }

  const handleCancel = async () => {
    if (!currentDoc?.docId) return
    try {
      const response = await fetch(`/api/documents/${currentDoc.docId}/cancel`, { method: 'POST' })
      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        throw new Error(err.message || `Cancel failed (${response.status})`)
      }
      setCurrentDoc(prev => prev ? { ...prev, status: 'cancelling', message: 'Cancellation requested...' } : null)
    } catch (e: any) {
      alert(e.message || 'Cancel failed.')
    }
  }

  return (
    <div className="space-y-6">
      {/* Upload Card */}
      <Card>
        <CardHeader>
          <CardTitle>Upload Document</CardTitle>
          <CardDescription>
            Upload PDFs, Word docs, Excel, PowerPoint, images, or audio files. 
            Tables and structure are automatically preserved!
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Drag & Drop Zone */}
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              dragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/25'
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            <UploadCloud className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-lg font-medium mb-2">
              Drop your document here or click to browse
            </p>
            <p className="text-sm text-muted-foreground mb-4">
              Supported: PDF, DOCX, XLSX, PPTX, HTML, Images (OCR), Audio
            </p>
            <Input
              type="file"
              onChange={handleFileChange}
              accept=".pdf,.docx,.doc,.xlsx,.xls,.pptx,.ppt,.html,.htm,.jpg,.jpeg,.png,.mp3,.wav,.m4a"
              className="max-w-xs mx-auto"
            />
          </div>

          {/* Selected File */}
          {file && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Selected File</AlertTitle>
              <AlertDescription className="flex items-center justify-between">
                <span>{file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                <Button variant="ghost" size="sm" onClick={() => setFile(null)}>
                  Remove
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {/* Upload Button */}
          <Button 
            onClick={handleUpload} 
            disabled={!file || isUploading || !!currentDoc}
            className="w-full"
          >
            {isUploading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <UploadCloud className="mr-2 h-4 w-4" />
                Upload and Process
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Current Processing Status */}
      {currentDoc && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {getStatusIcon(currentDoc.status)}
              Processing Status
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium">{currentDoc.filename}</span>
                <Badge variant={getStatusBadgeVariant(currentDoc.status)}>
                  {getStatusLabel(currentDoc.status)}
                </Badge>
              </div>
              
              {currentDoc.metadata && (
                <div className="text-sm text-muted-foreground">
                  {currentDoc.metadata.num_pages && `${currentDoc.metadata.num_pages} pages`}
                  {currentDoc.metadata.has_tables && ` • ${currentDoc.metadata.num_tables} tables preserved`}
                </div>
              )}
              
              <Progress value={currentDoc.progress} className="h-2" />
              
              {currentDoc.message && (
                <p className="text-sm text-muted-foreground">{currentDoc.message}</p>
              )}
            </div>

            {(currentDoc.status === 'processing' || currentDoc.status === 'cancelling') && (
              <div className="flex justify-end">
                <Button variant="destructive" size="sm" onClick={handleCancel} disabled={currentDoc.status === 'cancelling'}>
                  {currentDoc.status === 'cancelling' ? 'Cancelling…' : 'Cancel processing'}
                </Button>
              </div>
            )}

            {/* Status Milestones */}
            <div className="grid grid-cols-4 gap-2 text-xs">
              <div className={`text-center ${currentDoc.progress >= 10 ? 'text-primary font-medium' : 'text-muted-foreground'}`}>
                <div className="mb-1">📄</div>
                <div>Uploaded</div>
              </div>
              <div className={`text-center ${currentDoc.progress >= 30 ? 'text-primary font-medium' : 'text-muted-foreground'}`}>
                <div className="mb-1">🔍</div>
                <div>Preprocessed</div>
              </div>
              <div className={`text-center ${currentDoc.progress >= 60 ? 'text-primary font-medium' : 'text-muted-foreground'}`}>
                <div className="mb-1">🧠</div>
                <div>Indexed</div>
              </div>
              <div className={`text-center ${currentDoc.progress >= 100 ? 'text-primary font-medium' : 'text-muted-foreground'}`}>
                <div className="mb-1">✅</div>
                <div>Complete</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Upload History */}
      {uploadHistory.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent Uploads</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {uploadHistory.slice(-5).reverse().map((doc, idx) => (
                <div 
                  key={idx} 
                  className="flex items-center justify-between p-2 rounded border"
                >
                  <div className="flex items-center gap-2">
                    {getStatusIcon(doc.status)}
                    <span className="text-sm">{doc.filename}</span>
                  </div>
                  <Badge variant={getStatusBadgeVariant(doc.status)} className="text-xs">
                    {getStatusLabel(doc.status)}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

