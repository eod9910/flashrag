/**
 * Checks the competency layer: the concept graph read off real CRD files, the
 * three channels, channel gating, cross-form mastery, priority ordering, and
 * the promise that state can be rebuilt from the event log alone.
 *
 * Run: node backend/server/services/__checks__/competency-check.js
 */

const path = require('path');

const conceptGraph = require(path.resolve(__dirname, '../competency/conceptGraphService.js'));
const competency = require(path.resolve(__dirname, '../competency/competencyService.js'));
const engine = require(path.resolve(__dirname, '../adaptive-recall.js'));

const DAY = engine.DAY_MS;
const LEARNER = '__check__competency';

let failures = 0;

function check(name, passed, detail) {
  if (!passed) failures++;
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}`);
  if (!passed && detail !== undefined) console.log(`        ${detail}`);
}

(async () => {
  // --- The concept graph, from whatever CRDs actually exist ---------------

  const documentIds = await conceptGraph.listDocumentsWithGraphs();
  check('at least one document has a built CRD graph', documentIds.length > 0,
    'no CRD graphs on disk; build one from the study materials generator');

  if (documentIds.length === 0) {
    console.log('\nSkipping the rest: there is no concept graph to schedule.');
    process.exit(1);
  }

  const documentId = documentIds[0];
  const graph = await conceptGraph.loadConceptGraph(documentId);

  check('concepts load from the graph', graph.concepts.length > 0,
    `loaded ${graph.concepts.length}`);

  const ids = new Set(graph.concepts.map((c) => c.conceptId));
  check('every concept id is unique', ids.size === graph.concepts.length,
    `${graph.concepts.length} concepts, ${ids.size} distinct ids`);

  check('concept ids are namespaced by chapter',
    graph.concepts.every((c) => c.conceptId.startsWith(c.chapterId + '/')));

  check('concepts carry the statement a probe would be generated from',
    graph.concepts.every((c) => typeof c.statement === 'string'));

  // Prerequisites must be real concepts, and the relation must be symmetric:
  // if A lists B as a prerequisite, B must list A as a dependent.
  const byId = new Map(graph.concepts.map((c) => [c.conceptId, c]));
  const danglingPrereq = graph.concepts.flatMap((c) =>
    c.prerequisites.filter((p) => !byId.has(p))
  );
  check('no prerequisite points at a concept that does not exist',
    danglingPrereq.length === 0, `${danglingPrereq.length} dangling`);

  const asymmetric = graph.concepts.filter((c) =>
    c.prerequisites.some((p) => !byId.get(p).dependents.includes(c.conceptId))
  );
  check('prerequisite and dependent edges agree', asymmetric.length === 0,
    `${asymmetric.length} one-sided`);

  const withPrereqs = graph.concepts.filter((c) => c.prerequisites.length > 0);
  check('the graph has prerequisite structure to schedule against',
    withPrereqs.length > 0, `${withPrereqs.length} concepts have prerequisites`);

  // Depth must be consistent: deeper than every prerequisite beneath it.
  const badDepth = withPrereqs.filter((c) =>
    c.prerequisites.some((p) => byId.get(p).depth >= c.depth && byId.get(p).depth !== 0)
  );
  check('a concept sits deeper than its prerequisites', badDepth.length === 0,
    `${badDepth.length} inverted`);

  check('foundations exist at depth 0',
    graph.concepts.some((c) => c.depth === 0));

  // Structural weight must rank a rule above an example.
  check('rules outweigh examples structurally',
    conceptGraph.structuralWeight('Rule') > conceptGraph.structuralWeight('Example'));
  check('rules are treated as structural by the engine',
    conceptGraph.engineKind('Rule') === 'rule' && conceptGraph.engineKind('Example') === 'token');

  // --- Channels, gating, and cross-form mastery --------------------------

  await competency.reset(LEARNER);

  const concept = withPrereqs.find((c) => c.prerequisites.length > 0) || graph.concepts[0];
  const conceptId = concept.conceptId;

  let schedule = await competency.getSchedule(LEARNER, { documentId, limit: 500 });
  check('a fresh learner has every concept due on recall',
    schedule.dueCount === graph.concepts.length,
    `due ${schedule.dueCount} of ${graph.concepts.length} concepts`);
  check('only recall is offered before anything is known',
    schedule.queue.every((q) => q.channel === 'recall'));

  // An unknown channel or a form from the wrong channel must be refused.
  let rejected = 0;
  for (const bad of [
    { conceptId, channel: 'vibes', correct: true },
    { conceptId, channel: 'recall', correct: 'yes' },
    { conceptId, channel: 'recall', correct: true, questionType: 'novel_problem' },
    { channel: 'recall', correct: true },
  ]) {
    try {
      await competency.recordEvent(LEARNER, bad);
    } catch {
      rejected++;
    }
  }
  check('malformed events are refused', rejected === 4, `${rejected} of 4 refused`);

  // Understanding stays locked until recall has been demonstrated.
  check('understanding is locked before recall',
    !competency.__internals.channelUnlocked(
      conceptId, 'understanding',
      await competency.__internals.readState(LEARNER)
    ));

  // Answer recall correctly across distinct forms, spaced out so each is a real
  // review rather than a first sighting.
  let when = Date.now();
  for (const form of competency.CHANNEL_FORMS.recall) {
    await competency.recordEvent(LEARNER, {
      conceptId, channel: 'recall', correct: true,
      questionType: form, latencyMs: 900, timestamp: when,
    });
    when += 3 * DAY;
  }

  let state = await competency.__internals.readState(LEARNER);
  const recallState = state.channels[competency.itemIdFor(conceptId, 'recall')];
  check('distinct question forms are all recorded',
    recallState.formsPassed.length === competency.CHANNEL_FORMS.recall.length,
    `passed ${JSON.stringify(recallState.formsPassed)}`);

  check('understanding unlocks once recall is demonstrated',
    competency.__internals.channelUnlocked(conceptId, 'understanding', state));
  check('application is still locked, understanding being untouched',
    !competency.__internals.channelUnlocked(conceptId, 'application', state));

  // Repeating one form must not reach mastery: that is cue memorisation.
  await competency.reset(LEARNER);
  when = Date.now();
  for (let i = 0; i < 8; i++) {
    await competency.recordEvent(LEARNER, {
      conceptId, channel: 'recall', correct: true,
      questionType: 'direct_recall', latencyMs: 700, timestamp: when,
    });
    when += 5 * DAY;
  }
  state = await competency.__internals.readState(LEARNER);
  const oneForm = state.channels[competency.itemIdFor(conceptId, 'recall')];
  const oneFormMastery = competency.__internals.channelMastery(oneForm, state.k);
  const scheduledOnly = engine.mastery(oneForm, state.k);
  check('one form repeated is capped below what its schedule alone would imply',
    oneFormMastery < scheduledOnly,
    `cross-form ${oneFormMastery.toFixed(3)} vs schedule-only ${scheduledOnly.toFixed(3)}`);
  check('one form repeated eight times is not full mastery', oneFormMastery < 1);

  // --- Priority ordering -------------------------------------------------

  await competency.reset(LEARNER);
  schedule = await competency.getSchedule(LEARNER, { documentId, limit: 500 });

  const ordered = schedule.queue.every(
    (q, i) => i === 0 || schedule.queue[i - 1].priority >= q.priority
  );
  check('the queue is ordered by priority', ordered);

  // Two concepts at identical retention: the more structural one must win.
  const rules = graph.concepts.filter((c) => c.type === 'Rule').map((c) => c.conceptId);
  const examples = graph.concepts.filter((c) => c.type === 'Example').map((c) => c.conceptId);
  if (rules.length && examples.length) {
    const rulePos = schedule.queue.findIndex((q) => rules.includes(q.conceptId));
    const examplePos = schedule.queue.findIndex((q) => examples.includes(q.conceptId));
    check('a rule outranks an example when both are equally forgotten',
      rulePos >= 0 && examplePos >= 0 && rulePos < examplePos,
      `rule at ${rulePos}, example at ${examplePos}`);
  }

  check('probes are told which forms have not been used yet',
    schedule.queue.every((q) => Array.isArray(q.formsRemaining) && q.formsRemaining.length > 0));

  // --- Diagnostic decomposition -----------------------------------------

  const dependent = graph.concepts.find((c) => c.prerequisites.length > 0);
  const withWeakPrereq = (await competency.getSchedule(LEARNER, { documentId, limit: 500 }))
    .queue.find((q) => q.conceptId === dependent.conceptId);
  check('a concept with an untouched prerequisite names it',
    withWeakPrereq && withWeakPrereq.weakestPrerequisite !== null,
    JSON.stringify(withWeakPrereq?.weakestPrerequisite));

  // --- The event log is the source of truth ------------------------------

  await competency.reset(LEARNER);
  when = Date.now() - 40 * DAY;
  const written = [];
  for (const form of ['direct_recall', 'reverse_recall', 'delayed_recall']) {
    written.push(await competency.recordEvent(LEARNER, {
      conceptId, channel: 'recall', correct: true,
      questionType: form, latencyMs: 800, confidence: 0.9, timestamp: when,
    }));
    when += 6 * DAY;
  }
  await competency.recordEvent(LEARNER, {
    conceptId, channel: 'recall', correct: false,
    questionType: 'direct_recall', latencyMs: 5000, timestamp: when,
  });

  const events = await competency.readEvents(LEARNER);
  check('every event is on the log', events.length === 4, `${events.length} events`);
  check('events record what the model predicted at the time',
    events.every((e) => typeof e.predictedRetention === 'number'));
  check('events keep the fields the design asks for',
    events.every((e) =>
      'channel' in e && 'questionType' in e && 'latencyMs' in e &&
      'confidence' in e && 'hintsUsed' in e && 'explanationQuality' in e));

  const live = await competency.__internals.readState(LEARNER);
  const replayed = await competency.rebuildState(LEARNER);

  check('replaying the log reproduces k exactly', replayed.k === live.k,
    `live ${live.k}, replayed ${replayed.k}`);
  check('replaying the log reproduces every channel',
    JSON.stringify(replayed.channels) === JSON.stringify(live.channels));
  check('replay counts the same events', replayed.eventCount === live.eventCount);

  // A lapse must be visible in the state, not smoothed away.
  const afterLapse = live.channels[competency.itemIdFor(conceptId, 'recall')];
  check('a lapse is recorded against the channel', afterLapse.lapses === 1);

  // --- The matrix --------------------------------------------------------

  const matrix = await competency.getMatrix(LEARNER, { documentId });
  check('the matrix has a row per concept', matrix.rows.length === graph.concepts.length);
  check('every row reports all three channels',
    matrix.rows.every((r) => competency.CHANNELS.every((c) => c in r.channels)));

  const row = matrix.rows.find((r) => r.conceptId === conceptId);
  check('the practised concept shows recall ahead of application',
    row.channels.recall.mastery > row.channels.application.mastery,
    `recall ${row.channels.recall.mastery.toFixed(3)}, application ${row.channels.application.mastery.toFixed(3)}`);
  check('an untested channel reports zero mastery',
    row.channels.application.mastery === 0 && row.channels.application.reps === 0);

  await competency.reset(LEARNER);
  const cleared = await competency.getMatrix(LEARNER, { documentId });
  check('a reset clears state but the matrix still lists concepts',
    cleared.rows.every((r) => r.channels.recall.reps === 0) &&
      cleared.rows.length === graph.concepts.length);

  console.log(
    failures === 0
      ? `\nAll competency checks passed (${graph.concepts.length} real concepts, ${graph.chapters} chapters).`
      : `\n${failures} check(s) failed.`
  );
  process.exit(failures === 0 ? 0 : 1);
})();
