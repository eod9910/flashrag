/**
 * Routes for the competency layer.
 *
 * Concepts are the persistent objects here; questions are disposable probes,
 * so nothing in this surface addresses a card or a prompt by id.
 */

const express = require('express');
const router = express.Router();
const competencyController = require('../controllers/competencyController');

// The concept graph, read from built CRDs
router.get('/graph', competencyController.listGraphDocuments);
router.get('/graph/:documentId', competencyController.getConceptGraph);

// Per-learner competency state
router.get('/:learnerId/matrix', competencyController.getMatrix);
router.get('/:learnerId/schedule', competencyController.getSchedule);
router.get('/:learnerId/events', competencyController.getEvents);
router.post('/:learnerId/events', competencyController.recordEvent);
router.post('/:learnerId/rebuild', competencyController.rebuild);
router.delete('/:learnerId', competencyController.reset);

module.exports = router;
