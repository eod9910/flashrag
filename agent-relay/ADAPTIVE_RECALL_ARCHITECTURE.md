# The Model-First Learning Architecture

Structural mastery via generative engines and biological optimization.

This is the source specification for FlashRAG's Adaptive Recall system. It is the
design the engine in `backend/server/services/adaptive-recall.js` is built
against, and the reference for judging whether that engine is correct.

---

## I. Core Philosophy: Structure -> Leverage -> Instances

Traditional education is *instance-first*: memorizing disconnected facts and
examples. This system is **model-first**.

- **The Model (the gift).** Students are given the blueprint of a subject up
  front. They do not discover it; they are equipped with it as a tool.
- **Invariants (the load-bearers).** The high-frequency tokens that carry the
  most communicative or logical load — the Pareto 5,000 words in a language, the
  fundamental constants in physics.
- **Constraints (the rules).** The fixed laws that govern how the model behaves:
  grammar, `F = ma`, human nature.
- **The Parser.** Once model and rules are internalized, the student has an
  internal engine that generates infinite new instances — sentences, solutions,
  political predictions.

## II. The Biological Engine: Adaptive Recall

The system ignores grades and assignments in favor of neural installation. It
treats the brain as constrained hardware with a measurable decay rate.

### Memory decay function

    R(t) = R₀ · e^(−k·t)

- `R(t)` — retention at time `t`
- `R₀` — initial retention, normalized to 1
- `k` — the forgetting rate constant, unique per learner, adjusted continuously
- `t` — time since the material was last reviewed

### Dynamic k adjustment

1. **Initial calibration.** Start from a default `k` (e.g. `k = 0.2`) and test
   at predefined intervals to measure retention.
2. **Evaluate retention.** Observed retention is
   `R_obs = correct answers / total questions`.
3. **Compare against prediction.** Compute `R_pred = R₀ · e^(−k·t)` and compare
   with `R_obs`.
4. **Update k.**

       k = k + α · (R_pred − R_obs)

   If `R_obs > R_pred` the learner retains better than expected and `k` falls,
   lengthening intervals. If `R_obs < R_pred`, `k` rises and reviews come
   sooner. The learning rate `α` controls how aggressively `k` moves: small
   values change gradually, large values adapt fast.

### The review interval

Reviews are scheduled at the point of desirable difficulty:

    T_next = −ln(R_threshold) / k

where `R_threshold` is typically 0.85, i.e. 85% predicted retention.

## III. The Pedagogy of Mastery

Mastery is not 100% knowledge; it is self-sustaining competency.

- **Brute force is fuel.** High-load invariants must be hard-coded through rote
  memorization. There is no shortcut to caching the data the Parser needs.
- **Hierarchy of learning.** Brute-force the high-frequency irregular giants
  first; then the sub-models that unlock clusters; then the universal rules that
  unlock the masses.
- **Minimum Viable Competency (MVC).** For languages, roughly 1,250 words plus
  the core tense machinery, at about six months. At that point the island is
  large enough to survive the sea of real-world input.

## IV. Retrieval-Augmented Generation

The RAG layer is the central store and retrieval mechanism for lesson plans,
student progress, and AI evaluations.

- **Dynamic lesson plans.** Generated plans are stored and referenced during
  sessions to keep progression coherent.
- **Student work.** Written answers and drawings are stored and used to track
  progress and refine later lessons.
- **AI internal monologue.** The tutor logs its own evaluations of strengths and
  weaknesses for future reference.
- **Personalized retrieval.** At session start the tutor retrieves prior work,
  evaluations, and plans, so teaching continues rather than restarts.

## V. Continuous Micro-Testing

Frequent, low-stakes tests replace high-stakes exams. Students advance to the
next block only after demonstrating understanding of the current one. The system
monitors performance continuously, identifies difficulty quickly, and adapts the
curriculum in real time with targeted remediation and alternative explanations.

Consequences of this design:

- Mastery is prioritized over grading metrics.
- Each learner progresses at their own pace.
- High-stakes testing, and its anxiety, is eliminated.
- Feedback is continuous, supporting iterative improvement.
- The approach scales to a wide and diverse learner population.

## VI. The Universal Application

The code of the learning engine is identical regardless of subject. Only the
data layer changes.

| | Language (Spanish) | Physics (Kinematics) | Political Science (Machiavelli) |
|---|---|---|---|
| **The Model** | Generative grammar | Conservation of energy, laws of motion | Realpolitik: power as zero-sum |
| **The Invariants** | High-frequency vocabulary | Fundamental constants (`g`, `c`, mass) | Fixed human traits (self-interest, fickleness) |
| **The Constraints** | Verb conjugation matrix | Mathematical formulas (`F = ma`) | Historical realities, finite resources |
| **The Pulse** | Recall a high-load connector | Identify a formula at the point of decay | Recall a core principle of *virtù* |
| **The Prediction** | Generate a sentence for a new thought | Calculate a new projectile's landing spot | Predict how a Prince should answer a coup |

Every subject runs the same four functions: map the model, cache the invariants,
pulse the decay, test the parser.

## VII. Developer Specs for the Decay Engine

The core is a priority queue handling decay pulses.

1. **Structural load-bearers first.** If a rule and a token are both decaying,
   the rule is pulsed first.
2. **Frequency rank.** High-Pareto tokens are pulsed before low-Pareto tokens.
3. **Stability threshold.** Once an item holds above 95% stability across a
   30-day window, it moves from active grind to background maintenance.

### MVC graduation

The app must recognize the tipping point.

- **Language.** 1,250 words and the three core verb engines locked, at
  sub-300ms retrieval latency.
- **Physics.** The ten fundamental rules locked, and 90% of basic motion
  scenarios solved without looking up a formula.
- **The exit.** The UI changes: the grind shrinks to a corner and a
  discovery/immersion mode opens.

The developer mantra: *we don't build content, we build a neural deployment
system for models.*

---

## VIII. Initial Calibration Protocol

Objective: determine the learner's forgetting rate constant `k` and baseline
stability `R₀` in a clean-data environment, before any subject matter begins.

### The nonsense token set

To keep the measurement unpolluted by prior knowledge, calibration uses
synthetic invariants.

- 20 distinct, phonetically simple nonsense words (e.g. *Vorp*, *Pelk*, *Glim*,
  *Skrat*).
- Each token maps to one simple, concrete image (*Vorp* = apple).
- The goal is to measure raw encoding and decay speed, not language ability.

### Phase A — acquisition

The learner is shown the 20 tokens and must identify them correctly three times
in a row. The system records time-to-acquisition — how many repetitions it took
to load the initial cache — which sets the initial `R₀`.

### Phase B — decay sensing

Passive pulses fire at logarithmic intervals to map the slope of the curve:

| Pulse | Time after acquisition |
|---|---|
| 1 | 30 minutes |
| 2 | 4 hours |
| 3 | 12 hours |
| 4 | 24 hours |

If the learner passes pulses 1 and 2 but fails pulse 3, the system has located
the drop-off point. Fitting the four observations to `R(t) = e^(−k·t)` yields a
candidate `k` for this learner.

### Phase C — the model-first multiplier

The candidate `k` is applied to real subject matter:

    T_next = −ln(R_threshold) / k

with `R_threshold` at the point of desirable difficulty, usually 0.85. The system
now knows exactly when to pulse this person's first hundred items.

## IX. The Maintenance Algorithm

Calibration never stops. Every interaction during the grind feeds the loop:

1. **Predict** `R_pred` at time `T`.
2. **Observe** `R_obs` — success, failure, and latency.
3. **Correct.** If `R_obs > R_pred`, decrease `k` and extend intervals. If
   `R_obs < R_pred`, increase `k` and shorten them.
4. **Lock.** Once `k` for an invariant stays below the fossilization threshold
   for 60 days, the item moves to permanent storage and leaves the active queue.

## X. User Journey

### Phase 1 — Calibration (days 1–3)

Map the hardware. The learner matches 20 nonsense tokens to images until
accurate, then answers 4–5 silent pulses over 48 hours. The system derives `k`
and the stability baseline. The feeling is of syncing with a precision
instrument rather than opening another app.

### Phase 2 — Installation (months 1–2)

Hard-code the invariants and operators. The Pareto 1,000 and the global verb
model load. Micro-tests fire at the computed threshold; 5–10 minutes a day in
recall mode. It feels like rote work, but adaptive scheduling means the learner
never sees a word they already know too well.

### Phase 3 — Minimum Viable Competency (months 3–6)

Takeoff speed. The app begins scenario prediction: given the model, what happens
next? Grind pulses thin out as `k` flattens across the core 1,250 items. The
learner parses a song or news clip without knowing every noun. MVC is awarded at
80% coverage and sub-500ms retrieval.

### Phase 4 — Expansion and tuning (months 7–12)

Broaden the island toward the Pareto 3,000. The learner reads and writes; the
app listens to their output and finds decaying sub-models. Pulses become rare
and high-value. The language stops being a subject and becomes a tool.

### Phase 5 — Full competency and exit (years 1–2)

Fossilization of the 95% threshold. High-speed immersion captures the remaining
long tail for free. Maintenance mode pulses only occasionally. The Parser runs at
native speed, under 300ms, and the app reports that `k` is now low enough that
the knowledge is permanent.

| Stage | UX focus | Technical driver | Learner emotion |
|---|---|---|---|
| Days 1–3 | Precision and onboarding | `k` calibration | "This is high-tech." |
| Months 1–2 | Efficiency and speed | `R_pred` adaptive pulses | "It's a grind, but it's working." |
| Month 6 | Empowerment | Latency sensing | "I can actually understand." |
| Year 2 | Freedom | Fossilization monitoring | "I own this." |

---

## XI. Summary

This is not a content app. It is a precision timing system that optimizes the
human brain for the minimum effective dose of learning. By the time the learner
reaches MVC at roughly six months, they have not merely improved at the subject;
they have changed what their long-term memory holds.

Human expertise is hierarchical. We are not learning facts, we are tuning a
simulator. Give the brain the blueprint first and it knows where to file the
brute-force facts. Use the decay math and the brain stops fighting the
information and begins fossilizing it.

---

## Implementation status

Verified against the codebase as of this document's commit.

**Implemented.** The decay function, the interval formula, the `k` update rule
with its learning rate, the 0.85 desirable-difficulty threshold, rules-before-
tokens queue priority, Pareto frequency ranking, fossilization into background
maintenance, and latency capture. See `backend/server/services/adaptive-recall.js`
and the 40 assertions in
`backend/server/services/__checks__/adaptive-recall-check.js`.

**Deliberate deviation.** The engine uses `R(t) = exp(−(k / S) · t)`, dividing by
a per-item stability `S`, where this document specifies a single `k` per person.
Three quantities are kept separate because collapsing them destabilized an
earlier implementation: `k` belongs to the person, stability to the
person-item pair, and difficulty to the item. The plain formula here is the
special case `S = 1`.

Because the two adapt against the same error signal, their targets must agree.
`stabilityGain` is therefore derived from `targetRetention` rather than chosen
freely — see `equilibriumStabilityGain`. A hand-picked gain of 4.0 was steering
learners to 69% recall while the schedule advertised 85%, and `k` absorbed the
16-point gap until it saturated at its bound. `scripts/simulate-adaptive-recall.js`
measures this across four simulated learners.

**Not implemented.** The calibration protocol of section VIII: there is no
nonsense-token set, no acquisition phase, no logarithmic pulse schedule, and no
curve fit. Every learner therefore starts at the default `k = 0.2` and converges
through ordinary review instead of being measured up front. MVC graduation of
section VII is also absent — latency is recorded but never compared against the
300ms gate, and no UI transition into discovery mode exists.

**Ambiguity to settle.** Fossilization is specified two ways: above 95%
stability across a 30-day window in section VII, and `k` below a threshold for
60 days in section IX. The engine implements neither literally; it fossilizes
when the computed interval reaches 60 days and the streak is at least three.
