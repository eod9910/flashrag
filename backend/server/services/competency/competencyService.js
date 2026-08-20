/**
 * competencyService.js
 *
 * Multi-channel competency state, and the scheduling that reads it.
 *
 * A concept is not one thing you either know or don't. It is three abilities
 * that come apart in practice: you can recite a formula you cannot explain, and
 * explain one you cannot apply. So every concept carries three independent
 * memory states, one per channel:
 *
 *   recall         can the learner retrieve it
 *   understanding  can the learner explain why it holds
 *   application    can the learner use it on something unfamiliar
 *
 * Each channel is scheduled by the existing Adaptive Recall engine, which is
 * already a function from item state to a due date. A channel of a concept is
 * exactly such an item, so the decay math is reused rather than reimplemented:
 * `<conceptId>#<channel>` is the item id.
 *
 * Evidence is append-only. State is a projection of the event log and can be
 * rebuilt from it, which is what lets the memory model change later without
 * throwing away everything already observed about a learner.
 */

const path = require('path');
const fs = require('fs');
const fsPromises = require('fs').promises;
const logger = require('../../config/logger');
const engine = require('../adaptive-recall');
const conceptGraph = require('./conceptGraphService');

const DATA_DIR = path.resolve(__dirname, '../../../data/competency');
const EVENTS_DIR = path.join(DATA_DIR, 'events');
const STATE_DIR = path.join(DATA_DIR, 'state');

for (const dir of [EVENTS_DIR, STATE_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    logger.info(`[Competency] Created ${dir}`);
  }
}

const CHANNELS = ['recall', 'understanding', 'application'];

/**
 * Channel settings.
 *
 * `baseDifficulty` says how hard the channel is before anything is known about
 * the learner: explaining is harder than reciting, and transferring is harder
 * still.
 *
 * A channel opens once the one below it has been answered in `unlockAfterForms`
 * different question forms. The gate is breadth, not schedule length: the
 * design's progression is direct recall, then reverse recall, then explanation,
 * then transfer, and someone who can retrieve a rule two different ways is
 * ready to be asked why it holds. Gating on long intervals instead would make
 * understanding wait weeks behind recall for no pedagogical reason.
 *
 * A lapse below re-closes the channel above, so a shaky foundation is repaired
 * before anything is built on it.
 */
const CHANNEL_CONFIG = {
  recall: { baseDifficulty: 0.2, requires: null, unlockAfterForms: 0 },
  understanding: { baseDifficulty: 0.45, requires: 'recall', unlockAfterForms: 2 },
  application: { baseDifficulty: 0.7, requires: 'understanding', unlockAfterForms: 2 },
};

/**
 * Question forms that count as evidence for each channel. Mastery requires
 * success across forms, not repetition of one form, so these are the distinct
 * shapes a channel can be probed in.
 */
const CHANNEL_FORMS = {
  recall: ['direct_recall', 'reverse_recall', 'delayed_recall'],
  understanding: ['explanation', 'causal_reconstruction', 'error_correction', 'comparison'],
  application: ['standard_problem', 'novel_problem', 'transfer', 'scenario'],
};

/** How many distinct forms a channel must pass before it counts as mastered. */
const FORMS_FOR_MASTERY = 3;

function itemIdFor(conceptId, channel) {
  return `${conceptId}#${channel}`;
}

function safeName(learnerId) {
  const safe = String(learnerId || '').replace(/[^A-Za-z0-9._-]/g, '_');
  if (!safe || safe === '.' || safe === '..') throw new Error('A valid learner id is required.');
  return safe;
}

function eventsPath(learnerId) {
  return path.join(EVENTS_DIR, `${safeName(learnerId)}.jsonl`);
}

function statePath(learnerId) {
  return path.join(STATE_DIR, `${safeName(learnerId)}.json`);
}

function createChannelState(conceptId, channel, concept = {}) {
  const config = CHANNEL_CONFIG[channel];
  return {
    ...engine.createItemState(itemIdFor(conceptId, channel), {
      kind: concept.kind === 'rule' ? 'rule' : 'token',
      priorityRank: Number.isFinite(concept.depth) ? concept.depth : 1000,
      difficulty: config.baseDifficulty,
    }),
    conceptId,
    channel,
    // Which distinct question forms this channel has been passed with. Mastery
    // is invariance across form, so the set matters, not the count of answers.
    formsPassed: [],
    lastConfidence: null,
  };
}

function emptyState(learnerId) {
  return {
    learnerId,
    ...engine.createUserState(learnerId),
    channels: {},
    eventCount: 0,
  };
}

/** k and totals only, in the shape the engine expects. */
function userStateOf(state) {
  return {
    userId: state.learnerId,
    k: state.k,
    observations: state.observations,
    calibrated: state.calibrated,
  };
}

async function readState(learnerId) {
  const file = statePath(learnerId);
  try {
    if (!fs.existsSync(file)) return emptyState(learnerId);
    const parsed = JSON.parse(await fsPromises.readFile(file, 'utf8'));
    return {
      ...emptyState(learnerId),
      ...parsed,
      learnerId,
      channels: parsed.channels && typeof parsed.channels === 'object' ? parsed.channels : {},
    };
  } catch (error) {
    logger.error(`[Competency] Unreadable state for ${learnerId}, rebuilding from events:`, error);
    return rebuildState(learnerId);
  }
}

async function writeState(state) {
  const file = statePath(state.learnerId);
  const temp = `${file}.tmp`;
  await fsPromises.writeFile(temp, JSON.stringify(state, null, 2), 'utf8');
  await fsPromises.rename(temp, file);
  return state;
}

/**
 * Append one immutable record of what happened. Written before state is
 * updated: a crash between the two loses a projection that can be rebuilt, not
 * evidence that cannot.
 */
async function appendEvent(learnerId, event) {
  const record = { learnerId, ...event };
  await fsPromises.appendFile(eventsPath(learnerId), `${JSON.stringify(record)}\n`, 'utf8');
  return record;
}

async function readEvents(learnerId) {
  const file = eventsPath(learnerId);
  if (!fs.existsSync(file)) return [];
  const raw = await fsPromises.readFile(file, 'utf8');

  const events = [];
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      events.push(JSON.parse(trimmed));
    } catch {
      // A torn final line from an interrupted append: skip it rather than
      // discard the whole history.
      logger.warn(`[Competency] Skipping unparseable event line for ${learnerId}`);
    }
  }
  return events;
}

/**
 * Apply one event to a state, returning the next state. The single place where
 * an outcome changes anything, so live recording and replay cannot diverge.
 */
function applyEvent(state, event, concepts = new Map()) {
  const { conceptId, channel } = event;
  if (!CHANNELS.includes(channel)) return state;

  const next = { ...state, channels: { ...state.channels } };
  const key = itemIdFor(conceptId, channel);
  const existing = next.channels[key] || createChannelState(conceptId, channel, concepts.get(conceptId) || {});

  const { item, user } = engine.review(existing, userStateOf(next), {
    correct: Boolean(event.correct),
    latencyMs: Number.isFinite(event.latencyMs) ? event.latencyMs : null,
    nowMs: Number.isFinite(event.timestamp) ? event.timestamp : Date.now(),
  });

  const formsPassed = [...existing.formsPassed];
  if (event.correct && event.questionType && !formsPassed.includes(event.questionType)) {
    formsPassed.push(event.questionType);
  }

  next.channels[key] = {
    ...item,
    conceptId,
    channel,
    formsPassed,
    lastConfidence: Number.isFinite(event.confidence) ? event.confidence : existing.lastConfidence,
  };
  next.k = user.k;
  next.observations = user.observations;
  next.eventCount = (state.eventCount || 0) + 1;

  return next;
}

/**
 * Rebuild a learner's entire state by replaying their event log.
 *
 * This is the reason events are immutable: the decay model can be retuned, or
 * corrected, and every learner's state recomputed from the original evidence.
 */
async function rebuildState(learnerId) {
  const events = await readEvents(learnerId);
  const concepts = await conceptIndex();

  let state = emptyState(learnerId);
  for (const event of events.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))) {
    state = applyEvent(state, event, concepts);
  }
  return state;
}

let conceptCache = null;

/** Concept metadata by id, loaded once per process. */
async function conceptIndex({ refresh = false } = {}) {
  if (conceptCache && !refresh) return conceptCache;
  const concepts = await conceptGraph.loadAllConcepts();
  conceptCache = new Map(concepts.map((c) => [c.conceptId, c]));
  return conceptCache;
}

/**
 * Record an answer against one channel of one concept.
 *
 * @param {string} learnerId
 * @param {object} outcome
 * @param {string} outcome.conceptId
 * @param {string} outcome.channel        recall | understanding | application
 * @param {boolean} outcome.correct
 * @param {string} [outcome.questionType] the form used, e.g. reverse_recall
 * @param {string} [outcome.promptVariantId]
 * @param {number} [outcome.latencyMs]
 * @param {number} [outcome.confidence]
 * @param {number} [outcome.hintsUsed]
 * @param {number} [outcome.explanationQuality]
 */
async function recordEvent(learnerId, outcome) {
  const { conceptId, channel } = outcome;
  if (!conceptId) throw new Error('An event needs a conceptId.');
  if (!CHANNELS.includes(channel)) {
    throw new Error(`Channel must be one of: ${CHANNELS.join(', ')}`);
  }
  if (typeof outcome.correct !== 'boolean') {
    throw new Error('An event needs a boolean `correct`.');
  }

  const forms = CHANNEL_FORMS[channel];
  if (outcome.questionType && !forms.includes(outcome.questionType)) {
    throw new Error(`questionType "${outcome.questionType}" is not a ${channel} form (${forms.join(', ')})`);
  }

  const state = await readState(learnerId);
  const concepts = await conceptIndex();
  const key = itemIdFor(conceptId, channel);
  const before = state.channels[key];

  const event = {
    conceptId,
    channel,
    questionType: outcome.questionType || null,
    promptVariantId: outcome.promptVariantId || null,
    timestamp: Number.isFinite(outcome.timestamp) ? outcome.timestamp : Date.now(),
    // Recorded as observed, so a later model can compare its own prediction
    // against what this model believed at the time.
    predictedRetention: before ? engine.predictedRetention(before, state.k) : 0,
    correct: Boolean(outcome.correct),
    score: Number.isFinite(outcome.score) ? outcome.score : outcome.correct ? 1 : 0,
    latencyMs: Number.isFinite(outcome.latencyMs) ? outcome.latencyMs : null,
    confidence: Number.isFinite(outcome.confidence) ? outcome.confidence : null,
    hintsUsed: Number.isFinite(outcome.hintsUsed) ? outcome.hintsUsed : 0,
    explanationQuality: Number.isFinite(outcome.explanationQuality) ? outcome.explanationQuality : null,
  };

  await appendEvent(learnerId, event);
  const nextState = applyEvent(state, event, concepts);
  await writeState(nextState);

  const channelState = nextState.channels[key];
  return {
    event,
    channel: channelState,
    mastery: channelMastery(channelState, nextState.k),
    nextDueAt: channelState.nextDueAt,
    k: nextState.k,
  };
}

/**
 * Mastery of one channel: how far its schedule has stretched, held back until
 * the learner has succeeded in several different question forms. Answering the
 * same prompt correctly ten times is cue memorisation, and must not read as
 * mastery.
 */
function channelMastery(channelState, userK) {
  if (!channelState) return 0;
  const scheduled = engine.mastery(channelState, userK);
  const breadth = Math.min(channelState.formsPassed.length / FORMS_FOR_MASTERY, 1);
  return scheduled * breadth;
}

/** Whether a channel is worth testing yet, given progress on the one below it. */
function channelUnlocked(conceptId, channel, state) {
  const config = CHANNEL_CONFIG[channel];
  if (!config.requires) return true;

  const below = state.channels[itemIdFor(conceptId, config.requires)];
  if (!below) return false;
  // A current lapse below closes this channel until the foundation is repaired.
  if (below.streak < 1) return false;
  return below.formsPassed.length >= config.unlockAfterForms;
}

/**
 * The competency matrix: one row per concept, one column per channel.
 */
async function getMatrix(learnerId, { documentId = null } = {}) {
  const state = await readState(learnerId);
  const concepts = documentId
    ? (await conceptGraph.loadConceptGraph(documentId)).concepts
    : [...(await conceptIndex()).values()];

  const rows = concepts.map((concept) => {
    const channels = {};
    for (const channel of CHANNELS) {
      const channelState = state.channels[itemIdFor(concept.conceptId, channel)];
      channels[channel] = {
        mastery: channelMastery(channelState, state.k),
        retention: channelState ? engine.predictedRetention(channelState, state.k) : 0,
        reps: channelState?.reps || 0,
        lapses: channelState?.lapses || 0,
        formsPassed: channelState?.formsPassed || [],
        unlocked: channelUnlocked(concept.conceptId, channel, state),
        nextDueAt: channelState?.nextDueAt ?? null,
      };
    }
    return {
      conceptId: concept.conceptId,
      label: concept.label,
      type: concept.type,
      chapterTitle: concept.chapterTitle,
      depth: concept.depth,
      prerequisites: concept.prerequisites,
      channels,
    };
  });

  return { learnerId, k: state.k, totalConcepts: rows.length, rows };
}

/**
 * Priority for one due channel.
 *
 * Combines the factors the design calls for: how close to forgotten it is, how
 * load-bearing the concept is, how weak this channel is, and how much else
 * depends on it. Multiplicative, so a foundation slipping outranks a peripheral
 * detail at the same retention.
 */
function priorityOf(concept, channelState, state, nowMs) {
  const retention = engine.predictedRetention(channelState, state.k, nowMs);
  const decayUrgency = 1 - retention;
  const weakness = 1 - channelMastery(channelState, state.k);
  // Something many concepts rest on is worth repairing before a leaf.
  const load = 1 + Math.min(concept.dependents?.length || 0, 5) / 5;
  return decayUrgency * concept.structuralWeight * weakness * load;
}

/**
 * What the learner should be tested on next, and in which channel.
 *
 * A channel appears only when it is due and unlocked. Concepts whose
 * prerequisites are themselves weak are reported with that prerequisite named,
 * so the tutor can drop down a level instead of hammering the failing concept.
 */
async function getSchedule(learnerId, { documentId = null, limit = 20, nowMs = Date.now() } = {}) {
  const state = await readState(learnerId);
  const concepts = documentId
    ? (await conceptGraph.loadConceptGraph(documentId)).concepts
    : [...(await conceptIndex()).values()];
  const byId = new Map(concepts.map((c) => [c.conceptId, c]));

  const candidates = [];

  for (const concept of concepts) {
    for (const channel of CHANNELS) {
      if (!channelUnlocked(concept.conceptId, channel, state)) continue;

      const key = itemIdFor(concept.conceptId, channel);
      const channelState = state.channels[key] || createChannelState(concept.conceptId, channel, concept);
      if (!engine.isDue(channelState, nowMs)) continue;

      candidates.push({
        conceptId: concept.conceptId,
        label: concept.label,
        type: concept.type,
        statement: concept.statement,
        channel,
        priority: priorityOf(concept, channelState, state, nowMs),
        retention: engine.predictedRetention(channelState, state.k, nowMs),
        mastery: channelMastery(channelState, state.k),
        formsPassed: channelState.formsPassed,
        // Forms not yet passed are what a probe should be drawn from, so the
        // same cue is not reused once it has already been answered.
        formsRemaining: CHANNEL_FORMS[channel].filter((f) => !channelState.formsPassed.includes(f)),
        weakestPrerequisite: weakestPrerequisite(concept, state, byId),
      });
    }
  }

  candidates.sort((a, b) => b.priority - a.priority);

  return {
    learnerId,
    k: state.k,
    generatedAt: nowMs,
    dueCount: candidates.length,
    totalConcepts: concepts.length,
    queue: candidates.slice(0, limit),
  };
}

/**
 * The prerequisite in worst shape, if it is weak enough to be the real problem.
 * Failure on an advanced concept often originates below it, and this is what
 * makes that visible instead of guessing.
 */
function weakestPrerequisite(concept, state, byId) {
  let worst = null;

  for (const prereqId of concept.prerequisites || []) {
    const prereq = byId.get(prereqId);
    if (!prereq) continue;

    const recall = state.channels[itemIdFor(prereqId, 'recall')];
    const mastery = channelMastery(recall, state.k);
    if (mastery >= 0.4) continue;
    if (!worst || mastery < worst.mastery) {
      worst = { conceptId: prereqId, label: prereq.label, mastery };
    }
  }
  return worst;
}

/** Discard a learner's state and evidence. Used by checks and a manual reset. */
async function reset(learnerId) {
  for (const file of [statePath(learnerId), eventsPath(learnerId)]) {
    if (fs.existsSync(file)) await fsPromises.unlink(file);
  }
  return { learnerId, cleared: true };
}

module.exports = {
  CHANNELS,
  CHANNEL_CONFIG,
  CHANNEL_FORMS,
  FORMS_FOR_MASTERY,
  DATA_DIR,
  itemIdFor,
  recordEvent,
  getMatrix,
  getSchedule,
  rebuildState,
  readEvents,
  reset,
  __internals: {
    readState,
    writeState,
    applyEvent,
    channelMastery,
    channelUnlocked,
    priorityOf,
    conceptIndex,
    createChannelState,
  },
};
