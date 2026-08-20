/**
 * Controller for the competency layer: the concept graph, the competency
 * matrix, and channel-level scheduling.
 */

const competency = require('../services/competency/competencyService');
const conceptGraph = require('../services/competency/conceptGraphService');
const logger = require('../config/logger');

exports.listGraphDocuments = async (req, res) => {
  try {
    const documentIds = await conceptGraph.listDocumentsWithGraphs();
    res.json({ success: true, data: { documentIds, total: documentIds.length } });
  } catch (error) {
    logger.error('[Competency] Error listing concept graph documents:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.getConceptGraph = async (req, res) => {
  try {
    const graph = await conceptGraph.loadConceptGraph(req.params.documentId);
    if (graph.concepts.length === 0) {
      return res.status(404).json({
        error: 'No CRD concept graph has been built for this document.',
        detail: 'Build a CRD from the study materials generator first.',
      });
    }
    res.json({
      success: true,
      data: {
        documentId: graph.documentId,
        chapters: graph.chapters,
        total: graph.concepts.length,
        concepts: graph.concepts,
      },
    });
  } catch (error) {
    logger.error('[Competency] Error loading concept graph:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.getMatrix = async (req, res) => {
  try {
    const matrix = await competency.getMatrix(req.params.learnerId, {
      documentId: req.query.documentId || null,
    });
    res.json({ success: true, data: matrix });
  } catch (error) {
    logger.error('[Competency] Error building competency matrix:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.getSchedule = async (req, res) => {
  try {
    const limit = Number.parseInt(req.query.limit, 10);
    const schedule = await competency.getSchedule(req.params.learnerId, {
      documentId: req.query.documentId || null,
      limit: Number.isFinite(limit) && limit > 0 ? limit : 20,
    });
    res.json({ success: true, data: schedule });
  } catch (error) {
    logger.error('[Competency] Error building competency schedule:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.recordEvent = async (req, res) => {
  try {
    const result = await competency.recordEvent(req.params.learnerId, req.body || {});
    res.json({ success: true, data: result });
  } catch (error) {
    // A rejected event is the caller's mistake, not a server fault.
    const isRejected = /needs a|must be one of|is not a/.test(error.message);
    if (!isRejected) logger.error('[Competency] Error recording event:', error);
    res.status(isRejected ? 400 : 500).json({ error: error.message });
  }
};

exports.getEvents = async (req, res) => {
  try {
    const events = await competency.readEvents(req.params.learnerId);
    res.json({ success: true, data: { events, total: events.length } });
  } catch (error) {
    logger.error('[Competency] Error reading events:', error);
    res.status(500).json({ error: error.message });
  }
};

/**
 * Recompute state from the immutable event log. The point of keeping evidence
 * is being able to do this after the memory model changes.
 */
exports.rebuild = async (req, res) => {
  try {
    const state = await competency.rebuildState(req.params.learnerId);
    await competency.__internals.writeState(state);
    res.json({
      success: true,
      data: {
        learnerId: state.learnerId,
        k: state.k,
        eventCount: state.eventCount,
        channels: Object.keys(state.channels).length,
      },
    });
  } catch (error) {
    logger.error('[Competency] Error rebuilding state:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.reset = async (req, res) => {
  try {
    res.json({ success: true, data: await competency.reset(req.params.learnerId) });
  } catch (error) {
    logger.error('[Competency] Error resetting competency state:', error);
    res.status(500).json({ error: error.message });
  }
};
