# Docling Integration Guide for FlashRAG

## What is Docling?

Docling is IBM's open-source document preprocessing library designed specifically for RAG pipelines. It extracts structured content from complex documents.

**GitHub:** https://github.com/DS4SD/docling  
**Docs:** https://docling.ai

## Why Add Docling to FlashRAG?

### Current Problems:
1. ❌ `pdf-parse` loses document structure (tables, layouts)
2. ❌ Conjugation tables become unstructured text
3. ❌ No OCR for scanned documents
4. ❌ Poor handling of multi-column layouts
5. ❌ Loses reading order in complex PDFs

### Docling Solutions:
1. ✅ Preserves tables as structured data
2. ✅ Maintains document hierarchy (headings, sections)
3. ✅ Built-in OCR for scanned PDFs
4. ✅ Handles complex layouts correctly
5. ✅ Outputs clean Markdown or JSON
6. ✅ Extracts formulas and code blocks

### For Your Spanish Learning Docs:
```
❌ Current (pdf-parse):
"tener tengo tienes tiene tenemos tenéis tienen"
(Just a blob of text - structure lost!)

✅ With Docling:
| Pronoun | Present | Preterite | Imperfect |
|---------|---------|-----------|-----------|
| yo      | tengo   | tuve      | tenía     |
| tú      | tienes  | tuviste   | tenías    |
...

(Table preserved! LightRAG can build proper relationships!)
```

## Installation

### Option 1: Python Service (Recommended)

Docling is Python-based, so run it as a microservice like LightRAG:

```bash
# Create a new service directory
cd backend
mkdir docling-service
cd docling-service

# Create virtual environment
python -m venv venv
.\venv\Scripts\Activate.ps1  # Windows

# Install Docling
pip install docling
pip install fastapi uvicorn python-multipart
```

### Option 2: Direct Integration with LightRAG

Since LightRAG is already Python, add Docling to LightRAG's environment:

```bash
cd LightRAG
.\venv\Scripts\Activate.ps1
pip install docling
```

## Architecture

### Recommended: Separate Docling Service

```
Frontend (Next.js)
    ↓
Backend (Node.js)
    ↓
┌─────────────────────────────────┐
│  Docling Service (Python)      │  ← New!
│  Port 8001                      │
│  - Parse documents              │
│  - Extract structure            │
│  - OCR if needed                │
│  - Return Markdown/JSON         │
└─────────────────────────────────┘
    ↓ (structured data)
┌─────────────────────────────────┐
│  LightRAG Service (Python)      │
│  Port 8000                      │
│  - Build embeddings             │
│  - Extract entities             │
│  - Build knowledge graph        │
└─────────────────────────────────┘
```

## Implementation

### 1. Create Docling Service

```python
# backend/docling-service/server.py
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from docling.document_converter import DocumentConverter
import tempfile
import os

app = FastAPI(title="Docling Document Processor")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize converter
converter = DocumentConverter()

@app.get("/health")
async def health():
    return {"status": "healthy"}

@app.post("/process")
async def process_document(file: UploadFile = File(...)):
    """
    Process a document and return structured content
    """
    # Save uploaded file temporarily
    with tempfile.NamedTemporaryFile(delete=False, suffix=os.path.splitext(file.filename)[1]) as tmp:
        content = await file.read()
        tmp.write(content)
        tmp_path = tmp.name
    
    try:
        # Process with Docling
        result = converter.convert(tmp_path)
        
        # Export as Markdown (preserves tables!)
        markdown_content = result.document.export_to_markdown()
        
        # Also get structured JSON
        doc_dict = result.document.export_to_dict()
        
        return {
            "success": True,
            "markdown": markdown_content,
            "structured": doc_dict,
            "metadata": {
                "num_pages": len(result.document.pages),
                "has_tables": len(result.document.tables) > 0,
                "num_tables": len(result.document.tables),
                "language": result.document.language or "unknown"
            }
        }
    
    finally:
        # Cleanup temp file
        os.unlink(tmp_path)

@app.post("/process/tables-only")
async def extract_tables(file: UploadFile = File(...)):
    """
    Extract just the tables from a document
    Useful for conjugation charts!
    """
    with tempfile.NamedTemporaryFile(delete=False, suffix=os.path.splitext(file.filename)[1]) as tmp:
        content = await file.read()
        tmp.write(content)
        tmp_path = tmp.name
    
    try:
        result = converter.convert(tmp_path)
        
        # Extract all tables
        tables = []
        for table in result.document.tables:
            tables.append({
                "markdown": table.export_to_markdown(),
                "data": table.export_to_dataframe().to_dict() if hasattr(table, 'export_to_dataframe') else None
            })
        
        return {
            "success": True,
            "num_tables": len(tables),
            "tables": tables
        }
    
    finally:
        os.unlink(tmp_path)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8001)
```

### 2. Node.js Service Client

```javascript
// backend/server/services/doclingService.js
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const logger = require('../config/logger');

const DOCLING_API_URL = process.env.DOCLING_API_URL || 'http://localhost:8001';

class DoclingService {
  constructor() {
    this.client = axios.create({
      baseURL: DOCLING_API_URL,
      timeout: 60000  // 60 seconds for document processing
    });
  }

  async checkHealth() {
    try {
      const response = await this.client.get('/health');
      return response.status === 200;
    } catch (error) {
      logger.error('[Docling] Health check failed:', error.message);
      return false;
    }
  }

  /**
   * Process a document with Docling
   * @param {string} filePath - Path to the document
   * @returns {Promise<Object>} Structured document data
   */
  async processDocument(filePath) {
    logger.info(`[Docling] Processing document: ${filePath}`);
    
    const form = new FormData();
    form.append('file', fs.createReadStream(filePath));

    try {
      const response = await this.client.post('/process', form, {
        headers: form.getHeaders()
      });

      logger.info(`[Docling] Successfully processed document`);
      return response.data;
    } catch (error) {
      logger.error(`[Docling] Error processing document:`, error.message);
      throw new Error(`Docling processing failed: ${error.message}`);
    }
  }

  /**
   * Extract just tables (useful for conjugation charts!)
   * @param {string} filePath - Path to the document
   * @returns {Promise<Object>} Extracted tables
   */
  async extractTables(filePath) {
    logger.info(`[Docling] Extracting tables from: ${filePath}`);
    
    const form = new FormData();
    form.append('file', fs.createReadStream(filePath));

    try {
      const response = await this.client.post('/process/tables-only', form, {
        headers: form.getHeaders()
      });

      logger.info(`[Docling] Found ${response.data.num_tables} tables`);
      return response.data;
    } catch (error) {
      logger.error(`[Docling] Error extracting tables:`, error.message);
      throw new Error(`Docling table extraction failed: ${error.message}`);
    }
  }
}

module.exports = new DoclingService();
```

### 3. Updated Document Processing Flow

```javascript
// backend/server/services/documentService.js
const doclingService = require('./doclingService');
const lightragService = require('./lightragService');

exports.processDocument = async (fileInfo) => {
  const { path: tempFilePath, originalname: originalFilename } = fileInfo;
  const docId = uuidv4();
  
  try {
    // 1. Save file first
    const savedFilePath = await saveFile(fileInfo, docId);
    
    // 2. Process with Docling (fast - returns structured data)
    logger.info(`[DocService] Sending to Docling for preprocessing...`);
    const doclingResult = await doclingService.processDocument(savedFilePath);
    
    // Now we have:
    // - doclingResult.markdown (clean, structured text with tables!)
    // - doclingResult.structured (JSON with document structure)
    // - doclingResult.metadata (page count, has tables, etc.)
    
    // 3. Queue background job for LightRAG
    await documentQueue.add('lightrag-process', {
      docId,
      filePath: savedFilePath,
      structuredContent: doclingResult.markdown,  // Send clean markdown!
      doclingMetadata: doclingResult.metadata,
      originalFilename
    });
    
    // 4. Return immediately!
    return {
      success: true,
      docId,
      status: 'preprocessing_complete',
      metadata: doclingResult.metadata,
      message: 'Document preprocessed. Building knowledge graph in background.'
    };
    
  } catch (error) {
    logger.error(`[DocService] Error:`, error);
    throw error;
  }
};

// Background worker
documentQueue.process('lightrag-process', async (job) => {
  const { docId, structuredContent, doclingMetadata, originalFilename } = job.data;
  
  // Update status
  await updateDocStatus(docId, 'building_knowledge_graph');
  
  // Send STRUCTURED content to LightRAG (not raw PDF!)
  await lightragService.addDocument(
    structuredContent,  // Clean markdown with tables preserved!
    originalFilename,
    doclingMetadata,
    docId
  );
  
  await updateDocStatus(docId, 'fully_indexed');
});
```

## Startup Scripts

### Start Docling Service

```powershell
# start-docling.ps1
$WorkingDir = Join-Path -Path (Get-Location) -ChildPath "backend\docling-service"
Write-Host "Starting Docling service from $WorkingDir" -ForegroundColor Green

Set-Location -Path $WorkingDir

Write-Host "Activating virtual environment..." -ForegroundColor Cyan
& "$WorkingDir\venv\Scripts\Activate.ps1"

Write-Host "Starting Docling server..." -ForegroundColor Green
python server.py
```

### Updated start-flashrag.ps1

```powershell
# Add Docling to the startup sequence

# Step 1: Start Docling (port 8001)
Write-Host "Step 1: Starting Docling Service..." -ForegroundColor Cyan
# ... check health at http://127.0.0.1:8001/health

# Step 2: Start LightRAG (port 8000)
Write-Host "Step 2: Starting LightRAG Service..." -ForegroundColor Cyan
# ... existing LightRAG startup

# Step 3: Start Backend (port 3001)
# Step 4: Start Frontend (port 3000)
```

## Benefits for Your Spanish Learning System

### Before (pdf-parse):
```
📄 Spanish Irregular Verbs.pdf
↓ pdf-parse
"Present Tense yo tengo tú tienes él tiene nosotros tenemos..."
(Lost all structure! LightRAG can't tell it's a conjugation table)
```

### After (Docling):
```
📄 Spanish Irregular Verbs.pdf
↓ Docling
## Present Tense

| Pronoun   | Conjugation |
|-----------|-------------|
| yo        | tengo       |
| tú        | tienes      |
| él/ella   | tiene       |
| nosotros  | tenemos     |

↓ LightRAG
Entities: [tener, yo, tú, él, nosotros]
Relationships:
  - tener --[conjugates_to]--> tengo (subject: yo, tense: present)
  - tener --[conjugates_to]--> tienes (subject: tú, tense: present)
  ...

✨ Now you can query:
  "Show me all present tense conjugations of tener"
  "Compare 'ser' and 'estar' conjugation patterns"
```

## Performance Impact

| Step | Time | What Happens |
|------|------|--------------|
| Upload + Docling | 5-10 sec | User waits, gets structured preview |
| **User can navigate away** | ⚡ | Can start studying immediately! |
| Background: LightRAG | 60-90 sec | Builds knowledge graph |

**Net result:**
- User experience: 5-10 seconds (vs. 60-90 now!)
- Data quality: MUCH BETTER (tables preserved!)
- Query accuracy: MUCH BETTER (structured relationships!)

## Next Steps

1. **Install Docling service** (15 min)
2. **Create Docling API** (30 min)
3. **Update document pipeline** (30 min)
4. **Test with Spanish verb PDFs** (see tables preserved!)
5. **Add background job queue** (from previous guide)

## Comparison: Full Pipeline

### Current (Slow + Poor Quality):
```
Upload → pdf-parse → Gemini → LightRAG → Response
⏱️ 60-90 seconds
❌ Tables lost
❌ User waits entire time
```

### With Docling (Fast + High Quality):
```
Upload → Docling → Response (5-10 sec)
                ↓
         Background:
         Gemini → LightRAG
✅ Tables preserved
✅ User continues immediately
✅ Better knowledge graph
```

### With Docling + Bull Queue (Production):
```
Upload → Docling (structured) → Queue → Response (1 sec)
                                   ↓
                              Background:
                         Phase 1: Quick embed (10 sec)
                         Phase 2: Full graph (60 sec)
✅ 1-second response
✅ Can query in 10 seconds
✅ Full features in 60 seconds
✅ Perfect structure preservation
```

## Resources

- **Docling Docs:** https://docling.ai
- **GitHub:** https://github.com/DS4SD/docling
- **Examples:** https://github.com/DS4SD/docling/tree/main/examples

## This is Industry Best Practice!

Major RAG systems use preprocessing layers:
- **NotebookLM** likely uses Google's Document AI
- **ChatGPT file upload** uses preprocessing
- **Claude artifacts** uses preprocessing
- **You** should use Docling!

This gives you:
1. Fast user response
2. Better data quality
3. Preserved structure (tables!)
4. Production-ready architecture

