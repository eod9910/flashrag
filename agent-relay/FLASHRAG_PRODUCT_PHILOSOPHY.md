# FlashRAG Product Philosophy

FlashRAG is a mastery-learning system. The app exists to make the student do
the work, capture that work, grade it, diagnose weaknesses, and advance only
when mastery is demonstrated.

The AI is a tutor, coach, grader, and examiner. The AI must not become the
worker. It may explain, prompt, scaffold, evaluate, correct, and assign the next
task, but the student must write, solve, diagram, trace, explain, and revise.

## Core Principle

Student-produced work is the center of the product.

Every major learning feature should be judged by whether it helps the student
produce work that can be evaluated for mastery. A feature that gives the answer
without requiring the student to perform the skill is misaligned unless it is
explicitly framed as explanation, feedback, remediation, or review.

## Mastery Rule

FlashRAG should not advance a learner because:

- time passed
- a lesson was displayed
- the user clicked next
- the AI generated a correct answer
- the learner briefly recognized an idea without proving it through work

FlashRAG should advance a learner when evidence shows that the learner can do
the work with enough accuracy, retention, and independence for the target skill.

## Product Pattern

Learning surfaces should tend toward this loop:

1. Teach only enough to start the task.
2. Require the student to produce work.
3. Capture the work as handwriting, diagram, text, code, proof steps, or another
   inspectable artifact.
4. Recognize or parse the artifact.
5. Grade against the target skill and rubric.
6. Diagnose the exact weakness or misconception.
7. Assign the next repetition, remediation, or progression step.
8. Store evidence for mastery tracking and future training data.

## Domain Implications

- Math should prioritize written expressions, steps, proofs, and problem solving
  over answer generation.
- Grammar should prioritize definitions written by the student, repeated recall,
  sentence analysis, and old-style sentence diagramming before composition.
- Writing should progress from sentence control to paragraphs to full pages,
  with grading at each step.
- Coding should require tracing, prediction, repair, and explanation, not only
  generated solutions.
- RAG and document features should support learning workflows, not merely answer
  lookup.

## Handwriting and Recognition

Handwriting recognition is core infrastructure, not a side feature. It is the
proof channel that the learner physically performed the work.

The long-term direction is:

- collect high-quality labeled stroke data from real work
- separate general recognition from personal handwriting adaptation
- build a general open source recognizer that works well out of the box
- keep per-user adaptation so each learner's handwriting improves locally
- treat every correction and accepted attempt as training evidence

## Validator Decision Standard

When Validator freezes requirements, approves a feature, or accepts work,
Validator must ask:

- Does this require student-produced work?
- Can the app capture and grade that work?
- Does the feature identify mastery or a specific weakness?
- Does it prevent fake progress?
- Does it preserve the AI as coach and grader rather than worker?
- Does it create useful evidence for mastery tracking or recognition training?

If a proposed feature conflicts with this philosophy, Validator should either
revise the directive, route the question to the user, or explicitly document why
the exception is acceptable.
