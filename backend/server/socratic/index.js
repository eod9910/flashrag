/**
 * socratic/index.js
 * Main entry point for the Socratic learning system
 * 
 * Usage:
 *   const { Orchestrator, schemas, agents } = require('./socratic');
 *   const orchestrator = new Orchestrator({ apiKey: 'your-key' });
 */

const Orchestrator = require('./orchestrator/Orchestrator');
const agents = require('./agents');
const schemas = require('./models/schemas');

module.exports = {
  Orchestrator,
  agents,
  schemas,
};




