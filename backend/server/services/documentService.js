const path = require('path'); // Require path first
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') }); // Now use path
// --- ADD IMMEDIATE LOGGING --- 
console.log(`[dotenv Check] Value of process.env.METADATA_EXTRACTION_MODEL immediately after load:`, process.env.METADATA_EXTRACTION_MODEL);
// --- END LOGGING --- 
const fsPromises = require('fs').promises; // Rename to avoid confusion
const fs = require('fs'); // Require standard fs for existsSync
const { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } = require('@google/generative-ai');
const pdf = require('pdf-parse');
const lightragService = require('./lightragService'); // New Casing (consistent import)
const { v4: uuidv4 } = require('uuid'); // Import uuid
const logger = require('../config/logger'); // Require logger
// Note: 'docx' package might need further investigation for robust server-side use.
// Consider alternatives like 'mammoth' if issues arise.
// const { Document } = require('docx'); // Placeholder - requires investigation

// --- Configuration ---
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

// --- Read and Parse Service Provider Settings --- 
let serviceProvidersConfig = {};
try {
    if (process.env.SERVICE_PROVIDERS) {
        serviceProvidersConfig = JSON.parse(process.env.SERVICE_PROVIDERS);
        console.log('[Service Config] Loaded SERVICE_PROVIDERS:', serviceProvidersConfig);
    } else {
        console.warn('[Service Config] SERVICE_PROVIDERS environment variable not found. Using defaults (this might be wrong!).');
        // Define defaults ONLY as a fallback if the variable is missing entirely, but log a warning.
        serviceProvidersConfig = {
          metadata_extraction: 'google:gemini-2.0-flash' // Example fallback - ideally should rely on .env
        };
    }
} catch (parseError) {
    console.error('[Service Config Error] Failed to parse SERVICE_PROVIDERS JSON:', parseError);
    console.error('[Service Config Error] Raw SERVICE_PROVIDERS value:', process.env.SERVICE_PROVIDERS);
    serviceProvidersConfig = {}; // Use empty object on parse error
}

// --- Extract Metadata Service Info --- 
const metadataServiceSetting = serviceProvidersConfig?.metadata_extraction || '';
// --- ADD DETAILED LOGGING ---
console.log(`[Service Debug] metadataServiceSetting string: >>${metadataServiceSetting}<<`); // Log with delimiters
const splitResult = metadataServiceSetting.split(':');
console.log(`[Service Debug] Result of split(':'):`, splitResult);
// --- END LOGGING ---

const [metadataProvider, metadataModel] = splitResult; // Assign from the result array

// Log assigned values
console.log(`[Service Debug] Assigned metadataProvider: >>${metadataProvider}<<`);
console.log(`[Service Debug] Assigned metadataModel: >>${metadataModel}<<`);

console.log(`[Service Config] Metadata Extraction Provider: ${metadataProvider || ''}, Model: ${metadataModel || 'undefined'}`); // Ensure logging handles undefined

// --- Updated Checks (CORRECTED) --- 
let isMetadataConfigured = true;
if (!GEMINI_API_KEY) {
  console.error('[Service Config Error] GEMINI_API_KEY is not set.');
  isMetadataConfigured = false;
}
// Check provider
if (metadataProvider?.toLowerCase() !== 'gemini') {
    console.error(`[Service Config Error] Metadata Extraction provider check failed. Expected 'gemini', got '${metadataProvider}'.`);
    isMetadataConfigured = false;
}
// Check model
if (!metadataModel) { 
  console.error('[Service Config Error] Metadata Extraction model name check failed. Model is missing or undefined.');
  isMetadataConfigured = false;
}
// --- End Checks ---

// --- Initialize Gemini Client ---
let genAI;
let generativeModel;

// --- ADD DEFAULT SAFETY SETTINGS ---
const safetySettings = [
  {
    category: HarmCategory.HARM_CATEGORY_HARASSMENT,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
];
// --- END ADD --- 

// Initialize client only if fully configured and provider is Google
if (isMetadataConfigured) { 
  genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
  try {
      generativeModel = genAI.getGenerativeModel(
        {
            model: metadataModel, // Use the MODEL extracted from settings
            safetySettings: safetySettings, 
        },
        { apiVersion: 'v1beta' }
      );
      console.log(`[Service Config] Initialized Gemini client for metadata extraction with model: ${metadataModel}`); // Log the correct model
  } catch (initError) {
      console.error(`[Service Config Error] Failed to initialize Gemini client with model ${metadataModel}:`, initError);
      generativeModel = null; 
      isMetadataConfigured = false; 
  }
} else {
  console.warn('[Service Config] Metadata extraction prerequisites not met. Extraction will be skipped.');
  generativeModel = null; 
}

// --- Metadata Extraction Prompt and Schema ---

// TODO: Refine this prompt for better results
const METADATA_EXTRACTION_PROMPT = `
Analyze the following document content and extract the specified metadata.
Respond ONLY with a valid JSON object matching the schema provided below. Do not include any introductory text, explanations, or markdown formatting like \\\`\\\`\\\`json.

**Document Content:**
---BEGIN DOCUMENT---
{DOCUMENT_CONTENT}
---END DOCUMENT---

**Required JSON Schema:**
\\\`\\\`\\\`json
{
  "suggestedTitle": "string (A concise, relevant title for the document, max 15 words)",
  "summary": "string (A brief summary of the document's main points, max 100 words)",
  "keywords": [
    "string (List of 5-10 relevant keywords or key phrases)"
  ],
  "language": "string (Detected language of the document, e.g., 'English', 'Spanish')",
  "estimatedReadingTimeMinutes": "number (An estimated reading time in minutes)"
}
\\\`\\\`\\\`

**JSON Response:**
`;

// --- File Reading Helpers ---

async function readFileContent(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  console.log(`[Service] Reading file: ${filePath}, type: ${ext}`);

  // --- ADD CHECK --- 
  try {
      if (!fs.existsSync(filePath)) {
          console.error(`[Service] File does NOT exist at path before reading: ${filePath}`);
          throw new Error(`ENOENT: File not found at path: ${filePath}`);
      } else {
          console.log(`[Service] File confirmed to exist at path before reading: ${filePath}`);
      }
  } catch (checkError) {
      // Handle potential errors from existsSync itself (e.g., permissions)
      console.error(`[Service] Error checking file existence for ${filePath}:`, checkError);
      throw new Error(`Failed to check existence of file: ${path.basename(filePath)} - ${checkError.message}`);
  }
  // --- END CHECK --- 

  try {
    switch (ext) {
      case '.txt':
        return await fsPromises.readFile(filePath, 'utf8');
      case '.pdf':
        const dataBuffer = await fsPromises.readFile(filePath);
        const data = await pdf(dataBuffer);
        // Check if data.text exists and is not empty
        if (!data || !data.text) {
            console.warn(`PDF parsing produced no text for file: ${filePath}`);
            return ""; // Return empty string or handle as appropriate
        }
        return data.text;
      case '.docx':
        // This needs careful implementation and testing.
        // The 'docx' library might be more for *creating* documents.
        // Let's assume a placeholder function or need to switch library (e.g., mammoth.js)
        console.warn(`Reading .docx content directly might be complex or unsupported by the 'docx' library. Using placeholder for ${filePath}`);
        // Example using mammoth (install first: npm install mammoth)
        // const mammoth = require('mammoth');
        // const result = await mammoth.extractRawText({ path: filePath });
        // return result.value;
        return `[Content of DOCX file: ${path.basename(filePath)}]`; // Placeholder
      default:
        throw new Error(`Unsupported file type for content reading: ${ext}`);
    }
  } catch (error) {
    console.error(`[Service] Error reading file content from ${filePath}:`, error);
    // Make error more specific if possible
    if (error.code === 'ENOENT') {
        throw error; // Re-throw ENOENT if it somehow still happens here
    } 
    throw new Error(`Failed to read content from file: ${path.basename(filePath)} - ${error.message}`);
  }
}

// --- Define upload path ---
const UPLOAD_DIR = path.resolve(__dirname, '../../data/documents/uploads');
// Ensure the directory exists
if (!fs.existsSync(UPLOAD_DIR)){
    try {
        fs.mkdirSync(UPLOAD_DIR, { recursive: true });
        logger.info(`Created uploads directory: ${UPLOAD_DIR}`);
    } catch (mkdirError) {
        logger.error(`Failed to create uploads directory ${UPLOAD_DIR}:`, mkdirError);
        // Depending on requirements, you might want to throw an error here
        // throw new Error(`Failed to initialize document storage: ${mkdirError.message}`);
    }
}

// --- (Optional but Recommended) Metadata File ---
const METADATA_FILE_PATH = path.resolve(__dirname, '../../data/documents/metadata.json');

async function readMetadataFile() {
    try {
        if (!fs.existsSync(METADATA_FILE_PATH)) {
            return {}; // Return empty object if file doesn't exist
        }
        const data = await fsPromises.readFile(METADATA_FILE_PATH, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        logger.error(`Error reading metadata file ${METADATA_FILE_PATH}:`, error);
        return {}; // Return empty object on error
    }
}

async function writeMetadataFile(metadata) {
    try {
        await fsPromises.writeFile(METADATA_FILE_PATH, JSON.stringify(metadata, null, 2), 'utf8');
    } catch (error) {
        logger.error(`Error writing metadata file ${METADATA_FILE_PATH}:`, error);
    }
}

// --- Main Service Function ---

/**
 * Processes an uploaded document: generates ID, saves copy, reads content, extracts metadata via Gemini, sends to LightRAG.
 * @param {object} fileObject - The file object from Multer (req.file)
 * @returns {Promise<object>} - An object containing processing results including docId and LightRAG status.
 */
exports.processDocument = async (fileObject) => {
  if (!fileObject || !fileObject.filename || !fileObject.path) {
      logger.error('[DocService] Invalid file object received in processDocument:', fileObject);
      throw new Error('Invalid file object provided to processDocument service.');
  }
  logger.info('[DocService] Starting document processing for:', fileObject.originalname); // Log original name
  
  const tempFilePath = fileObject.path; // Absolute path from multer
  const originalFilename = fileObject.originalname;
  let extractedMetadata = null;
  let lightragResult = null;
  let savedFilePath = null; // Store the path of the saved copy
  const docId = uuidv4(); // Generate unique document ID

  try {
    // 1. Define final path and save a copy of the file
    const fileExtension = path.extname(originalFilename);
    const savedFilename = `${docId}${fileExtension}`;
    savedFilePath = path.join(UPLOAD_DIR, savedFilename);
    logger.info(`[DocService] Saving uploaded file for docId ${docId} to: ${savedFilePath}`);
    try {
        await fsPromises.copyFile(tempFilePath, savedFilePath);
        logger.info(`[DocService] Successfully copied temp file ${tempFilePath} to ${savedFilePath}`);
        // Update metadata file (optional but recommended)
        const metadataStore = await readMetadataFile();
        metadataStore[docId] = {
            originalFilename: originalFilename,
            savedPath: savedFilePath, // Store the saved path
            uploadTimestamp: new Date().toISOString(),
            // Add more metadata as needed later (e.g., from Gemini)
        };
        await writeMetadataFile(metadataStore);

    } catch (copyError) {
        logger.error(`[DocService] Failed to copy temp file ${tempFilePath} to ${savedFilePath}:`, copyError);
        throw new Error(`Failed to save document copy: ${copyError.message}`); // Propagate error
    }


    // 2. Read file content (from the *temporary* path, as it's already there)
    logger.info(`[DocService] Reading file content from temp path: ${tempFilePath}`);
    const documentContent = await readFileContent(tempFilePath); // Read from temp path
    logger.info(`[DocService] Successfully read content from ${originalFilename}. Length: ${documentContent?.length || 0}`);

    // 3. Extract Metadata (if content exists and Gemini is configured)
    if (!documentContent || documentContent.trim().length === 0) {
        console.warn(`[DocService] Document content for ${originalFilename} is empty or could not be read. Skipping metadata extraction.`);
        extractedMetadata = { info: 'Metadata extraction skipped (empty or unreadable content).' };
    } else if (generativeModel && isMetadataConfigured) {
        console.log(`[DocService] Sending content to Gemini (${metadataModel}) for metadata extraction...`);
        const promptForChat = METADATA_EXTRACTION_PROMPT.replace('{DOCUMENT_CONTENT}', documentContent);
        try {
          const chat = generativeModel.startChat({});
          console.log(`[DocService] Sending message to Gemini chat... Prompt length (approx): ${promptForChat.length}`);
          const result = await chat.sendMessage(promptForChat);
          const response = result.response;

          if (!response || !response.candidates || response.candidates.length === 0) {
              console.error('[DocService] Gemini response missing candidates. Potential safety block or API issue.');
              extractedMetadata = { error: 'Gemini response missing candidates', safetyRatings: response?.promptFeedback?.safetyRatings };
          } else {
              const responseText = response.text();
              console.log('[DocService] Raw Gemini Response Text:', responseText);
              // Attempt to parse JSON
              try {
                  let cleanedResponse = responseText.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim();
                  if (!cleanedResponse) throw new Error("Cleaned response text is empty.");
                  extractedMetadata = JSON.parse(cleanedResponse);
                  console.log('[DocService] Successfully parsed extracted metadata.');
              } catch (parseError) {
                  console.error('[DocService] Failed to parse JSON metadata from Gemini response:', parseError);
                  extractedMetadata = { error: 'Failed to parse metadata JSON', rawResponse: responseText };
              }
              // Log finish reason if not STOP
              if (response.candidates[0].finishReason !== 'STOP') {
                  console.warn(`[DocService] Gemini generation finished with reason: ${response.candidates[0].finishReason}. Output may be incomplete.`);
              }
          }
        } catch (geminiError) {
          console.error('[DocService] Error calling Gemini API for metadata extraction:', geminiError);
          extractedMetadata = { error: 'Gemini API call failed', details: geminiError.message };
        }
        // --- Update metadata store after extraction ---
        try {
            // Assuming 'extractedMetadata' holds the parsed JSON from Gemini
            const metadataStore = await readMetadataFile();
            if (metadataStore[docId]) {
                metadataStore[docId].extractedMetadata = extractedMetadata; // Add Gemini results
                await writeMetadataFile(metadataStore);
                logger.info(`[DocService] Updated metadata store for docId ${docId} with Gemini results.`);
            }
        } catch (metadataUpdateError) {
            logger.error(`[DocService] Failed to update metadata store with Gemini results for docId ${docId}:`, metadataUpdateError);
        }
        // --- End update ---
    } else {
         logger.warn('[DocService] Metadata extraction skipped (Gemini not configured or model unavailable).');
         extractedMetadata = { info: 'Metadata extraction skipped (Gemini not configured).' };
    }

    // 4. Send to LightRAG (use tempFilePath, originalFilename, metadata, and docId)
    logger.info(`[DocService] Sending document info to LightRAG for docId: ${docId}`);
    lightragResult = await lightragService.addDocument(tempFilePath, originalFilename, extractedMetadata, docId); // Pass docId
    logger.info(`[DocService] LightRAG processing result for ${docId}: ${JSON.stringify(lightragResult)}`);

    // 5. Return results (including docId)
    return { 
        success: true, 
        message: 'Document processed successfully.', 
        docId: docId, // Return the generated ID
        metadata: extractedMetadata, 
        lightragStatus: lightragResult 
    };

  } catch (error) {
    logger.error(`[DocService] Error processing document ${originalFilename} (docId: ${docId}): ${error.message}`);
    logger.error(error.stack); // Log stack for details

    // Attempt cleanup of the *saved* file if it exists and an error occurred
    if (savedFilePath && fs.existsSync(savedFilePath)) {
      try {
        await fsPromises.unlink(savedFilePath);
        logger.info(`[DocService Cleanup] Removed saved file due to error: ${savedFilePath}`);
      } catch (cleanupSavedError) {
        logger.error(`[DocService Cleanup] Error removing saved file ${savedFilePath}: ${cleanupSavedError.message}`);
      }
    }
     // --- ALSO Attempt cleanup of the metadata entry if it exists ---
    try {
        const metadataStore = await readMetadataFile();
        if (metadataStore[docId]) {
            delete metadataStore[docId];
            await writeMetadataFile(metadataStore);
            logger.info(`[DocService Cleanup] Removed metadata entry for failed docId ${docId}.`);
        }
    } catch (metadataCleanupError) {
         logger.error(`[DocService Cleanup] Error removing metadata entry for failed docId ${docId}:`, metadataCleanupError);
    }
    // --- End Metadata Cleanup ---

    // Let controller handle temp file cleanup from multer
    throw error; // Re-throw the error for the controller to handle
  } 
  // Note: We don't explicitly delete the tempFilePath here. Multer or the controller should handle it.
};

// --- Add Function to Get Saved Path ---
/**
 * Retrieves the saved file path for a given document ID.
 * @param {string} docId - The unique ID of the document.
 * @returns {Promise<string|null>} - The absolute path to the saved file, or null if not found.
 */
exports.getSavedDocumentPath = async (docId) => {
    const metadataStore = await readMetadataFile();
    if (metadataStore[docId] && metadataStore[docId].savedPath) {
        // Verify the file still exists before returning the path
        if (fs.existsSync(metadataStore[docId].savedPath)) {
            return metadataStore[docId].savedPath;
        } else {
            logger.warn(`[DocService] Metadata found for docId ${docId}, but file is missing at path: ${metadataStore[docId].savedPath}`);
            // Optionally, clean up the stale metadata entry here
            // delete metadataStore[docId];
            // await writeMetadataFile(metadataStore);
            return null;
        }
    }
    logger.warn(`[DocService] No metadata or saved path found for docId: ${docId}`);
    return null;
};

// --- (Keep extractMetadata if it's still needed independently, otherwise it's integrated into processDocument) ---
// exports.extractMetadata = async (filePath) => { ... } 
