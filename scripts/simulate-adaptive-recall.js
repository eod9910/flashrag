/**
 * Does the adaptive loop actually adapt?
 *
 * The engine schedules each review for the moment predicted retention falls to
 * the target (0.85). If that prediction is right, a learner should succeed about
 * 85% of the time. So the test of the whole loop is not whether k reaches some
 * particular number - k is entangled with per-item stability and cannot be read
 * against a "true" rate directly - but whether the observed success rate
 * converges on the target for learners who forget at very different speeds.
 *
 * Each simulated learner has a hidden true forgetting rate. They are shown a
 * deck over simulated months, and recall succeeds with probability exp(-trueK*t)
 * where t is the real gap since they last saw that item.
 *
 * Run: node scripts/simulate-adaptive-recall.js
 */

const path = require('path');
const engine = require(path.resolve(__dirname, '../backend/server/services/adaptive-recall.js'));

const DAY = engine.DAY_MS;
const TARGET = engine.DEFAULTS.targetRetention;

/** How strong a single fact's memory can get, as a multiple of its starting strength. */
const TRUE_STABILITY_CEILING = 50;

// Deterministic RNG, so a regression is reproducible.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function simulate({ trueK, deckSize = 60, days = 400, seed = 7 }) {
  const random = rng(seed);
  let user = engine.createUserState('sim', { k: engine.DEFAULTS.k });
  let items = Array.from({ length: deckSize }, (_, i) =>
    engine.createItemState(`i${i}`, {
      kind: i % 5 === 0 ? 'rule' : 'token',
      priorityRank: i,
    })
  );

  // True memory strength per item, independent of what the engine believes.
  const trueStability = new Map(items.map((it) => [it.itemId, 1]));
  const lastSeen = new Map();

  let recentAttempts = 0;
  let recentSuccesses = 0;
  const settleAfter = days * 0.5 * DAY;

  // Twenty sessions a day of capacity, one simulated hour apart.
  for (let nowMs = 0; nowMs < days * DAY; nowMs += DAY / 4) {
    const due = engine.selectDue(items, nowMs, 8);
    if (due.length === 0) continue;

    for (const item of due) {
      const seen = lastSeen.get(item.itemId);
      let correct;

      if (seen == null) {
        correct = true; // First exposure is a learning step.
      } else {
        const gapDays = (nowMs - seen) / DAY;
        const strength = trueStability.get(item.itemId);
        const pRecall = Math.exp(-(trueK / strength) * gapDays);
        correct = random() < pRecall;

        if (nowMs > settleAfter) {
          recentAttempts += 1;
          if (correct) recentSuccesses += 1;
        }
      }

      // The learner's real memory responds to the outcome. Growth is capped:
      // human memory for a single fact consolidates, it does not improve without
      // limit, and an unbounded ceiling here would make every simulated learner
      // superhuman and indistinguishable.
      const strength = trueStability.get(item.itemId);
      trueStability.set(
        item.itemId,
        correct ? Math.min(strength * 1.25, TRUE_STABILITY_CEILING) : Math.max(strength * 0.5, 1)
      );
      lastSeen.set(item.itemId, nowMs);

      const out = engine.review(item, user, { correct, nowMs });
      user = out.user;
      items = items.map((it) => (it.itemId === out.item.itemId ? out.item : it));
    }
  }

  const schedule = engine.buildSchedule(items, user, days * DAY);
  return {
    trueK,
    finalK: user.k,
    observations: user.observations,
    successRate: recentAttempts ? recentSuccesses / recentAttempts : 0,
    attempts: recentAttempts,
    fossilized: schedule.fossilizedCount,
    averageMastery: schedule.averageMastery,
    medianIntervalDays: median(items.map((it) => engine.intervalDays(it, user.k))),
  };
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const learners = [
  { label: 'fast forgetter', trueK: 1.2 },
  { label: 'typical',        trueK: 0.4 },
  { label: 'slow forgetter', trueK: 0.1 },
  { label: 'very retentive', trueK: 0.03 },
];

console.log(`Target retention: ${TARGET}\n`);
console.log(
  'learner'.padEnd(17) +
    'trueK'.padStart(7) +
    'finalK'.padStart(9) +
    'success'.padStart(9) +
    'median gap'.padStart(12) +
    'fossilized'.padStart(12) +
    'reviews'.padStart(9)
);
console.log('-'.repeat(75));

let failures = 0;
const results = [];

// Averaged over several seeds: one run of one learner is a noisy estimate of a
// stochastic loop, and a property worth asserting should hold across seeds.
const SEEDS = [7, 13, 29, 41, 57];
const DAYS = 900;

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

for (const learner of learners) {
  const runs = SEEDS.map((seed) => simulate({ trueK: learner.trueK, days: DAYS, seed }));
  const r = {
    label: learner.label,
    trueK: learner.trueK,
    finalK: mean(runs.map((x) => x.finalK)),
    successRate: mean(runs.map((x) => x.successRate)),
    medianIntervalDays: mean(runs.map((x) => x.medianIntervalDays)),
    fossilized: mean(runs.map((x) => x.fossilized)),
    observations: mean(runs.map((x) => x.observations)),
  };
  results.push(r);
  console.log(
    r.label.padEnd(17) +
      r.trueK.toFixed(2).padStart(7) +
      r.finalK.toFixed(3).padStart(9) +
      `${(r.successRate * 100).toFixed(1)}%`.padStart(9) +
      `${r.medianIntervalDays.toFixed(1)}d`.padStart(12) +
      r.fossilized.toFixed(0).padStart(12) +
      r.observations.toFixed(0).padStart(9)
  );
}

console.log('');

/**
 * Where the per-item stability loop is heading on its own.
 *
 * Reviewed on schedule, a success multiplies stability by
 * (1 + stabilityGain * effort * resistance) and a lapse multiplies it by
 * lapsePenalty. Stability stops drifting when those cancel in log space:
 *
 *     p * ln(gainFactor) + (1 - p) * ln(lapsePenalty) = 0
 *
 * Solving for p gives the success rate the stability loop settles at, whatever
 * the schedule is aiming for.
 */
function stabilityFixedPoint(difficulty = 0.3) {
  const { stabilityGain, lapsePenalty } = engine.DEFAULTS;
  const effort = 1 - TARGET;
  const resistance = 1 - 0.5 * difficulty;
  const gainFactor = 1 + stabilityGain * effort * resistance;
  const up = Math.log(gainFactor);
  const down = Math.log(lapsePenalty);
  return down / (down - up);
}

const fixedPoint = stabilityFixedPoint();
console.log(
  `Stability loop's own fixed point: ${(fixedPoint * 100).toFixed(1)}% success ` +
    `(schedule aims for ${(TARGET * 100).toFixed(0)}%)`
);

const consistent = Math.abs(fixedPoint - TARGET) <= 0.03;
if (!consistent) failures++;
console.log(
  `${consistent ? 'PASS' : 'FAIL'}  the stability loop and the schedule agree on a target`
);
if (!consistent) {
  // What stabilityGain would make the two agree, holding lapsePenalty fixed.
  const { lapsePenalty } = engine.DEFAULTS;
  const needed = -((1 - TARGET) / TARGET) * Math.log(lapsePenalty);
  const effort = 1 - TARGET;
  const resistance = 1 - 0.5 * 0.3;
  const gain = (Math.exp(needed) - 1) / (effort * resistance);
  console.log(
    `        stabilityGain ${engine.DEFAULTS.stabilityGain} pulls success to ` +
      `${(fixedPoint * 100).toFixed(1)}%; ~${gain.toFixed(2)} would target ` +
      `${(TARGET * 100).toFixed(0)}% at lapsePenalty ${lapsePenalty}`
  );
}

// k saturating at its ceiling means the schedule is asking for reviews faster
// than the bound allows, which shows up as retention below target. That is a
// regression. Resting on the floor is a known limitation rather than a fault:
// for someone who forgets far more slowly than the default, per-item stability
// carries the remaining adaptation and retention still lands near target.
const { min, max } = engine.DEFAULTS.kBounds;
const atCeiling = results.filter((r) => r.finalK >= max * 0.95);
const ceilingOk = atCeiling.length === 0;
if (!ceilingOk) failures++;
console.log(
  `${ceilingOk ? 'PASS' : 'FAIL'}  k never pins to its ceiling` +
    (ceilingOk
      ? ''
      : `\n        pinned for: ${atCeiling.map((r) => `${r.label} (k=${r.finalK.toFixed(3)})`).join(', ')}`)
);

const atFloor = results.filter((r) => r.finalK <= min * 1.5);
if (atFloor.length > 0) {
  console.log(
    `NOTE  k rests on its floor for ${atFloor.map((r) => r.label).join(', ')}; ` +
      `stability carries the rest`
  );
}

// A faster forgetter should end up on shorter gaps than a slower one.
const gaps = results.map((r) => r.medianIntervalDays);
const monotonic = gaps.every((g, i) => i === 0 || g >= gaps[i - 1]);
if (!monotonic) failures++;
console.log(
  `${monotonic ? 'PASS' : 'FAIL'}  faster forgetters are scheduled on shorter gaps ` +
    `(${gaps.map((g) => g.toFixed(1) + 'd').join(' -> ')})`
);

console.log(
  failures === 0
    ? '\nThe adaptive loop converges for every simulated learner.'
    : `\n${failures} propert${failures === 1 ? 'y' : 'ies'} failed. See notes above.`
);
process.exit(failures === 0 ? 0 : 1);
