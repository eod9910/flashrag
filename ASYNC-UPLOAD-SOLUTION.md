# Async Document Upload Solution

## Problem
Uploading documents takes 40-120 seconds because:
1. Backend waits for Gemini metadata extraction (5 sec)
2. Backend waits for LightRAG processing (30-90 sec)
   - Chunking
   - Embedding generation (OpenAI API calls)
   - Entity extraction (LLM calls)
   - Relationship extraction (LLM calls)
   - Graph building

**User sits waiting the entire time!**

## Solution: Background Job Processing

### Architecture
```
User Upload → Save File → Return Immediately (1 sec)
                    ↓
            Background Worker
                    ↓
          Process Asynchronously
```

### Implementation Options

#### Option 1: Bull Queue (Recommended - Redis-based)

**Install:**
```bash
npm install bull
npm install redis  # or use existing Redis
```

**Usage:**
```javascript
// backend/server/services/documentQueue.js
const Queue = require('bull');

const documentQueue = new Queue('document-processing', {
  redis: {
    host: 'localhost',
    port: 6379
  }
});

// Add job to queue
exports.queueDocument = async (docId, filePath, metadata) => {
  await documentQueue.add('process', {
    docId,
    filePath,
    metadata
  }, {
    attempts: 3,  // Retry 3 times on failure
    backoff: { type: 'exponential', delay: 2000 }
  });
  
  return { docId, status: 'queued' };
};

// Background worker (runs in separate process)
documentQueue.process('process', async (job) => {
  const { docId, filePath, metadata } = job.data;
  
  // Update status
  await updateDocStatus(docId, 'processing');
  
  // Phase 1: Quick embedding (10-20 sec)
  job.progress(30);
  await generateQuickEmbeddings(docId, filePath);
  await updateDocStatus(docId, 'searchable');
  
  // Phase 2: Deep processing (30-60 sec)
  job.progress(60);
  await sendToLightRAG(docId, filePath, metadata);
  
  job.progress(100);
  await updateDocStatus(docId, 'fully_indexed');
  
  return { success: true, docId };
});
```

**Modified Controller:**
```javascript
// backend/server/controllers/documentController.js
const documentQueue = require('../services/documentQueue');

exports.uploadAndProcessDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded.' });
    }
    
    // Save file and generate docId (fast)
    const docId = uuidv4();
    const savedPath = await saveFile(req.file, docId);
    
    // Queue for background processing (fast)
    await documentQueue.queueDocument(docId, savedPath, {
      originalName: req.file.originalname,
      uploadedAt: new Date()
    });
    
    // Return immediately! ⚡
    res.status(200).json({ 
      success: true, 
      docId,
      status: 'queued',
      message: 'Document uploaded. Processing in background.'
    });
    
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// New endpoint: Check processing status
exports.getDocumentStatus = async (req, res) => {
  const { docId } = req.params;
  const status = await getDocStatus(docId);
  
  res.json({
    docId,
    status,  // 'queued', 'processing', 'searchable', 'fully_indexed', 'failed'
    progress: status.progress || 0
  });
};
```

#### Option 2: Simple In-Memory Queue (No Redis needed)

**For simpler setup without Redis:**
```javascript
// backend/server/services/simpleQueue.js
class SimpleDocumentQueue {
  constructor() {
    this.queue = [];
    this.processing = false;
  }
  
  add(job) {
    this.queue.push(job);
    if (!this.processing) {
      this.processNext();
    }
  }
  
  async processNext() {
    if (this.queue.length === 0) {
      this.processing = false;
      return;
    }
    
    this.processing = true;
    const job = this.queue.shift();
    
    try {
      await this.processJob(job);
    } catch (error) {
      console.error('Job failed:', error);
      // Optionally retry
    }
    
    // Process next job
    this.processNext();
  }
  
  async processJob(job) {
    const { docId, filePath, metadata } = job;
    
    await updateDocStatus(docId, 'processing');
    
    // Phase 1: Quick
    await generateQuickEmbeddings(docId, filePath);
    await updateDocStatus(docId, 'searchable');
    
    // Phase 2: Deep
    await sendToLightRAG(docId, filePath, metadata);
    await updateDocStatus(docId, 'fully_indexed');
  }
}

module.exports = new SimpleDocumentQueue();
```

#### Option 3: Two-Phase Approach (Minimal Changes)

Keep current flow but split into phases:

```javascript
// Phase 1: Just save and embed (fast ~10 sec)
exports.quickUpload = async (fileInfo) => {
  const docId = uuidv4();
  await saveFile(fileInfo, docId);
  
  // Just create basic embeddings (no entity extraction yet)
  await createBasicEmbeddings(docId);
  
  // Queue full processing
  setTimeout(() => deepProcess(docId), 0);
  
  return { docId, status: 'basic_indexed' };
};

// Phase 2: Full processing (background)
async function deepProcess(docId) {
  // This runs after the response is sent
  await extractMetadata(docId);
  await sendToLightRAG(docId);
  await updateStatus(docId, 'fully_indexed');
}
```

### Frontend Changes

**Show processing status:**
```typescript
// frontend/app/upload/new/page.tsx
const [uploadStatus, setUploadStatus] = useState<{
  [docId: string]: 'queued' | 'processing' | 'searchable' | 'fully_indexed'
}>({});

async function handleUpload(file: File) {
  const formData = new FormData();
  formData.append('file', file);
  
  // Upload (fast response)
  const res = await fetch('/api/documents/upload', {
    method: 'POST',
    body: formData
  });
  
  const { docId, status } = await res.json();
  
  // Show immediate feedback
  toast.success('Upload started!');
  setUploadStatus(prev => ({ ...prev, [docId]: status }));
  
  // Poll for status updates
  const interval = setInterval(async () => {
    const statusRes = await fetch(`/api/documents/${docId}/status`);
    const { status } = await statusRes.json();
    
    setUploadStatus(prev => ({ ...prev, [docId]: status }));
    
    if (status === 'fully_indexed') {
      clearInterval(interval);
      toast.success('Document fully processed!');
    }
  }, 2000);  // Check every 2 seconds
}
```

**Status badges:**
```tsx
<Badge variant={
  status === 'queued' ? 'secondary' :
  status === 'processing' ? 'default' :
  status === 'searchable' ? 'outline' :
  'success'
}>
  {status === 'queued' && '⏳ Queued'}
  {status === 'processing' && '⚙️ Processing'}
  {status === 'searchable' && '🔍 Searchable'}
  {status === 'fully_indexed' && '✅ Complete'}
</Badge>
```

## Comparison

| Approach | Pros | Cons | Response Time |
|----------|------|------|---------------|
| **Current (Blocking)** | Simple | User waits forever | 40-120 sec |
| **Bull Queue** | Production-ready, retries, monitoring | Needs Redis | ~1 sec |
| **Simple Queue** | No dependencies | No persistence, single-threaded | ~1 sec |
| **Two-Phase** | Minimal changes | Still blocks for 10 sec | ~10 sec |

## Recommended: Bull Queue

**Why:**
- Production-ready
- Automatic retries
- Progress tracking
- Can scale to multiple workers
- Monitor with Bull Board UI

**Setup:**
```bash
# Install Redis (Windows)
# Download from: https://github.com/microsoftarchive/redis/releases
# Or use Docker:
docker run -d -p 6379:6379 redis

# Install Bull
cd backend/server
npm install bull bull-board
```

## Next Steps

1. Choose approach (Bull Queue recommended)
2. Implement background processing
3. Add status endpoint
4. Update frontend to poll status
5. Add progress bars/badges in UI

## Expected Results

**Before:**
- Upload time: 40-120 seconds
- User frustration: HIGH
- Can't do anything else while waiting

**After:**
- Upload time: ~1 second
- User can continue working
- See progress in real-time
- Document becomes searchable in 10-20 sec
- Full indexing complete in 60-90 sec (background)

**This is how NotebookLM does it!**
