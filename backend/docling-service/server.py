"""
Docling Document Preprocessing Service
FastAPI server for document parsing and structure extraction
Port: 8001
"""

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from docling.document_converter import DocumentConverter, PdfFormatOption
from docling.datamodel.base_models import InputFormat
from docling.datamodel.pipeline_options import PdfPipelineOptions, RapidOcrOptions
import tempfile
import os
import logging
import time
from pathlib import Path
from typing import Dict, Any

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='[%(asctime)s] %(levelname)s - %(message)s',
    force=True,
)
logger = logging.getLogger(__name__)

# Initialize FastAPI app
app = FastAPI(
    title="Docling Document Processor",
    description="Document preprocessing service for FlashRAG",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def _configure_ocr_logging() -> None:
    """
    Docling/RapidOCR can emit extremely verbose warnings like
    "RapidOCR returned empty result!" for images/pages with no detectable text.
    We keep our service logs readable by lowering their verbosity.
    """
    for name in ("rapidocr", "RapidOCR", "docling"):
        logging.getLogger(name).setLevel(logging.ERROR)


_configure_ocr_logging()

# Initialize Docling converters
#
# IMPORTANT: Docling's default `PdfPipelineOptions.do_ocr=True` can *replace* the
# PDF's embedded text with OCR output. When OCR fails (e.g. no detectable text),
# the extracted content may become empty even though the PDF had a valid text layer.
#
# So we run PDFs "text-first" and only fall back to OCR when needed.
logger.info("Initializing Docling DocumentConverter (text-first PDF)...")
converter_text_first = DocumentConverter(
    format_options={
        InputFormat.PDF: PdfFormatOption(pipeline_options=PdfPipelineOptions(do_ocr=False))
    }
)

logger.info("Initializing Docling DocumentConverter (PDF OCR fallback)...")
converter_pdf_ocr_fallback = DocumentConverter(
    format_options={
        InputFormat.PDF: PdfFormatOption(
            pipeline_options=PdfPipelineOptions(
                do_ocr=True,
                # Default RapidOcrOptions backend is "onnxruntime"; on Windows dev setups
                # this often isn't installed, causing noisy logs and disabling RapidOCR.
                # Torch backend matches what we already have installed.
                ocr_options=RapidOcrOptions(backend="torch", print_verbose=False),
            )
        )
    }
)

logger.info("Docling DocumentConverters initialized successfully")


def _is_effectively_empty(text: str) -> bool:
    stripped = text.strip()
    if not stripped:
        return True
    # Treat "almost empty" as empty (e.g. a few stray punctuation chars)
    return len(stripped) < 40

@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "service": "Docling Document Processor",
        "status": "running",
        "version": "1.0.0"
    }

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "service": "docling",
        "version": "1.0.0"
    }

@app.post("/process")
async def process_document(file: UploadFile = File(...)):
    """
    Process a document and return structured content
    
    Supports: PDF, DOCX, PPTX, XLSX, HTML, images (OCR), audio
    Returns: Structured markdown and metadata
    """
    logger.info(f"Received document: {file.filename} (type: {file.content_type})")
    
    # Create temporary file
    suffix = Path(file.filename).suffix
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        try:
            # Write uploaded file
            content = await file.read()
            tmp.write(content)
            tmp_path = tmp.name
            logger.info(f"Saved temporary file: {tmp_path}")
            
            # Process with Docling
            logger.info(f"Processing document with Docling...")
            is_pdf = suffix.lower() == ".pdf"
            if is_pdf:
                # 1) Prefer embedded PDF text (fast, no OCR spam)
                result = converter_text_first.convert(tmp_path)
                markdown_content = result.document.export_to_markdown()

                # 2) Only OCR if the extracted text looks empty
                if _is_effectively_empty(markdown_content):
                    logger.warning(
                        "PDF text extraction produced little/no content; "
                        "retrying with OCR enabled."
                    )
                    result = converter_pdf_ocr_fallback.convert(tmp_path)
                    markdown_content = result.document.export_to_markdown()
            else:
                result = converter_text_first.convert(tmp_path)
                markdown_content = result.document.export_to_markdown()
            
            # Get structured JSON representation
            doc_dict = result.document.export_to_dict()
            
            # Extract metadata
            metadata = {
                "filename": file.filename,
                "num_pages": len(result.document.pages) if hasattr(result.document, 'pages') else 0,
                "has_tables": len(result.document.tables) > 0 if hasattr(result.document, 'tables') else False,
                "num_tables": len(result.document.tables) if hasattr(result.document, 'tables') else 0,
                "has_pictures": len(result.document.pictures) > 0 if hasattr(result.document, 'pictures') else False,
                "num_pictures": len(result.document.pictures) if hasattr(result.document, 'pictures') else 0,
                "file_type": suffix,
                "content_length": len(markdown_content)
            }
            
            logger.info(f"Successfully processed document: {metadata}")
            
            return {
                "success": True,
                "markdown": markdown_content,
                "structured": doc_dict,
                "metadata": metadata
            }
            
        except Exception as e:
            import traceback
            error_detail = traceback.format_exc()
            logger.error(f"Error processing document: {str(e)}")
            logger.error(f"Full traceback:\n{error_detail}")
            raise HTTPException(
                status_code=500, 
                detail=f"Document processing failed: {str(e)}\n\nTraceback:\n{error_detail}"
            )
            
        finally:
            # Cleanup temp file
            try:
                if os.path.exists(tmp_path):
                    # On Windows, PDF backends can hold file handles briefly after conversion.
                    # Retry a few times to avoid noisy WinError 32 warnings.
                    for attempt in range(1, 11):
                        try:
                            os.unlink(tmp_path)
                            logger.info(f"Cleaned up temporary file: {tmp_path}")
                            break
                        except PermissionError:
                            if attempt == 10:
                                raise
                            time.sleep(0.25)
            except Exception as cleanup_error:
                logger.warning(f"Error cleaning up temp file: {cleanup_error}")

@app.post("/process/tables-only")
async def extract_tables(file: UploadFile = File(...)):
    """
    Extract just the tables from a document
    Perfect for conjugation charts, frequency dictionaries, etc.
    """
    logger.info(f"Extracting tables from: {file.filename}")
    
    suffix = Path(file.filename).suffix
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        try:
            content = await file.read()
            tmp.write(content)
            tmp_path = tmp.name
            
            # Process with Docling
            result = converter.convert(tmp_path)
            
            # Extract all tables
            tables = []
            if hasattr(result.document, 'tables'):
                for idx, table in enumerate(result.document.tables):
                    table_data = {
                        "index": idx,
                        "markdown": table.export_to_markdown() if hasattr(table, 'export_to_markdown') else str(table)
                    }
                    
                    # Try to get DataFrame representation if available
                    if hasattr(table, 'export_to_dataframe'):
                        try:
                            df = table.export_to_dataframe()
                            table_data["data"] = df.to_dict('records')
                            table_data["columns"] = df.columns.tolist()
                        except:
                            pass
                    
                    tables.append(table_data)
            
            logger.info(f"Extracted {len(tables)} tables from {file.filename}")
            
            return {
                "success": True,
                "filename": file.filename,
                "num_tables": len(tables),
                "tables": tables
            }
            
        except Exception as e:
            logger.error(f"Error extracting tables: {str(e)}", exc_info=True)
            raise HTTPException(status_code=500, detail=f"Table extraction failed: {str(e)}")
            
        finally:
            try:
                if os.path.exists(tmp_path):
                    os.unlink(tmp_path)
            except:
                pass

@app.post("/process/metadata-only")
async def extract_metadata(file: UploadFile = File(...)):
    """
    Quick metadata extraction without full processing
    Useful for fast document previews
    """
    logger.info(f"Extracting metadata from: {file.filename}")
    
    suffix = Path(file.filename).suffix
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        try:
            content = await file.read()
            file_size = len(content)
            tmp.write(content)
            tmp_path = tmp.name
            
            # Quick process with Docling
            result = converter.convert(tmp_path)
            
            # Extract just metadata (fast)
            metadata = {
                "filename": file.filename,
                "file_size": file_size,
                "file_type": suffix,
                "num_pages": len(result.document.pages) if hasattr(result.document, 'pages') else 0,
                "has_tables": len(result.document.tables) > 0 if hasattr(result.document, 'tables') else False,
                "num_tables": len(result.document.tables) if hasattr(result.document, 'tables') else 0,
                "has_pictures": len(result.document.pictures) > 0 if hasattr(result.document, 'pictures') else False,
                "num_pictures": len(result.document.pictures) if hasattr(result.document, 'pictures') else 0,
            }
            
            logger.info(f"Metadata extracted: {metadata}")
            
            return {
                "success": True,
                "metadata": metadata
            }
            
        except Exception as e:
            logger.error(f"Error extracting metadata: {str(e)}", exc_info=True)
            raise HTTPException(status_code=500, detail=f"Metadata extraction failed: {str(e)}")
            
        finally:
            try:
                if os.path.exists(tmp_path):
                    os.unlink(tmp_path)
            except:
                pass

if __name__ == "__main__":
    import uvicorn
    
    logger.info("=" * 60)
    logger.info("Starting Docling Document Processor")
    logger.info("Host: 127.0.0.1")
    logger.info("Port: 8001")
    logger.info("=" * 60)
    
    uvicorn.run(
        app,
        host="127.0.0.1",
        port=8001,
        log_level="info"
    )

