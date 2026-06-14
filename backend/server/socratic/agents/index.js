/**
 * agents/index.js
 * Export all agents from a single entry point
 */

const EvaluatorAgent = require('./EvaluatorAgent');
const SocraticTutorAgent = require('./SocraticTutorAgent');
const ResponderAgent = require('./ResponderAgent');

module.exports = {
  EvaluatorAgent,
  SocraticTutorAgent,
  ResponderAgent,
};




