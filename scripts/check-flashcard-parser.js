/**
 * Exercises the delimited flashcard parser against the model output shapes that
 * have shown up in practice, including the one that produced a card whose answer
 * read "medium|||Ch 17|||Fear vs. Love|||According to Machiavelli...".
 */

const path = require('path');
const service = require(path.resolve(__dirname, '../backend/server/services/geminiStudyMaterialsService.js'));

const parse = service.__testables?.parseDelimitedFlashcards;
if (typeof parse !== 'function') {
  console.error('parseDelimitedFlashcards is not exported for testing.');
  process.exit(1);
}

let failures = 0;

function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) {
    console.log('        expected: ' + JSON.stringify(expected));
    console.log('        actual  : ' + JSON.stringify(actual));
  }
}

// 1. Well-formed output.
const clean = [
  'term-definition|||easy|||Introduction|||Machiavelli,The Prince|||What is The Prince?|||A 16th-century political treatise.',
  'question-answer|||medium|||Ch 17|||Fear vs. Love|||Is it better to be feared?|||Feared, if you cannot be both.',
].join('\n');
check('clean output yields both cards', parse(clean).map((c) => c.front), [
  'What is The Prince?',
  'Is it better to be feared?',
]);

// 2. The regression: a record missing its final field, followed by a good one.
//    The incomplete record must be dropped and the next one must survive intact.
const missingField = [
  'term-definition|||easy|||Introduction|||Machiavelli,The Prince|||A 16th-century political treatise by Niccolo Machiavelli.',
  'question-answer|||medium|||Ch 17|||Fear vs. Love|||Is it better to be feared?|||Feared, if you cannot be both.',
].join('\n');
const recovered = parse(missingField);
check('incomplete record does not swallow the next card', recovered.map((c) => c.front), [
  'Is it better to be feared?',
]);
check('survivor answer has no stray delimiter', recovered.map((c) => c.back), [
  'Feared, if you cannot be both.',
]);

// 3. A field legitimately wrapped across lines is still joined.
const wrapped = [
  'question-answer|||hard|||Ch 18|||Promises|||Why must a ruler break promises?|||Because circumstances change, and',
  'a prudent ruler is not bound by a pledge that now harms him.',
].join('\n');
check('wrapped field is rejoined', parse(wrapped).map((c) => c.back), [
  'Because circumstances change, and a prudent ruler is not bound by a pledge that now harms him.',
]);

// 4. Preamble and numbering are tolerated.
const noisy = [
  'Here are your flashcards:',
  '1) term-definition|||easy|||Ch 1|||Power|||Define virtu.|||Skill and decisive ability in a ruler.',
].join('\n');
check('preamble ignored and numbering stripped', parse(noisy).map((c) => c.front), ['Define virtu.']);

// 5. The limit is still respected.
check('limit respected', parse(clean, { limit: 1 }).length, 1);

console.log(failures === 0 ? '\nAll parser checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
