# Extending Adaptive Recall

Multi-channel competency modeling and variable-prompt retrieval.

Companion to `ADAPTIVE_RECALL_ARCHITECTURE.md`. That document specifies *when*
knowledge should be tested. This one specifies *what* is being measured and *how*
it should be asked.

---

## Purpose

Adaptive Recall remains the foundation. Its forgetting-curve model,
individualized decay rate, micro-testing, and adaptive scheduling already provide
the mechanism for deciding when knowledge needs new evidence.

The extension is to measure not only whether a learner remembers something, but
whether they understand it and can apply it.

Mastery is not one-dimensional. A learner can remember a fact without
understanding it, and understand a principle without being able to apply it to an
unfamiliar problem. Adaptive Recall should therefore track multiple competency
channels per concept, and test them through multiple formulations of the same
underlying knowledge.

## 1. Core principle

Competency consists of at least three distinct abilities:

    Concept = { Recall, Understanding, Application }

Each maintains its own learning history, stability estimate, performance record,
and review priority. The system does not ask merely "does the learner know this?"
It asks: can they recall it, do they understand why it is true, and can they use
it in a new situation?

## 2. The three channels

### Channel A — Recall stability

Whether required information can be retrieved accurately and efficiently:
definitions, vocabulary, formulas, rules, constants, dates, names, procedures,
symbols, relationships. *Can the learner retrieve this unaided?* This is the
channel the existing forgetting-curve engine already fits.

### Channel B — Conceptual stability

Whether the learner understands the model or causal structure behind the
remembered information. A learner may know a formula but not why it works, what
each variable represents, what assumptions it rests on, or how changing one
variable affects another. They may know a grammatical rule without knowing why it
produces a structure, or a historical fact without the forces that produced it.

The tutor must determine whether the learner can reconstruct and explain the
model rather than recite an answer.

### Channel C — Application stability

Whether the learner can use the knowledge when the problem is presented in a new
form: a new projectile problem, a sentence expressing a thought never practiced,
an unfamiliar program to repair, a political model applied to a new actor.
Application tests whether the internalized model operates on a *new instance*.

## 3. Why the channels must be separate

A traditional flashcard system can manufacture a false impression of mastery.
Answer "force equals mass times acceleration" enough times and recall stability
reaches 99% — while the same learner cannot explain what acceleration represents
or solve a novel mechanics problem. The real profile might be recall 99%,
understanding 65%, application 40%. The flashcard demonstrated verbal recall. It
did not demonstrate mastery. The architecture must preserve that distinction.

## 4. The competency matrix

Every learner maintains a continuously updated matrix:

| Knowledge domain | Recall | Understand | Apply |
|---|---:|---:|---:|
| Fundamental terminology | 99% | 96% | 94% |
| Core model A | 97% | 91% | 83% |
| Rule set B | 99% | 92% | 78% |
| Model C | 96% | 88% | 71% |
| Complex system D | 91% | 74% | **58%** |

This is directly actionable. The learner does not need another generic review of
material already mastered; the weakest important competency becomes the teaching
target, and the curriculum becomes learner-specific in real time.

## 5. Division of responsibility

Adaptive Recall remains the memory substrate. The AI tutor sits above it as the
teaching, diagnosis, understanding, and application engine.

Adaptive Recall answers: *what is becoming unstable?*
The tutor answers: *why is the learner struggling, and what should they
experience next?*

The combined loop, which works for any subject:

    teach -> encode -> recall -> measure -> diagnose -> explain
          -> apply -> retest -> update competency -> schedule -> repeat

## 6. Never establish mastery from an identical repeated prompt

Repeated identical prompts create cue memorization. The learner learns only that
*whenever the question looks like this, the answer is X*, which is not portable
knowledge.

> The same concept must be retrieved through multiple question formulations,
> directions, contexts, and levels of abstraction.

The knowledge stays constant; the retrieval cue changes.

## 7. Variable-prompt retrieval

For the concept *increasing resistance reduces current when voltage is constant*:

- **Direct recall.** What happens to current when resistance increases and
  voltage stays constant?
- **Reverse recall.** If current decreases while voltage is unchanged, what
  variable may have increased?
- **Cause and effect.** Why does increasing resistance reduce current?
- **Mechanism.** Explain the relationship among voltage, current, and resistance
  in your own words.
- **Prediction.** If resistance doubles and voltage is constant, what happens to
  current?
- **Error detection.** True or false: increasing resistance increases current
  when voltage is fixed. Explain.
- **Application.** A circuit modification increases resistance. Predict the
  change in current and explain why.

These probe overlapping knowledge without sharing a surface pattern. Success
across the transformations demonstrates concept stability rather than memory of
one prompt.

## 8. Question families

Every knowledge object should support a family of probes:

- **Recognition** — identify the concept among alternatives. Weak evidence.
- **Free recall** — produce the information with no choices offered.
- **Reverse retrieval** — invert the relation: instead of *what does X produce*,
  ask *what would produce Y*.
- **Explanation** — explain in the learner's own words.
- **Causal reconstruction** — rebuild the sequence from cause to outcome.
- **Comparison** — distinguish two related concepts.
- **Error correction** — find and repair the fault in a wrong statement.
- **Prediction** — say what happens when a condition changes.
- **Transfer** — apply the principle in an unfamiliar setting.
- **Scenario application** — use several concepts at once on a new problem.

## 9. Separate the knowledge object from the question

Question generation cannot be unconstrained. Every question stays attached to the
competency it tests:

    concept_id: physics.ohms_law.resistance_current_relation

A knowledge object is persistent; a question is disposable.

    Knowledge Object
        |
        +-- Prompt Variant A
        +-- Prompt Variant B
        +-- Scenario Variant C
        +-- Reverse Variant D

Adaptive Recall schedules the knowledge object, not a fixed sentence. When the
object comes due, the system generates or selects an appropriate probe.

## 10. Preventing prompt memorization

Track exposure to individual prompt forms. A recently used question should be
much less likely to reappear immediately. Prefer different wording, a different
direction of retrieval, different numeric values, different contexts, different
distractors, different framing.

As competence rises, favor transfer and application over direct recall:

- **Early** — direct recall, then reverse recall.
- **Intermediate** — explanation, comparison, prediction.
- **Advanced** — application, transfer, multi-concept scenarios.

The testing method itself gets harder as mastery improves.

## 11. Latency belongs in mastery

Correctness alone is insufficient: knowledge that is technically retrievable but
slow is not yet internalized. Each test event records correctness, response
latency, confidence, hints used, self-corrections, question type, difficulty,
context, and time since the last successful retrieval.

    concept_id: physics.ohms_law.current
    channel: recall
    question_type: reverse_recall
    correct: true
    latency_ms: 1800
    confidence: 0.91
    hints_used: 0

Latency then feeds the stability calculation.

## 12. Adaptive difficulty

Difficulty rises with competency. A beginner is asked to state Newton's second
law. A stronger learner is asked how acceleration changes if force doubles and
mass holds. An advanced learner is given an unfamiliar system to model and asked
to predict its acceleration. The foundational knowledge is unchanged; it becomes
embedded in progressively harder reasoning.

## 13. Dependency graph

Concepts are hierarchical, and failure in an advanced competency often originates
lower down:

    arithmetic -> algebra -> equation manipulation
               -> physics formula use -> novel problem solving

Repeated failure on advanced physics problems may really be weak algebra, poor
formula recall, a misunderstood physical model, unit-conversion error, or failure
to identify the governing principle.

The tutor therefore performs diagnostic decomposition. Instead of saying *wrong*,
it asks *which prerequisite failed?* — and that prerequisite enters remediation
and recall priority.

## 14. Multi-concept testing

Real expertise requires several models operating at once. A single problem may
test factual recall, terminology, mathematical operations, model selection,
causal reasoning, interpretation, and decision-making. One scenario should
therefore be able to update multiple competency nodes, so the system measures
integrated competence rather than accumulated isolated facts.

## 15. Data model

    Competency {
        id, subject, domain, concept, prerequisites[]

        recall        { stability, decayRate, lastTested, nextReview,
                        accuracy, latency, confidence }
        understanding { ...same... }
        application   { ...same... }
    }

Test events remain immutable historical records:

    LearningEvent {
        learnerId, competencyId, channel, questionType, promptVariantId,
        timestamp, predictedRetention, correct, score, latency,
        confidence, hintsUsed, explanationQuality
    }

Keeping this history allows a future memory model to be recalculated without
losing the original evidence.

## 16. Priority scheduling

The scheduler considers more than a due date:

    priority = predicted decay
             × importance
             × structural importance
             × weakness severity
             × prerequisite importance

A foundational concept approaching decay outranks an obscure detail at the same
retention level — the Model-First principle that load-bearing structures matter
more than peripheral information.

## 17. Mastery requires cross-form success

A concept is not mastered because one prompt was answered correctly several
times. Mastery requires success across representations:

- **Recall** — direct, reverse, and delayed recall all passed.
- **Understanding** — model explained, cause and effect predicted, error
  corrected.
- **Application** — standard problem, novel problem, and distractor-rich
  scenario all passed.

What is measured is invariance across question form: the learner has the concept
regardless of how the system asks.

## 18. The end state

The purpose is not endless flashcards; it is knowledge that becomes
self-sustaining. As competency rises, direct testing decreases, application
increases, intervals expand, and real-world use begins supplying natural
reinforcement. A highly stable concept leaves active study for background
monitoring. Adaptive Recall is a support system whose intensity falls as the
learner's internal model strengthens.

## 19. Development principle

> **Schedule concepts, not questions. Measure competencies, not card
> completion.**

Questions are probes; concepts are the persistent learning objects.

- Adaptive Recall decides: when does this competency need new evidence?
- Question generation decides: how do we test it without repeating the cue?
- Assessment decides: what does this answer actually demonstrate?
- The tutor decides: what intervention happens next?

```
Competency Graph
       |
Adaptive Recall
       |
Select Due Competency
       |
Generate Variable Retrieval Probe
       |
Learner Responds
       |
Objective / AI Assessment
       |
Identify Failure Level
       |
Update Recall / Understand / Apply
       |
Remediate if Necessary
       |
Calculate Next Review
```

## 20. Central design philosophy

The system must never confuse remembering an answer with possessing knowledge.
Mastery means the learner can retrieve the information, explain the model that
makes it true, and correctly apply that model when the surface details change.

Adaptive Recall keeps knowledge available. Variable-prompt retrieval prevents cue
memorization. The competency matrix separates memorization from understanding and
application. The tutor finds the reason for failure and repairs it. Together they
turn Adaptive Recall from a spaced-repetition feature into a universal continuous
competency measurement and mastery engine.

---

## Implementation status

Verified against the codebase as of this document's commit.

**The knowledge-object layer already existed.** CRD (Competency Requirements
Document) graphs under `backend/data/crd/` provide 251 concept nodes across 32
chapters for one document, each with a durable id, a `statement`, a
`citation_quote`, a `why_critical`, and typed edges. Node types are Concept,
Claim, Rule, Discrimination, and Example; edge types are `defines`, `supports`,
`requires`, `contrasts_with`, and `example_of`. CRD had only ever been used as a
flashcard and synopsis factory; nothing scheduled a node.

**Implemented.** `backend/server/services/competency/` reads that graph and
schedules it.

- Concept identity is `<chapterId>/<nodeId>`, unique across a document.
- Three channels per concept, each scheduled by the existing recall engine —
  a channel is an item, with id `<conceptId>#<channel>`, so the decay math is
  reused rather than duplicated.
- Channel gating implements the section 10 progression: understanding opens once
  recall has been passed in two distinct forms, application once understanding
  has. A lapse below re-closes the channel above, so foundations are repaired
  first.
- Cross-form mastery per section 17: mastery is the scheduled interval scaled by
  breadth of forms passed, so one prompt repeated cannot reach mastery.
- Priority per section 16, combining decay urgency, structural weight by node
  type, weakness severity, and how many concepts depend on this one.
- Diagnostic decomposition per section 13: each scheduled probe names its
  weakest prerequisite, traversing the 56 `requires` edges.
- The immutable `LearningEvent` log of section 15, with state as a projection
  that can be replayed from evidence alone.

Covered by 37 assertions in
`backend/server/services/__checks__/competency-check.js`, run against the real
concept graph rather than fixtures. API surface is `/api/competency`.

**Not implemented.**

- **No assessor for channels B and C.** Understanding and application can be
  scheduled and recorded, but nothing judges whether an explanation is correct.
  This is the LLM-dependent part of the specification.
- **No probe generation.** Section 7 variable prompts are not generated; the
  scheduler reports which forms remain unused, but something must still write the
  question. `statement` and `citation_quote` are the intended inputs.
- **No multi-concept scenarios.** Section 14 requires one answer to update
  several nodes; events currently target a single concept and channel.
- **Latency is recorded but unused.** Section 11 asks for it to feed stability;
  it is stored on every event and channel state, and read by nothing.
- **CRD coverage is one document.** Everything else remains card-level until
  CRDs are built.

**Open fork.** A card-keyed recall ledger
(`backend/server/services/adaptiveRecallLedgerService.js`) still exists alongside
this, keyed by a hash of document plus question text. It contradicts section 19
and should be reconciled with the concept-keyed scheduler rather than left to
diverge.
