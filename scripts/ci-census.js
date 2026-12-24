// Info: CI workflow step census
//
// The local parity runners extracted workflow steps by matching the step name
// against `G\d+`. Every step named anything else was skipped silently, so the
// runner could report "all gates passed" while whole jobs had never run. This
// script enumerates the workflow structurally - every job, every step - so the
// runner can be driven from a complete list instead of a name pattern, and so
// a step with no local counterpart is a visible gap rather than an absence.
//
// Deliberately hand-parses the YAML: the repo has no YAML dependency and a
// census script is not a reason to add one. The parse relies only on the
// indentation contract GitHub Actions requires (job keys, a steps list, step
// properties one level in).
//
// Usage: node scripts/ci-census.js [output.tsv]
//   --json              print a JSON array of every step with its resolution
//   --check-map         print a parity summary and exit 1 if any step is unmapped
//   --assert-executed GATES   check that every replayed step's gates were executed
// Writes TSV to the path when given, otherwise to stdout. A summary always
// goes to stderr so it stays out of the TSV. Flags override the TSV default.

/* eslint-disable superloom/utils-primitives -- a script of the repository has no Lib.Utils in scope */

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORKFLOW = path.join(REPO_ROOT, '.github', 'workflows', 'ci.yml');


/********************************************************************
Count the leading spaces on a line.

@param {String} line - One raw line

@return {Number} - Leading space count
*********************************************************************/
function getIndent (line) {

  // Match the run of spaces the line starts with
  const match = line.match(/^ */);

  // Return its length
  return match[0].length;

}


/********************************************************************
Apply one `key: value` property to the step being collected. Unknown
keys are ignored, which is how `with:`, `env:` and `if:` fall away.

@param {Object} step - Step accumulator
@param {String} text - Trimmed property text
*********************************************************************/
function applyProperty (step, text) {

  // Read the key and its value
  const match = text.match(/^(name|uses|run|working-directory):\s*(.*)$/);

  // Leave the step as it is for any other key
  if (!match) {
    return;
  }

  // Split the match into its two parts
  const key = match[1];
  const value = match[2];

  // Record the step's name
  if (key === 'name') {
    step.name = value;
    return;
  }

  // Record the action the step uses
  if (key === 'uses') {
    step.uses = value;
    return;
  }

  // Record the step's own working directory
  if (key === 'working-directory') {
    step.workdir = value;
    return;
  }

  // A block scalar (`run: |`) carries no value on its own line; the body is
  // collected separately so the first real command can be reported
  if (key === 'run' && !/^[|>]/.test(value)) {
    step.run = value;
  }

}


/********************************************************************
Classify a step by what it actually does, not by its name.

@param {Object} step - Collected step

@return {String} - action | install | inline-script | command | other
*********************************************************************/
function getKind (step) {

  // A step that uses an action runs no command here
  if (step.uses) {
    return 'action';
  }

  // A step with neither an action nor a command has no kind of its own
  if (!step.run) {
    return 'other';
  }

  // An install is named apart, because it decides what a job has on disk
  if (/\bnpm (ci|install)\b/.test(step.run)) {
    return 'install';
  }

  // A block scalar is a script written in the workflow
  if (step.multiline) {
    return 'inline-script';
  }

  // Every other step runs one command
  return 'command';

}


/********************************************************************
Walk the workflow and collect every step of every job.

@return {Array} - Step rows in workflow order
*********************************************************************/
function getCensus () {

  // Read the workflow and init the rows
  const lines = readFileSync(WORKFLOW, 'utf8').split('\n');
  const rows = [];

  // Init the position of the walk: the job, the step and the block scalar
  let inJobs = false;
  let inSteps = false;
  let job = null;
  let jobWorkdir = '';
  let step = null;
  let stepIndent = -1;
  let collectingRun = false;
  let runIndent = -1;

  // Close the step under construction and record it
  function flush () {

    // Record the step only when one is open inside a job
    if (step && job) {
      // Join the collected lines of a block scalar into the command
      if (step.runLines.length > 0) {
        step.run = step.runLines.join('\n');
      }

      // Complete the step with its job, directory and kind
      step.job = job;
      step.workdir = step.workdir || jobWorkdir;
      step.kind = getKind(step);
      rows.push(step);
    }

    // Clear the step, so the next one starts fresh
    step = null;
    collectingRun = false;
  }

  // Read the workflow line by line
  for (const raw of lines) {

    // Drop the white space at the line's end
    const line = raw.replace(/\s+$/, '');

    // A blank line inside a block scalar belongs to the block
    if (line === '') {
      continue;
    }

    // Read the line's depth and its text
    const indent = getIndent(line);
    const body = line.trim();

    // Everything before the jobs map is workflow-level config
    if (!inJobs) {
      // Enter the jobs map at its key
      if (/^jobs:\s*$/.test(line)) {
        inJobs = true;
      }
      continue;
    }

    // Inside a block scalar: anything indented at or past the body column
    if (collectingRun) {
      // Keep a line that is still inside the block
      if (indent >= runIndent) {
        step.runLines.push(line.slice(runIndent));
        continue;
      }
      collectingRun = false;
    }

    // A job key sits one level inside the jobs map
    if (indent === 2 && /^[A-Za-z0-9_-]+:\s*$/.test(body)) {
      // Close the open step before the job changes
      flush();
      job = body.replace(/:$/, '');
      jobWorkdir = '';
      inSteps = false;
      continue;
    }

    // A steps key opens the job's list of steps
    if (indent === 4 && /^steps:\s*$/.test(body)) {
      // Close the open step and enter the list
      flush();
      inSteps = true;
      stepIndent = -1;
      continue;
    }

    // A job-level default working directory applies to every step in the job
    if (!inSteps && /^working-directory:/.test(body)) {
      jobWorkdir = body.replace(/^working-directory:\s*/, '');
      continue;
    }

    // Skip every other job-level key
    if (!inSteps) {
      continue;
    }

    // A new step begins at the list dash
    if (/^- /.test(body)) {
      // Close the previous step and open this one
      flush();
      stepIndent = indent;
      step = { name: '', uses: '', run: '', runLines: [], multiline: false, workdir: '' };
      const rest = body.replace(/^- /, '');
      applyProperty(step, rest);

      // Start to collect when the dash line opens a block scalar
      if (/^run:\s*[|>]/.test(rest)) {
        // Mark the script and the column its body starts at
        step.multiline = true;
        collectingRun = true;
        runIndent = indent + 4;
      }

      // Read the next line; this one is used up
      continue;
    }

    // Step properties sit exactly one level inside the dash
    if (step && indent === stepIndent + 2) {
      applyProperty(step, body);

      // Start to collect when the property opens a block scalar
      if (/^run:\s*[|>]/.test(body)) {
        // Set the column from the property, which has no dash before it
        step.multiline = true;
        collectingRun = true;
        runIndent = indent + 2;
      }
    }

  }

  // Record the last step, which no later line closes
  flush();

  // Return the steps in workflow order
  return rows;

}


// --- TSV map reader --------------------------------------------------------

function loadTsv (filePath) {

  // Init the text of the file
  let content;

  // Read the file, or take a missing one as an empty map
  try {
    content = readFileSync(filePath, 'utf8');
  } catch {
    // Return no rows when the file cannot be read
    return [];
  }

  // Split the file into its lines
  const lines = content.split('\n');

  // A file with a header alone holds no row
  if (lines.length < 2) {
    return [];
  }

  // Read the column names
  const headerCols = lines[0].split('\t');
  const rows = [];

  // Build one row for each line below the header
  for (let i = 1; i < lines.length; i++) {
    // Read the line
    const line = lines[i];

    // Skip an empty line
    if (line.trim() === '') {
      continue;
    }

    // Split the line into its cells
    const cols = line.split('\t');
    const row = {};

    // Name each cell by its column
    for (let c = 0; c < headerCols.length && c < cols.length; c++) {
      row[headerCols[c]] = cols[c];
    }

    // Keep the finished row
    rows.push(row);
  }

  // Return the rows in file order
  return rows;

}


const STEP_MAP = loadTsv(path.join(REPO_ROOT, '.ci-step-map.tsv'));
const UNREPLICABLE = loadTsv(path.join(REPO_ROOT, '.ci-unreplicable.tsv'));

const D7_PREFIXES = [
  'hosted-runner-setup',
  'artifact-upload',
  'registry-publish',
  'native-toolchain: owner decision'
];


/********************************************************************
Resolve one census step against the step map and the unreplicable set.

Resolution order: step map top-to-bottom (first match = replayed), then
unreplicable top-to-bottom (first match = unreplicable, reason must begin
with a D7 prefix), then unmapped.

@param {Object} step - Census step row

@return {Object} - { class, local_gate, reason }
*********************************************************************/
function resolveStep (step) {

  // Read the three fields a row can match on
  const name = step.name || '';
  const job = step.job || '';
  const kind = step.kind || '';

  // 1. Step map: first match wins, class = replayed
  for (const row of STEP_MAP) {
    // Read the field this row matches on
    const field = row.match_field;
    let value = '';

    // Pick the value of that field
    if (field === 'name') {
      value = name;
    } else if (field === 'job') {
      // The row matches on the job
      value = job;
    } else if (field === 'kind') {
      // The row matches on the kind
      value = kind;
    }

    // Return the local gate of the first row whose whole pattern matches
    if (value && new RegExp('^(?:' + row.pattern + ')$').test(value)) {
      return { class: 'replayed', local_gate: row.local_gate || '', reason: '' };
    }
  }

  // 2. Unreplicable: first match wins, class = unreplicable
  for (const row of UNREPLICABLE) {
    // Read the field this signed row matches on
    const field = row.match_field;
    let value = '';

    // Pick the value the row compares
    if (field === 'name') {
      value = name;
    } else if (field === 'job') {
      // The signed row matches on the job
      value = job;
    } else if (field === 'kind') {
      // The signed row matches on the kind
      value = kind;
    }

    // Resolve the step at the first row whose whole pattern matches
    if (value && new RegExp('^(?:' + row.pattern + ')$').test(value)) {
      // Check the signed reason against the closed set
      const reason = row.reason || '';
      const hasD7Prefix = D7_PREFIXES.some(function (p) {
        // Compare the reason with one allowed prefix
        return reason.startsWith(p);
      });

      // Refuse a reason outside the closed set
      if (!hasD7Prefix) {
        return { class: 'unmapped', local_gate: '', reason: 'unreplicable reason not in the closed set: ' + reason };
      }

      // Return the signed reason
      return { class: 'unreplicable', local_gate: '', reason: reason };
    }
  }

  // 3. Unmapped
  return { class: 'unmapped', local_gate: '', reason: 'no local counterpart and no signed unreplicable row' };

}


// --- Argument parsing ------------------------------------------------------

const JSON_MODE = process.argv.includes('--json');
const CHECK_MAP = process.argv.includes('--check-map');
const ASSERT_IDX = process.argv.indexOf('--assert-executed');
const ASSERT_MODE = ASSERT_IDX !== -1;
const EXECUTED_GATES = ASSERT_MODE ? process.argv[ASSERT_IDX + 1] || '' : '';

// The original positional output path is still supported when no flag is given
const OUT_PATH = (!JSON_MODE && !CHECK_MAP && !ASSERT_MODE)
  ? (process.argv[2] || null)
  : null;


// --- Emit ------------------------------------------------------------------

const rows = getCensus();

// Resolve every step
for (const row of rows) {
  // Carry the resolution onto the row
  const r = resolveStep(row);
  row.class = r.class;
  row.local_gate = r.local_gate;
  row.reason = r.reason;
}

if (JSON_MODE) {

  const out = rows.map(function (row, i) {
    // Return the row in its public shape
    return {
      job: row.job,
      index: i + 1,
      name: row.name || '(unnamed)',
      kind: row.kind,
      working_directory: row.workdir || '',
      run: row.run || row.uses || '',
      class: row.class,
      local_gate: row.local_gate,
      reason: row.reason
    };
  });
  process.stdout.write(JSON.stringify(out, null, 2) + '\n');

} else if (CHECK_MAP) {

  // Init one counter for each class
  const total = rows.length;
  let mapped = 0;
  let unreplicable = 0;
  let unmapped = 0;
  const unmappedLines = [];

  // Count each step by its class
  for (const row of rows) {
    // Count the step, and keep a line for one with no mapping
    if (row.class === 'replayed') {
      mapped++;
    } else if (row.class === 'unreplicable') {
      // A signed row accounts for the step
      unreplicable++;
    } else {
      unmapped++;
      unmappedLines.push('UNMAPPED ' + row.job + ' :: ' + (row.name || '(unnamed)') + ' :: ' + row.reason);
    }
  }

  // Print the counts before the steps that failed
  process.stdout.write('ci parity: steps ' + total + '  mapped ' + mapped + '  unreplicable ' + unreplicable + '  unmapped ' + unmapped + '\n');

  // Name each step with no mapping
  for (const line of unmappedLines) {
    process.stdout.write(line + '\n');
  }

  // Exit with a failure when a step has no mapping
  process.exit(unmapped > 0 ? 1 : 0);

} else if (ASSERT_MODE) {

  // Read the gates the run says it executed
  const executed = EXECUTED_GATES.split(',').filter(function (g) {
    // Drop an empty name
    return g.trim() !== '';
  });
  const executedSet = new Set(executed);

  // Collect distinct local_gate names across all replayed steps
  const replayedGates = new Set();
  const misses = [];

  // Compare the gates of each replayed step with the executed set
  for (const row of rows) {
    // Skip a step that is not replayed
    if (row.class !== 'replayed') {
      continue;
    }

    // Read the gates this step maps to
    const gates = row.local_gate.split(',').filter(function (g) {
      // Drop an empty gate name
      return g.trim() !== '';
    });

    // Check each gate of the step
    for (const g of gates) {
      replayedGates.add(g);

      // Keep a line for a gate the run did not execute
      if (!executedSet.has(g)) {
        misses.push('NOT EXECUTED ' + row.job + ' :: ' + (row.name || '(unnamed)') + ' -> ' + g);
      }
    }
  }

  // Count the replayed gates that ran
  let executedCount = 0;

  // Compare each distinct gate one time
  for (const g of replayedGates) {
    // Count a gate the run executed
    if (executedSet.has(g)) {
      executedCount++;
    }
  }

  // Print the count before the gates that were missed
  process.stdout.write('ci parity: executed ' + executedCount + ' of ' + replayedGates.size + ' replayed gates\n');

  // Name each gate that did not run
  for (const line of misses) {
    process.stdout.write(line + '\n');
  }

  // Exit with a failure when a gate did not run
  process.exit(misses.length > 0 ? 1 : 0);

} else {

  // Default: TSV output (original behavior)
  const header = ['job', 'index', 'name', 'kind', 'working_directory', 'named', 'first_command'].join('\t');
  const body = rows.map(function (row, i) {
    // Shorten the command to one readable cell
    const command = (row.uses || row.run || '').slice(0, 80).replace(/\t/g, ' ');

    // Return the row as tab-separated cells
    return [
      row.job,
      String(i + 1),
      row.name || '(unnamed)',
      row.kind,
      row.workdir || '(repo root)',
      row.name ? 'yes' : 'no',
      command
    ].join('\t');
  });

  // Join the header and the rows
  const tsv = [header].concat(body).join('\n') + '\n';

  // Write to the file when a path is given, else to stdout
  if (OUT_PATH) {
    writeFileSync(OUT_PATH, tsv);
  } else {
    process.stdout.write(tsv);
  }

  // The named-step count is the figure that must equal
  // `grep -cE "^\s+- name:" .github/workflows/ci.yml`
  const named = rows.filter(function (row) {
    // Keep a step that has a name
    return Boolean(row.name);
  }).length;

  // Count the steps of each job
  const jobs = {};

  // Add the step to its job
  for (const row of rows) {
    jobs[row.job] = (jobs[row.job] || 0) + 1;
  }

  // Count the steps of each kind
  const kinds = {};

  // Add the step to its kind
  for (const row of rows) {
    kinds[row.kind] = (kinds[row.kind] || 0) + 1;
  }

  // Print the figures to stderr, which keeps them out of the table
  process.stderr.write('jobs: ' + Object.keys(jobs).length + '\n');
  process.stderr.write('steps total: ' + rows.length + '\n');
  process.stderr.write('steps named: ' + named + '\n');
  process.stderr.write('by kind: ' + JSON.stringify(kinds) + '\n');
  process.stderr.write('per job: ' + JSON.stringify(jobs) + '\n');

}
