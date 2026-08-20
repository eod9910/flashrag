/**
 * adaptiveRecallLedgerService.js
 *
 * The review history the Adaptive Recall engine needs in order to run.
 *
 * `services/adaptive-recall` is a pure function of stored state: give it items
 * and a user and it returns a queue. Nothing was storing that state, so the
 * engine could never be asked a real question. This is that store.
 *
 * One JSON file per learner, holding their forgetting rate and the memory state
 * of every item they have seen:
 *
 *   { userId, k, observations, calibrated, items: { [itemId]: itemState } }
 *
 * Items are keyed by content, not by position. A flashcard has no identity of
 * its own in storage, and positions shift whenever a card is added or deleted,
 * so a positional key would silently transfer one card's memory history to
 * another. Editing a card's question makes it a new item, which is the honest
 * outcome: its recall history belonged to the old wording.
 */

const path = require('path');
const crypto = require('crypto');
const fsPromises = require('fs').promises;
const fs = require('fs');
const logger = require('../config/logger');
const engine = require('./adaptive-recall');

const LEDGER_DIR = path.resolve(__dirname, '../../data/adaptive-recall');

if (!fs.existsSync(LEDGER_DIR)) {
  fs.mkdirSync(LEDGER_DIR, { recursive: true });
  logger.info(`[AdaptiveRecallLedger] Created ledger directory: ${LEDGER_DIR}`);
}

/** Keeps a userId from escaping the ledger directory. */
function ledgerPath(userId) {
  const safe = String(userId || '').replace(/[^A-Za-z0-9._-]/g, '_');
  if (!safe || safe === '.' || safe === '..') {
    throw new Error('A valid user id is required.');
  }
  return path.join(LEDGER_DIR, `${safe}.json`);
}

/**
 * A stable id for a flashcard, derived from the document it came from and the
 * question text. Survives reordering and the deletion of other cards.
 */
function flashcardItemId(docId, front) {
  const digest = crypto
    .createHash('sha1')
    .update(`${docId}\u0000${String(front || '').replace(/\s+/g, ' ').trim()}`)
    .digest('hex')
    .slice(0, 16);
  return `card:${digest}`;
}

async function readLedger(userId) {
  const filePath = ledgerPath(userId);
  try {
    if (!fs.existsSync(filePath)) {
      return { ...engine.createUserState(userId), items: {} };
    }
    const parsed = JSON.parse(await fsPromises.readFile(filePath, 'utf8'));
    return {
      ...engine.createUserState(userId, parsed),
      observations: Number.isFinite(parsed.observations) ? parsed.observations : 0,
      items: parsed.items && typeof parsed.items === 'object' ? parsed.items : {},
    };
  } catch (error) {
    logger.error(`[AdaptiveRecallLedger] Could not read ledger for ${userId}:`, error);
    return { ...engine.createUserState(userId), items: {} };
  }
}

async function writeLedger(ledger) {
  const filePath = ledgerPath(ledger.userId);
  // Write then rename, so a crash mid-write cannot leave a learner with a
  // truncated history.
  const tempPath = `${filePath}.tmp`;
  await fsPromises.writeFile(tempPath, JSON.stringify(ledger, null, 2), 'utf8');
  await fsPromises.rename(tempPath, filePath);
  return ledger;
}

/** The user's forgetting rate and totals, without the per-item detail. */
function userStateOf(ledger) {
  return {
    userId: ledger.userId,
    k: ledger.k,
    observations: ledger.observations,
    calibrated: ledger.calibrated,
  };
}

/**
 * Add any items the learner has not seen before, leaving existing memory state
 * untouched. Safe to call on every visit to a deck.
 *
 * @param {string} userId
 * @param {Array<{itemId: string, kind?: string, priorityRank?: number, difficulty?: number}>} items
 * @returns {Promise<{registered: number, total: number}>}
 */
async function registerItems(userId, items) {
  const ledger = await readLedger(userId);
  let registered = 0;

  for (const spec of Array.isArray(items) ? items : []) {
    const itemId = String(spec?.itemId || '').trim();
    if (!itemId || ledger.items[itemId]) continue;
    ledger.items[itemId] = engine.createItemState(itemId, spec);
    registered += 1;
  }

  if (registered > 0) await writeLedger(ledger);
  return { registered, total: Object.keys(ledger.items).length };
}

/**
 * Record one answer: advances the item's stability and the learner's k, and
 * schedules the next review at the point of desirable difficulty.
 *
 * @param {string} userId
 * @param {string} itemId
 * @param {{correct: boolean, latencyMs?: number, kind?: string, priorityRank?: number, difficulty?: number, nowMs?: number}} outcome
 */
async function recordReview(userId, itemId, outcome = {}) {
  const id = String(itemId || '').trim();
  if (!id) throw new Error('An item id is required.');
  if (typeof outcome.correct !== 'boolean') {
    throw new Error('A review needs a boolean `correct`.');
  }

  const ledger = await readLedger(userId);

  // An answer on an unregistered item registers it, so a deck does not have to
  // be declared before it can be practised.
  const existing = ledger.items[id] || engine.createItemState(id, outcome);

  const { item, user } = engine.review(existing, userStateOf(ledger), {
    correct: outcome.correct,
    latencyMs: Number.isFinite(outcome.latencyMs) ? outcome.latencyMs : null,
    nowMs: Number.isFinite(outcome.nowMs) ? outcome.nowMs : Date.now(),
  });

  ledger.items[id] = item;
  ledger.k = user.k;
  ledger.observations = user.observations;

  await writeLedger(ledger);

  return {
    item,
    user: userStateOf(ledger),
    retention: engine.predictedRetention(item, ledger.k),
    mastery: engine.mastery(item, ledger.k),
    nextDueAt: item.nextDueAt,
  };
}

/**
 * The practice queue for a learner, plus the progress numbers.
 *
 * @param {string} userId
 * @param {{limit?: number|null, nowMs?: number}} options
 */
async function getSchedule(userId, { limit = null, nowMs = Date.now() } = {}) {
  const ledger = await readLedger(userId);
  const items = Object.values(ledger.items);
  return engine.buildSchedule(items, userStateOf(ledger), nowMs, limit);
}

/** Every stored item for a learner, newest review first. */
async function getItems(userId) {
  const ledger = await readLedger(userId);
  return Object.values(ledger.items).sort(
    (a, b) => (b.lastReviewedAt || 0) - (a.lastReviewedAt || 0)
  );
}

/** Forget a learner's history entirely. Used by tests and by a manual reset. */
async function resetLedger(userId) {
  const filePath = ledgerPath(userId);
  if (fs.existsSync(filePath)) await fsPromises.unlink(filePath);
  return { userId, cleared: true };
}

module.exports = {
  LEDGER_DIR,
  flashcardItemId,
  registerItems,
  recordReview,
  getSchedule,
  getItems,
  resetLedger,
  // Exposed for the checks; not part of the service's normal surface.
  __internals: { readLedger, writeLedger, userStateOf },
};
