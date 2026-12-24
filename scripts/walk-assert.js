// Info: Asserts walker reports for the native gate. For each template's
// report on the platform: zero render errors, one measured cell per catalog
// sample state, every cell larger than zero, no cell still moving at the
// walker's settle limit, and the sans and mono families
// the theme names actually drawn (the serif role is listed, not failed,
// until the hosts carry it). With `--web <dir>`, the web report must have
// drawn the same families (a baseline measured in a fallback face is no
// baseline), and every cell must match the web walker's: height within one
// point, width within two on iOS and four on Android. The same tokens and
// the same font files produce the same boxes on every platform; the width
// margin is pixel rounding only. The web and iOS round a text run once per
// side (the web to whole points, iOS to thirds); Android lays each text run
// out at a whole-point width, so a row of four runs is up to four points
// wider. A `system` widget is seated in the theme's drawn box, so its
// cell is compared like every other (`cell.widget` is artifact data). A
// face that is
// not drawn moves a label by several points, a collapsed field by a hundred.
// The web baseline is walked at each platform's own grid width: a cell whose
// width is capped by its host re-lays out with the room, so the reference
// must have seen the same room - a grid-width mismatch fails before any
// cell is read.
//
// Usage: node scripts/walk-assert.js --platform ios|android --dir <dir>
//          [--web <dir>] [--themes default,carbon]
//          [--schemes light,dark]
// Exit 1 on any failure; prints one PASS/FAIL line per check.

/* eslint-disable superloom/utils-primitives -- a script of the repository has no Lib.Utils in scope */

import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { reportName, walkCases } from './walk-matrix.js';

const arg = function (flag, fallback) {

  // Find the flag in the arguments
  const index = process.argv.indexOf(flag);

  // Return the value after the flag, or the fallback
  return index === -1 ? fallback : process.argv[index + 1];
};
const PLATFORM = arg('--platform', '');
const DIR = resolve(arg('--dir', 'walk-out'));
const WEB = arg('--web', null);
const THEMES = arg('--themes', 'default,carbon').split(',');
const CASES = walkCases(THEMES, arg('--schemes', 'light,dark').split(','));
const TOLERANCE = 1;
const WIDTH_TOLERANCE = { ios: 2, android: 4 }[PLATFORM];
// Font roles whose family must be drawn as named; the others are reported
const REQUIRED_FONTS = ['font.family.sans', 'font.family.mono'];

const failures = [];
const warnings = [];


/********************************************************************
Record one check.

@param {Boolean} ok      - Whether it passed
@param {String}  message - What was checked
*********************************************************************/
function check (ok, message) {

  // Print the result of the check
  process.stdout.write((ok ? 'PASS ' : 'FAIL ') + message + '\n');

  // Record a check that failed
  if (!ok) {
    failures.push(message);
  }

}


for (const entry of CASES) {
  // Read the theme and the scheme of the case
  const theme = entry.theme;
  const scheme = entry.scheme;

  // The report must exist and parse
  const file = join(DIR, reportName({ platform: PLATFORM, theme: theme, scheme: scheme }));

  // Record a report that is not there
  if (!existsSync(file)) {
    check(false, theme + ': report ' + file + ' exists');
    continue;
  }

  // Read the report
  const report = JSON.parse(readFileSync(file, 'utf8'));

  // Identity, errors, coverage and sizes
  check(report.platform === PLATFORM && report.theme === theme && report.scheme === scheme,
    theme + ': report is for ' + PLATFORM + ' / ' + theme + ' / ' + scheme);
  check(Array.isArray(report.errors) && report.errors.length === 0, theme + ': zero render errors ' + JSON.stringify(report.errors));
  const missingAdapters = (report.diagnostics || []).filter(function (diagnostic) {
    // Return true for a host adapter that is not there
    return diagnostic.code === 'adapter_missing';
  });
  check(missingAdapters.length === 0, theme + ': no adapter_missing diagnostic ' + JSON.stringify(missingAdapters));
  check(report.cells.length === report.expectedCells, theme + ': ' + report.cells.length + ' of ' + report.expectedCells + ' cells measured');
  const empty = report.cells.filter(function (cell) {
    // Return true for a cell with no size
    return !(cell.width > 0 && cell.height > 0);
  });
  check(empty.length === 0, theme + ': every cell has a size ' + JSON.stringify(empty));
  check(Array.isArray(report.unsettled) && report.unsettled.length === 0, theme + ': the layout settled ' + JSON.stringify((report.unsettled || []).slice(0, 10)));

  // Fonts: sans and mono must be drawn as named; the others are reported
  check(report.fonts.length >= 1, theme + ': font roles reported');

  // Check the fonts of the report
  for (const font of report.fonts) {
    // A required font must be drawn as named
    if (REQUIRED_FONTS.includes(font.role)) {
      check(font.loaded === true, theme + ': ' + font.role + ' "' + font.family + '" drawn as named (drawn "' + font.drawn + '")');
    } else if (!font.loaded) {
      // Report another font that the host does not carry
      warnings.push(theme + ': ' + font.role + ' "' + font.family + '" not carried by the host; drawn in "' + font.drawn + '"');
    }
  }

  // Geometry against the web walker
  if (WEB) {
    // Find the web report of the same case
    const webFile = join(resolve(WEB), reportName({ platform: 'web', theme: theme, scheme: scheme }));

    // Record a web report that is not there
    if (!existsSync(webFile)) {
      check(false, theme + ': web report ' + webFile + ' exists');
      continue;
    }

    // Read the web report and check its identity
    const web = JSON.parse(readFileSync(webFile, 'utf8'));
    check(web.platform === 'web' && web.theme === theme && web.scheme === scheme,
      theme + ': web baseline is the same theme and scheme ' + scheme);

    // Check that the web page drew the required fonts
    for (const font of web.fonts.filter(function (entry) {
      // Return true for a required font
      return REQUIRED_FONTS.includes(entry.role);
    })) {
      check(font.loaded === true, theme + ': web baseline drew ' + font.role + ' "' + font.family + '" as named (drawn "' + font.drawn + '")');
    }

    // Index the web cells by component and state
    const webCells = {};

    // Keep each cell under its name
    for (const cell of web.cells) {
      webCells[cell.component + '/' + cell.state] = cell;
    }
    // The reference must have been walked at this platform's own grid
    // width: a different room re-lays out responsive cells, so the
    // comparison below would pair unlike boxes
    if (web.gridWidth !== report.gridWidth) {
      check(false, theme + ': web gridWidth ' + web.gridWidth + ' != native ' + report.gridWidth + ': not the same room');
      continue;
    }
    // The form class must match: a compact native walk proves nothing
    // about an expanded web reference
    if (report.resolvedForm === null || report.resolvedForm === undefined) {
      check(false, theme + ': native report carries no resolved form class');
      continue;
    }

    // Record a web report of another form class
    if (web.resolvedForm !== report.resolvedForm) {
      check(false, theme + ': web resolvedForm ' + web.resolvedForm + ' != native ' + report.resolvedForm + ': not the same class');
      continue;
    }

    // Compare each cell with the web cell
    for (const cell of report.cells) {
      // Find the web cell and compare both sizes
      const key = cell.component + '/' + cell.state;
      const other = webCells[key];
      const ok = other !== undefined && Math.abs(cell.width - other.width) <= WIDTH_TOLERANCE &&
        Math.abs(cell.height - other.height) <= TOLERANCE;
      check(ok, theme + ': ' + key + ' ' + cell.width + 'x' + cell.height + ' vs web ' + (other ? other.width + 'x' + other.height : 'missing'));
    }
  }

}

for (const line of warnings) {
  process.stdout.write('WARN ' + line + '\n');
}
process.stdout.write('walk-assert: ' + PLATFORM + ' ' + (failures.length === 0 ? 'passed' : failures.length + ' failure(s)') + ', ' + warnings.length + ' warning(s)\n');
process.exit(failures.length === 0 ? 0 : 1);
