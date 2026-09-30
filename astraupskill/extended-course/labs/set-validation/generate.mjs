import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

// Creates only a new direct child of the operating-system temporary directory.
// The reference function is extracted from current source; the starter changes
// one validation guard. Neither variant loads the application or native SQLite.
const args = process.argv.slice(2);
if (args.length !== 2 || args[0] !== '--out' || !path.isAbsolute(args[1])) {
  throw new Error('Usage: node generate.mjs --out ABSOLUTE_TEMP_CHILD');
}
const temp = fs.realpathSync(os.tmpdir());
const output = path.resolve(args[1]);
const parent = fs.realpathSync(path.dirname(output));
if (parent.toLowerCase() !== temp.toLowerCase() || !/^smallplates-validation-[a-z0-9-]+$/i.test(path.basename(output))) {
  throw new Error('Output must be a direct temporary-directory child named smallplates-validation-*');
}
if (fs.existsSync(output)) throw new Error('Output already exists; choose a fresh directory');
const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../');
const sourcePath = path.join(project, 'src/core/setValidation.ts');
const source = fs.readFileSync(sourcePath, 'utf8');
const signature = 'export function assertValidSetNumber(field: SetNumericField, value: number): void {';
if (source.split(signature).length !== 2) throw new Error('Source signature changed; review extraction');
const body = source.slice(source.indexOf(signature)).trim();
const reference = body.replace(signature, 'export function assertValidSetNumber(field, value) {') + '\n';
const guard = "  if (!Number.isFinite(value)) throw new Error(`${field} must be a finite number`);";
if (reference.split(guard).length !== 2) throw new Error('Finite guard changed; review starter');
const starter = reference.replace(guard, '  // EXERCISE: restore the finite-number guard before range checks.');
const tests = `import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const file = process.argv[2];
if (!file) throw new Error('Pass reference.mjs or starter.mjs');
const { assertValidSetNumber: validate } = await import(pathToFileURL(path.resolve(file)));
const cases = [
  ['zero reps', 'actualReps', 0, true],
  ['whole reps', 'actualReps', 8, true],
  ['fractional reps', 'actualReps', 8.5, false],
  ['fractional weight', 'actualWeightKg', 2.5, true],
  ['zero weight', 'actualWeightKg', 0, true],
  ['negative weight', 'actualWeightKg', -1, false],
  ['rpe lower bound', 'rpe', 0, true],
  ['rpe upper bound', 'rpe', 10, true],
  ['rpe over bound', 'rpe', 10.5, false],
  ['infinite weight', 'actualWeightKg', Infinity, false],
  ['nan weight', 'actualWeightKg', NaN, false],
  ['negative infinite weight', 'actualWeightKg', -Infinity, false],
];
let failures = 0;
for (const [name, field, value, valid] of cases) {
  try {
    if (valid) assert.doesNotThrow(() => validate(field, value));
    else assert.throws(() => validate(field, value));
    console.log('PASS ' + name);
  } catch { failures++; console.log('FAIL ' + name); }
}
console.log(JSON.stringify({ cases: cases.length, passed: cases.length - failures, failed: failures }));
process.exitCode = failures ? 1 : 0;
`;
fs.mkdirSync(output);
for (const [name, content] of Object.entries({ 'reference.mjs': reference, 'starter.mjs': starter, 'test.mjs': tests })) {
  fs.writeFileSync(path.join(output, name), content, { encoding: 'utf8', flag: 'wx' });
}
fs.writeFileSync(path.join(output, 'manifest.json'), JSON.stringify({
  source: sourcePath,
  sha256: crypto.createHash('sha256').update(source).digest('hex'),
  extraction: 'Current function body with only its TypeScript parameter/return annotations removed',
  starter_fault: 'Finite guard removed; same function signature retained',
  scope: 'Pure numeric validation only; no repository, native SQLite, UI, or application bootstrap',
}, null, 2), { encoding: 'utf8', flag: 'wx' });
console.log(output);
