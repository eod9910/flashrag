/**
 * Checks the Adaptive Recall engine against the formulas it is specified by,
 * and the ledger against the promise that review history survives a restart.
 *
 * Run: node backend/server/services/__checks__/adaptive-recall-check.js
 */

const path = require('path');
const fs = require('fs');

const engine = require(path.resolve(__dirname, '../adaptive-recall.js'));
const ledger = require(path.resolve(__dirname, '../adaptiveRecallLedgerService.js'));

const DAY = engine.DAY_MS;
const TEST_USER = '__check__adaptive_recall';

let failures = 0;

function check(name, passed, detail) {
  if (!passed) failures++;
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}`);
  if (!passed && detail !== undefined) console.log(`        ${detail}`);
}

function close(a, b, tolerance = 1e-9) {
  return Math.abs(a - b) <= tolerance;
}

// --- The decay function: R(t) = exp(-(k / S) * t) -------------------------

{
  const k = 0.2;
  const item = { ...engine.createItemState('x'), stability: 1, lastReviewedAt: 0 };

  const oneDay = engine.predictedRetention(item, k, DAY);
  check(
    'retention after 1 day at k=0.2, S=1 equals exp(-0.2)',
    close(oneDay, Math.exp(-0.2), 1e-12),
    `got ${oneDay}, expected ${Math.exp(-0.2)}`
  );

  const tenDays = engine.predictedRetention(item, k, 10 * DAY);
  check(
    'retention decays exponentially, not linearly',
    close(tenDays, Math.exp(-2), 1e-12),
    `got ${tenDays}, expected ${Math.exp(-2)}`
  );

  check('an unreviewed item is fully due', engine.predictedRetention(engine.createItemState('new'), k) === 0);

  // Higher stability must slow decay for the same person.
  const stable = { ...item, stability: 4 };
  check(
    'higher stability slows decay at the same k',
    engine.predictedRetention(stable, k, 10 * DAY) > tenDays
  );
}

// --- The interval: t = -ln(target) * S / k --------------------------------

{
  const k = 0.2;
  const item = { ...engine.createItemState('x'), stability: 1 };
  const expected = (-Math.log(engine.DEFAULTS.targetRetention) * 1) / k;
  const actual = engine.intervalDays(item, k);
  check(
    'interval is the inverse of the curve at the 0.85 threshold',
    close(actual, expected, 1e-12),
    `got ${actual}, expected ${expected}`
  );

  // Reviewing at exactly the scheduled time should land on the target.
  const scheduled = { ...item, lastReviewedAt: 0 };
  const retentionAtDue = engine.predictedRetention(scheduled, k, actual * DAY);
  check(
    'retention at the scheduled moment equals the target',
    close(retentionAtDue, engine.DEFAULTS.targetRetention, 1e-9),
    `got ${retentionAtDue}`
  );

  check(
    'a faster forgetter is scheduled sooner',
    engine.intervalDays(item, 0.8) < engine.intervalDays(item, 0.1)
  );
}

// --- k adjustment: k = k + alpha * (R_pred - R_obs) ----------------------

{
  const alpha = engine.DEFAULTS.learningRate;

  // An item reviewed long after it was due: predicted retention is low.
  const item = { ...engine.createItemState('x'), stability: 1, lastReviewedAt: 0, reps: 1 };
  const user = engine.createUserState('u', { k: 0.2 });
  const nowMs = 10 * DAY;
  const predicted = engine.predictedRetention(item, user.k, nowMs);

  const correct = engine.review(item, user, { correct: true, nowMs });
  check(
    'recalling better than predicted lowers k by alpha * (R_pred - 1)',
    close(correct.user.k, 0.2 + alpha * (predicted - 1), 1e-12),
    `got ${correct.user.k}`
  );
  check('k falls when the learner outperforms the model', correct.user.k < 0.2);

  const wrong = engine.review(item, user, { correct: false, nowMs });
  check(
    'forgetting faster than predicted raises k by alpha * R_pred',
    close(wrong.user.k, 0.2 + alpha * predicted, 1e-12),
    `got ${wrong.user.k}`
  );
  check('k rises when the learner underperforms the model', wrong.user.k > 0.2);

  // k must stay inside its bounds no matter how one-sided the evidence.
  let punished = engine.createUserState('u', { k: 0.2 });
  let punishedItem = item;
  for (let i = 0; i < 500; i++) {
    const out = engine.review(punishedItem, punished, { correct: false, nowMs: (i + 2) * DAY });
    punished = out.user;
    punishedItem = out.item;
  }
  check(
    'k is bounded above',
    punished.k <= engine.DEFAULTS.kBounds.max,
    `k reached ${punished.k}`
  );

  // A first sighting is a learning step, so it must not move k.
  const fresh = engine.createItemState('brand-new');
  const afterFirst = engine.review(fresh, engine.createUserState('u', { k: 0.2 }), { correct: true });
  check('a first sighting does not move k', afterFirst.user.k === 0.2, `k became ${afterFirst.user.k}`);
  check(
    'a first correct answer earns the fixed initial stability',
    afterFirst.item.stability === engine.DEFAULTS.initialStability
  );
}

// --- Desirable difficulty and lapses ------------------------------------

{
  const user = engine.createUserState('u', { k: 0.2 });
  const base = { ...engine.createItemState('x'), stability: 1, lastReviewedAt: 0, reps: 1 };

  // Recall that was hard to produce should be worth more than easy recall.
  const easy = engine.review(base, user, { correct: true, nowMs: 0.5 * DAY });
  const hard = engine.review(base, user, { correct: true, nowMs: 12 * DAY });
  check(
    'recall at low retention grows stability more than easy recall',
    hard.item.stability > easy.item.stability,
    `hard ${hard.item.stability} vs easy ${easy.item.stability}`
  );

  const lapsed = engine.review({ ...base, stability: 8 }, user, { correct: false, nowMs: DAY });
  check(
    'a lapse cuts stability by the lapse penalty',
    close(lapsed.item.stability, 8 * engine.DEFAULTS.lapsePenalty, 1e-12),
    `got ${lapsed.item.stability}`
  );
  check('a lapse resets the streak and counts a lapse',
    lapsed.item.streak === 0 && lapsed.item.lapses === 1);
  check('a lapse makes the item harder', lapsed.item.difficulty > base.difficulty);
}

// --- Queue priority: rules, then frequency rank, then most overdue ------

{
  const overdue = (id, extra) => ({
    ...engine.createItemState(id, extra),
    lastReviewedAt: 0,
    nextDueAt: 1,
  });

  const items = [
    overdue('token-common', { kind: 'token', priorityRank: 1 }),
    overdue('rule-rare', { kind: 'rule', priorityRank: 900 }),
    overdue('token-rare', { kind: 'token', priorityRank: 900 }),
    overdue('rule-common', { kind: 'rule', priorityRank: 1 }),
  ];

  const order = engine.selectDue(items, DAY).map((i) => i.itemId);
  check(
    'rules outrank tokens, and high frequency outranks low within a kind',
    JSON.stringify(order) === JSON.stringify(['rule-common', 'rule-rare', 'token-common', 'token-rare']),
    `got ${JSON.stringify(order)}`
  );

  // Fossilized items wait behind active ones.
  const withFossil = [
    { ...overdue('fossil', { kind: 'rule', priorityRank: 1 }), fossilized: true },
    overdue('active', { kind: 'token', priorityRank: 999 }),
  ];
  const fossilOrder = engine.selectDue(withFossil, DAY).map((i) => i.itemId);
  check(
    'background maintenance never crowds out active practice',
    JSON.stringify(fossilOrder) === JSON.stringify(['active', 'fossil']),
    `got ${JSON.stringify(fossilOrder)}`
  );

  check(
    'an item due in the future is not queued',
    engine.selectDue([{ ...engine.createItemState('later'), lastReviewedAt: 0, nextDueAt: 5 * DAY }], DAY).length === 0
  );

  // A limited request is a page of the backlog, not a smaller backlog.
  const many = Array.from({ length: 12 }, (_, i) => overdue(`i${i}`, { priorityRank: i }));
  const paged = engine.buildSchedule(many, engine.createUserState('u'), DAY, 5);
  check('a limit pages the queue without understating what is due',
    paged.queue.length === 5 && paged.dueCount === 12,
    `queue ${paged.queue.length}, dueCount ${paged.dueCount}`);
}

// --- The ledger: history has to survive ---------------------------------

(async () => {
  await ledger.resetLedger(TEST_USER);

  const itemId = ledger.flashcardItemId('doc-1', 'What is virtu?');
  check(
    'a flashcard id is stable across calls',
    itemId === ledger.flashcardItemId('doc-1', 'What is virtu?')
  );
  check(
    'whitespace differences do not create a different item',
    itemId === ledger.flashcardItemId('doc-1', '  What   is virtu?  ')
  );
  check(
    'the same question in a different document is a different item',
    itemId !== ledger.flashcardItemId('doc-2', 'What is virtu?')
  );

  const empty = await ledger.getSchedule(TEST_USER);
  check('a new learner starts at the default k', empty.k === engine.DEFAULTS.k);
  check('a new learner has nothing due', empty.dueCount === 0 && empty.totalItems === 0);

  await ledger.registerItems(TEST_USER, [
    { itemId, kind: 'rule', priorityRank: 1 },
    { itemId: 'card:other', kind: 'token', priorityRank: 50 },
  ]);
  const registered = await ledger.getSchedule(TEST_USER);
  check('registered items are known', registered.totalItems === 2);
  check('never-reviewed items are due immediately', registered.dueCount === 2);

  // Registering again must not wipe progress.
  const first = await ledger.recordReview(TEST_USER, itemId, { correct: true, latencyMs: 240 });
  check('a review is persisted with its schedule', first.item.reps === 1 && first.item.nextDueAt > Date.now());
  check('latency is retained', first.item.lastLatencyMs === 240);

  await ledger.registerItems(TEST_USER, [{ itemId, kind: 'rule', priorityRank: 1 }]);
  const afterReregister = await ledger.getItems(TEST_USER);
  const preserved = afterReregister.find((i) => i.itemId === itemId);
  check('re-registering a deck does not reset an item', preserved.reps === 1);

  // A second, later review must move k, because it is no longer a first sighting.
  const before = (await ledger.getSchedule(TEST_USER)).k;
  await ledger.recordReview(TEST_USER, itemId, {
    correct: true,
    nowMs: Date.now() + 30 * DAY,
  });
  const after = (await ledger.getSchedule(TEST_USER)).k;
  check('k is refined by a real review and persisted', after !== before, `k stayed at ${after}`);

  // Reading fresh from disk proves it survived, which is the whole point.
  const reread = await ledger.getSchedule(TEST_USER);
  check('the ledger survives being read back from disk', reread.k === after);
  check('a reviewed item is no longer due', reread.dueCount === 1);

  const unregistered = await ledger.recordReview(TEST_USER, 'card:never-declared', { correct: false });
  check('answering an undeclared item registers it', unregistered.item.reps === 1);

  await ledger.resetLedger(TEST_USER);
  const cleared = await ledger.getSchedule(TEST_USER);
  check('a reset forgets everything', cleared.totalItems === 0);
  check(
    'the ledger file is gone after a reset',
    !fs.existsSync(path.join(ledger.LEDGER_DIR, `${TEST_USER}.json`))
  );

  // Rejections.
  let rejected = false;
  try {
    await ledger.recordReview(TEST_USER, itemId, {});
  } catch {
    rejected = true;
  }
  check('a review without an outcome is rejected', rejected);

  // A hostile user id must not be able to write outside the ledger directory.
  // It is neutralised rather than refused, so check where the file landed.
  await ledger.recordReview('../escape', itemId, { correct: true });
  const escaped = fs.existsSync(path.resolve(ledger.LEDGER_DIR, '../escape.json'));
  const contained = fs
    .readdirSync(ledger.LEDGER_DIR)
    .some((name) => name.includes('escape'));
  check('a traversal attempt cannot write outside the ledger directory', !escaped);
  check('a traversal attempt is confined to the ledger directory', contained);
  await ledger.resetLedger('../escape');

  console.log(
    failures === 0
      ? '\nAll adaptive recall checks passed.'
      : `\n${failures} check(s) failed.`
  );
  process.exit(failures === 0 ? 0 : 1);
})();
