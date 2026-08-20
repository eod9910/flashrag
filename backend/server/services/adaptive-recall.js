/**
 * Adaptive Recall — the canonical scheduling engine for FlashRAG.
 *
 * Implements the forgetting-curve model from
 * `agent-relay/FLASHRAG_PRODUCT_PHILOSOPHY.md` and the Adaptive Recall design:
 * review each item at the moment predicted retention falls to the target, so
 * every repetition is paid for at the point of desirable difficulty.
 *
 *     R(t) = exp(-(k / S) * t)
 *
 * Three quantities are deliberately kept separate, because collapsing them is
 * what made the previous implementation unstable:
 *
 *   k          belongs to the PERSON  - their baseline forgetting rate per day
 *   stability  belongs to the PAIR    - how well this person holds this item
 *   difficulty belongs to the ITEM    - how hard the material is intrinsically
 *
 * All time is in DAYS. Timestamps crossing the API boundary are epoch ms.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

const DEFAULTS = {
  // Baseline forgetting rate per day for a new learner. exp(-0.2) ~= 0.82,
  // i.e. about 82% retention one day after learning something new.
  k: 0.2,

  // How fast the person-level k moves per observation. Small on purpose: k is
  // a property of the learner, not of the last answer.
  learningRate: 0.05,

  // "Point of desirable difficulty" - review when recall is predicted to have
  // decayed to here. Higher means more frequent, safer, more expensive review.
  targetRetention: 0.85,

  // Stability multipliers. `stabilityGain` is not a free parameter: see
  // `equilibriumStabilityGain` below, which derives it from targetRetention so
  // the stability loop and the schedule aim at the same success rate.
  stabilityGain: null,
  lapsePenalty: 0.4,

  // Stability granted by a correct answer the first time an item is seen.
  // 1.0 day of stability puts the first real review roughly overnight.
  initialStability: 1.0,

  minStability: 0.25,
  minIntervalDays: 5 / (60 * 24), // 5 minutes
  maxIntervalDays: 365,

  // An item whose interval passes this is considered fossilized and moves to
  // background maintenance rather than active practice.
  fossilizationDays: 60,

  // The floor binds for people who forget much more slowly than the default;
  // `scripts/simulate-adaptive-recall.js` measures 0.005 holding such learners
  // near the target where 0.01 over-studied them at ~90% retention. Below about
  // 0.002 intervals stretch far enough that retention falls under the target.
  kBounds: { min: 0.005, max: 2.0 },
};

/** The difficulty an average item carries, used to normalise the gain below. */
const NOMINAL_DIFFICULTY = 0.3;

/**
 * The stability gain that makes the per-item loop agree with the schedule.
 *
 * Reviewed on time, a success multiplies stability by
 * `1 + stabilityGain * effort * resistance` and a lapse multiplies it by
 * `lapsePenalty`. Stability stops drifting when those cancel in log space:
 *
 *     p * ln(gainFactor) + (1 - p) * ln(lapsePenalty) = 0
 *
 * so the loop settles wherever that p happens to be. Choosing the gain freely
 * is therefore choosing a success rate by accident: a gain of 4.0 settles at
 * 69%, while the schedule aims for 85%. The 16-point gap does not disappear -
 * `k` integrates it, walks to its bound, and stops describing the learner.
 *
 * Solving the same equation for the gain instead pins the loop to the target,
 * and keeps the two consistent if targetRetention is ever retuned.
 */
function equilibriumStabilityGain(config) {
  const p = config.targetRetention;
  const requiredLogGain = -((1 - p) / p) * Math.log(config.lapsePenalty);
  const nominalEffort = 1 - p;
  const nominalResistance = 1 - 0.5 * NOMINAL_DIFFICULTY;
  return (Math.exp(requiredLogGain) - 1) / (nominalEffort * nominalResistance);
}

DEFAULTS.stabilityGain = equilibriumStabilityGain(DEFAULTS);

/**
 * Fresh per-item memory state.
 */
function createItemState(itemId, options = {}) {
  return {
    itemId,
    // 'rule' outranks 'token' when both are due - structural load-bearers first.
    kind: options.kind === 'rule' ? 'rule' : 'token',
    // Lower rank means higher frequency / higher priority within a kind.
    priorityRank: Number.isFinite(options.priorityRank) ? options.priorityRank : 1000,
    difficulty: clamp(options.difficulty ?? 0.3, 0, 1),
    stability: options.stability ?? 1.0,
    reps: 0,
    lapses: 0,
    streak: 0,
    lastReviewedAt: null,
    nextDueAt: null,
    fossilized: false,
  };
}

/**
 * Fresh per-user state. `k` is refined by every review the person makes.
 */
function createUserState(userId, options = {}) {
  return {
    userId,
    k: clamp(options.k ?? DEFAULTS.k, DEFAULTS.kBounds.min, DEFAULTS.kBounds.max),
    observations: 0,
    calibrated: Boolean(options.calibrated),
  };
}

/**
 * Predicted probability of recall right now, in [0, 1].
 * A never-reviewed item is treated as fully due.
 */
function predictedRetention(item, userK, nowMs = Date.now()) {
  // Absence, not falsiness: a timestamp of 0 is a time, not "never".
  if (item.lastReviewedAt == null) return 0;

  const elapsedDays = (nowMs - item.lastReviewedAt) / DAY_MS;
  if (elapsedDays <= 0) return 1;

  const stability = Math.max(item.stability, DEFAULTS.minStability);
  return Math.exp(-(userK / stability) * elapsedDays);
}

/**
 * Days until predicted retention decays to the target.
 * Inverse of the decay curve: t = -ln(target) * S / k
 */
function intervalDays(item, userK, config = DEFAULTS) {
  const stability = Math.max(item.stability, config.minStability);
  const k = clamp(userK, config.kBounds.min, config.kBounds.max);
  const raw = (-Math.log(config.targetRetention) * stability) / k;
  return clamp(raw, config.minIntervalDays, config.maxIntervalDays);
}

/**
 * Record one review and return the updated item and user state.
 *
 * Correct answers grow stability, and grow it more when the review happened at
 * low predicted retention - recall that was hard to produce is worth more than
 * recall that was already easy.
 */
function review(item, user, outcome) {
  const {
    correct,
    latencyMs = null,
    nowMs = Date.now(),
    config = DEFAULTS,
  } = outcome;

  const retentionAtReview = predictedRetention(item, user.k, nowMs);

  const nextItem = { ...item };
  const nextUser = { ...user };

  const firstSighting = item.lastReviewedAt == null;

  if (correct && firstSighting) {
    // First time through is a learning step, not a retrieval success: there was
    // no decay to survive, so it earns a fixed starting stability rather than
    // the full desirable-difficulty bonus. Otherwise one correct answer on
    // brand-new material would buy a multi-day gap.
    nextItem.stability = config.initialStability;
    nextItem.streak += 1;
  } else if (correct) {
    // Desirable difficulty: the closer the item was to being forgotten, the
    // more this successful recall is worth.
    const effort = 1 - retentionAtReview;
    const resistance = 1 - 0.5 * nextItem.difficulty;
    nextItem.stability = Math.max(
      config.minStability,
      nextItem.stability * (1 + config.stabilityGain * effort * resistance)
    );
    nextItem.streak += 1;
    nextItem.difficulty = clamp(nextItem.difficulty - 0.02, 0, 1);
  } else {
    nextItem.stability = Math.max(config.minStability, nextItem.stability * config.lapsePenalty);
    nextItem.streak = 0;
    nextItem.lapses += 1;
    nextItem.difficulty = clamp(nextItem.difficulty + 0.1, 0, 1);
  }

  nextItem.reps += 1;
  nextItem.lastReviewedAt = nowMs;
  nextItem.lastLatencyMs = latencyMs;

  const nextIntervalDays = intervalDays(nextItem, nextUser.k, config);
  nextItem.nextDueAt = nowMs + nextIntervalDays * DAY_MS;
  nextItem.fossilized = nextIntervalDays >= config.fossilizationDays && nextItem.streak >= 3;

  // Refine the person's forgetting rate. Observed retention is binary for a
  // single answer, which is noisy - but k aggregates across every item the
  // person reviews, so the noise averages out. Per-item state absorbs the rest.
  //
  // Recalled better than predicted -> the person forgets more slowly -> k falls.
  if (!firstSighting) {
    const observed = correct ? 1 : 0;
    nextUser.k = clamp(
      nextUser.k + config.learningRate * (retentionAtReview - observed),
      config.kBounds.min,
      config.kBounds.max
    );
    nextUser.observations += 1;
  }

  return { item: nextItem, user: nextUser };
}

function isDue(item, nowMs = Date.now()) {
  if (item.nextDueAt == null) return true;
  return item.nextDueAt <= nowMs;
}

/**
 * Due items in the order they should be practised.
 *
 * Priority order, per the Adaptive Recall design:
 *   1. rules before tokens - structural load-bearers first
 *   2. lower priorityRank first - high-frequency material first
 *   3. most overdue first
 *
 * Fossilized items are held back unless nothing else is due, so maintenance
 * never crowds out active learning.
 */
function selectDue(items, nowMs = Date.now(), limit = null) {
  const due = items.filter((item) => isDue(item, nowMs));

  const active = due.filter((item) => !item.fossilized);
  const maintenance = due.filter((item) => item.fossilized);

  const order = (a, b) => {
    if (a.kind !== b.kind) return a.kind === 'rule' ? -1 : 1;
    if (a.priorityRank !== b.priorityRank) return a.priorityRank - b.priorityRank;
    const aOverdue = nowMs - (a.nextDueAt ?? 0);
    const bOverdue = nowMs - (b.nextDueAt ?? 0);
    return bOverdue - aOverdue;
  };

  const queue = [...active.sort(order), ...maintenance.sort(order)];
  return limit ? queue.slice(0, limit) : queue;
}

/**
 * Mastery in [0, 1], read off the schedule rather than a raw score: an item you
 * can leave alone for the fossilization window is one you know.
 */
function mastery(item, userK, config = DEFAULTS) {
  if (item.lastReviewedAt == null) return 0;
  return clamp(intervalDays(item, userK, config) / config.fossilizationDays, 0, 1);
}

/**
 * A practice queue plus the numbers a progress view needs.
 */
function buildSchedule(items, user, nowMs = Date.now(), limit = null) {
  // The whole backlog, then the page of it to practise now. Counting only the
  // page would make a limited request report a shrinking backlog as progress.
  const due = selectDue(items, nowMs);
  const queue = limit ? due.slice(0, limit) : due;

  return {
    userId: user.userId,
    k: user.k,
    generatedAt: nowMs,
    dueCount: due.length,
    totalItems: items.length,
    fossilizedCount: items.filter((item) => item.fossilized).length,
    averageMastery: items.length
      ? items.reduce((sum, item) => sum + mastery(item, user.k), 0) / items.length
      : 0,
    queue: queue.map((item) => ({
      itemId: item.itemId,
      kind: item.kind,
      retention: predictedRetention(item, user.k, nowMs),
      mastery: mastery(item, user.k),
      dueSinceMs: item.nextDueAt ? nowMs - item.nextDueAt : null,
    })),
  };
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

module.exports = {
  DAY_MS,
  DEFAULTS,
  equilibriumStabilityGain,
  createItemState,
  createUserState,
  predictedRetention,
  intervalDays,
  review,
  isDue,
  selectDue,
  mastery,
  buildSchedule,
};
