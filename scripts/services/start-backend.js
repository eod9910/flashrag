/**
 * Backend Server Starter
 * This script ensures that port 3001 is available before starting the backend server
 */
const { exec, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const PRIMARY_PORT = 3001;
// Go up from scripts/services to project root, then into backend/server
const projectRoot = path.join(__dirname, '..', '..');
const serverPath = path.join(projectRoot, 'backend', 'server', 'server.js');

// Make sure the server file exists
if (!fs.existsSync(serverPath)) {
  console.error(`Error: Server file not found at ${serverPath}`);
  process.exit(1);
}

console.log('🚀 Starting FlashRAG Backend...');

// Function to kill any process using port 3001
async function killProcessOnPort(port) {
  return new Promise((resolve, reject) => {
    console.log(`Checking if port ${port} is in use...`);
    
    if (process.platform === 'win32') {
      // Windows command to find and kill process on port
      const command = `powershell -Command "Get-Process -Id (Get-NetTCPConnection -LocalPort ${port} -ErrorAction SilentlyContinue).OwningProcess | Stop-Process -Force -ErrorAction SilentlyContinue"`;
      
      exec(command, (error, stdout, stderr) => {
        if (error && !error.message.includes('ParameterArgumentValidationErrorNullNotAllowed')) {
          console.warn(`Warning: ${error.message}`);
        }
        
        console.log(`✅ Port ${port} should now be available`);
        
        // Even if there was an error, we'll try to start the server
        resolve();
      });
    } else {
      // Linux/Mac command
      const command = `lsof -i tcp:${port} | grep LISTEN | awk '{print $2}' | xargs -r kill -9`;
      
      exec(command, (error, stdout, stderr) => {
        if (error) {
          // This might just mean no process was using the port
          console.log(`No process was found using port ${port} or it was killed successfully`);
        }
        
        console.log(`✅ Port ${port} should now be available`);
        resolve();
      });
    }
  });
}

// Start the server after ensuring port is available
async function startServer() {
  try {
    // First kill any process on the primary port
    await killProcessOnPort(PRIMARY_PORT);
    
    // Give time for the port to be released
    setTimeout(() => {
      console.log(`Starting server on port ${PRIMARY_PORT}...`);
      
      // Start the server process
      const serverProcess = spawn('node', [serverPath], {
        stdio: 'inherit'
      });
      
      serverProcess.on('error', (error) => {
        console.error(`Failed to start server: ${error.message}`);
        process.exit(1);
      });
      
      // Handle process termination
      process.on('SIGINT', () => {
        console.log('\nShutting down server...');
        serverProcess.kill();
        process.exit(0);
      });
      
      console.log(`Server running at http://localhost:${PRIMARY_PORT}`);
      
    }, 1000); // Wait 1 second for port to be released
    
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Run the startup sequence
startServer(); 