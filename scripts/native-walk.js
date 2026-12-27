// Info: Drives the walker on a booted simulator or emulator for the native
// gate. For each template and light/dark scheme it starts a walk, waits for the report file, then
// walks once per family and takes a screenshot. The walk server must already
// be running and writing to `--out`. Two ways to steer the app:
//
//   --mode link (default)  deep links: superloomdemo://walk?theme=..&report=.. from a
//                          stopped app (cold), then superloomdemo://walk/<Family>
//                          into the running app (warm). Android.
//   --mode command         the app was built with EXPO_PUBLIC_WALK_SERVER and
//                          polls the server's /command; this driver launches
//                          the app once and posts each command. iOS, where a
//                          custom-scheme link opened from outside stops at a
//                          system dialog no simulator command can tap.
//
// Usage: node scripts/native-walk.js --platform ios|android --out <dir>
//          [--mode link|command] [--report-host localhost|10.0.2.2]
//          [--port 8787] [--themes default,carbon] [--timeout 180]
//          [--schemes light,dark]
//          [--app-id dev.superloom.democlient]

/* eslint-disable superloom/utils-primitives -- a script of the repository has no Lib.Utils in scope */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PNG } from 'pngjs';

import { catalog } from '../hosts/expo/node_modules/@superloomdev/rnw-components/catalog.js';
import { isAppFocused } from './device-focus.js';
import { reportName, walkCases } from './walk-matrix.js';
import { assertNativeScenePaint, NATIVE_SCENE_FAMILIES } from './native-scene-paint.js';

const arg = function (flag, fallback) {

  // Find the flag in the arguments
  const index = process.argv.indexOf(flag);

  // Return the value after the flag, or the fallback
  return index === -1 ? fallback : process.argv[index + 1];
};
const PLATFORM = arg('--platform', '');
const OUT = resolve(arg('--out', 'walk-out'));
const PORT = arg('--port', '8787');
const HOST = arg('--report-host', PLATFORM === 'android' ? '10.0.2.2' : 'localhost');
const THEMES = arg('--themes', 'default,carbon').split(',');
const CASES = walkCases(THEMES, arg('--schemes', 'light,dark').split(','));
const TIMEOUT_S = Number(arg('--timeout', '180'));
const APP_ID = arg('--app-id', 'dev.superloom.democlient');
const MODE = arg('--mode', 'link');

if (MODE !== 'link' && MODE !== 'command') {
  process.stderr.write('native-walk: --mode must be link or command\n');
  process.exit(2);
}

if (PLATFORM !== 'ios' && PLATFORM !== 'android') {
  process.stderr.write('native-walk: --platform must be ios or android\n');
  process.exit(2);
}

const FAMILIES = catalog.reduce(function (out, entry) {
  // Keep a family one time
  if (!out.includes(entry.family)) {
    out.push(entry.family);
  }

  // Return the families so far
  return out;
}, []);
for (const family of NATIVE_SCENE_FAMILIES) {
  // Stop when the catalog has no required family
  if (!FAMILIES.includes(family)) {
    throw new Error('native-walk: no catalog coverage for required scene-paint family ' + family);
  }
}


/********************************************************************
Open a deep link on the booted device.

@param {String} url - superloomdemo:// link

@return {undefined}
*********************************************************************/
function openLink (url) {

  // Open the link in the iOS simulator
  if (PLATFORM === 'ios') {
    execFileSync('xcrun', ['simctl', 'openurl', 'booted', url], { stdio: 'inherit' });
    return;
  }

  // Open the link on the Android device
  execFileSync('adb', ['shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', '"' + url + '"'], { stdio: 'inherit' });

}


/********************************************************************
Stop the app so the next link cold-starts it. Stopping an app that is not
running is not an error.

@return {undefined}
*********************************************************************/
function stopApp () {

  // Stop the app, which may not run
  try {
    // Use the tool of the platform
    if (PLATFORM === 'ios') {
      execFileSync('xcrun', ['simctl', 'terminate', 'booted', APP_ID], { stdio: 'ignore' });
    } else {
      execFileSync('adb', ['shell', 'am', 'force-stop', APP_ID], { stdio: 'ignore' });
    }
  } catch {
    // Not running: nothing to stop
  }

}


/********************************************************************
Launch the app plainly (no URL), for command mode.

@return {undefined}
*********************************************************************/
function launchApp () {

  // Start the app in the iOS simulator
  if (PLATFORM === 'ios') {
    execFileSync('xcrun', ['simctl', 'launch', 'booted', APP_ID], { stdio: 'inherit' });
    return;
  }

  // Start the app on the Android device
  execFileSync('adb', ['shell', 'monkey', '-p', APP_ID, '-c', 'android.intent.category.LAUNCHER', '1'], { stdio: 'inherit' });

}


/********************************************************************
Post a walk command to the server (command mode).

@param {String}      theme  - Template name
@param {String|null} family - One family, or null for all
@param {String}      scheme - Actual profile scheme ID

@return {Promise<undefined>}
*********************************************************************/
async function postCommand (theme, family, scheme) {

  // Send the command to the walk server
  const response = await fetch('http://localhost:' + PORT + '/command', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ theme: theme, family: family, scheme: scheme })
  });

  // Stop when the server refused the command
  if (!response.ok) {
    throw new Error('native-walk: POST /command answered ' + response.status);
  }

  // Read the answer so that the request ends
  await response.text();

}


/********************************************************************
Start a walk: a deep link in link mode, a server command in command mode.

@param {String}      theme  - Template name
@param {String|null} family - One family, or null for all
@param {String}      scheme - Actual profile scheme ID

@return {Promise<undefined>}
*********************************************************************/
async function startWalk (theme, family, scheme) {

  // Send a command when the app reads the server
  if (MODE === 'command') {
    await postCommand(theme, family, scheme);
    return;
  }

  // Build the link with the theme and the scheme, and open it
  const reportUrl = 'http://' + HOST + ':' + PORT + '/report';
  const query = '?theme=' + encodeURIComponent(theme) + '&scheme=' + encodeURIComponent(scheme);
  openLink(family
    ? 'superloomdemo://walk/' + family + query
    : 'superloomdemo://walk' + query + '&report=' + encodeURIComponent(reportUrl));

}


// Android screenshots taken while another window had focus
const obscured = [];


/********************************************************************
Run an adb shell command the device may refuse; a refusal is not an
error, because the focus check after it is what decides.

@param {Array} args - Arguments after `adb shell`

@return {undefined}
*********************************************************************/
function tryShell (args) {

  // Run the command, which some images refuse
  try {
    execFileSync('adb', ['shell'].concat(args), { stdio: 'ignore' });
  } catch {
    // Refused on this image: the focus check decides
  }

}


/********************************************************************
Screenshot the booted device into a PNG file. On Android the app must
hold focus first: system dialogs are closed and focus is checked up to
three times, and a screenshot of any other window is recorded as
obscured (it is still written, so the evidence shows what covered it).

@param {String} file - Output path

@return {undefined}
*********************************************************************/
function screenshot (file) {

  // Take the image of the iOS simulator
  if (PLATFORM === 'ios') {
    execFileSync('xcrun', ['simctl', 'io', 'booted', 'screenshot', file], { stdio: 'inherit' });
    return;
  }

  // Close whatever system dialog covers the app, then confirm the app has focus
  let focused = false;

  // Try three times to give the app the focus
  for (let attempt = 0; attempt < 3 && !focused; attempt++) {
    // Close the dialogs, then read which window has the focus
    tryShell(['am', 'broadcast', '-a', 'android.intent.action.CLOSE_SYSTEM_DIALOGS']);
    execFileSync('sleep', ['1']);
    focused = isAppFocused(execFileSync('adb', ['shell', 'dumpsys', 'window'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }), APP_ID);
  }

  // Record an image that another window can cover
  if (!focused) {
    obscured.push(file);
  }

  // Save the image of the Android device
  writeFileSync(file, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64 * 1024 * 1024 }));

}


/********************************************************************
Wait for a file to appear.

@param {String} file    - Path
@param {Number} seconds - Timeout
@param {Number} started - Current walk's start time, rejecting an old run's file

@return {Promise<Boolean>} - True when it appeared in time
*********************************************************************/
async function waitForFile (file, seconds, started) {

  // Read the time when the wait ends
  const deadline = Date.now() + seconds * 1000;

  // Look for the file one time each second
  while (Date.now() < deadline) {
    // Return true for a file written after the start
    if (existsSync(file) && statSync(file).mtimeMs >= started) {
      return true;
    }
    await new Promise(function (done) {
      // End the wait after one second
      setTimeout(done, 1000);
    });
  }

  // Return false when the file did not come
  return false;

}


const missing = [];

/********************************************************************
Record why an Android walk produced no report: whether the app still
runs (a pid answers crash versus hang or unreachable report host) and
the device log, which carries the fatal JS trace on a silent Release
crash. A refusal is not an error: the timeout still names the miss.

@param {String} theme - Template the timed-out walk ran under

@return {undefined}
*********************************************************************/
function captureAndroidEvidence (theme) {

  // Only Android has these logs
  if (PLATFORM !== 'android') {
    return;
  }

  // Save the process id of the app
  try {
    const pid = execFileSync('adb', ['shell', 'pidof', APP_ID], { encoding: 'utf8' });
    writeFileSync(join(OUT, PLATFORM + '-' + theme + '-pid.txt'), pid);
  } catch {
    // Record that the app does not run
    writeFileSync(join(OUT, PLATFORM + '-' + theme + '-pid.txt'), 'not running\n');
  }
  // The crash buffer holds only fatals; the system buffer names the process
  // death; the error-only main tail keeps the JS trace over the GMS chatter
  for (const capture of [['crash', []], ['system', ['ActivityManager:D', 'lowmemorykiller:D', 'DEBUG:D', '*:S']], ['main', ['*:E']]]) {
    // Save this log buffer
    try {
      const log = execFileSync('adb', ['logcat', '-d', '-b', capture[0], '-t', '8000'].concat(capture[1]), { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
      writeFileSync(join(OUT, PLATFORM + '-' + theme + '-logcat-' + capture[0] + '.txt'), log);
    } catch {
      // No log access on this image: the pid and screenshot still answer
    }
  }

}

// An emulator under load reports other apps as not responding; those
// prompts take focus over the app, so they are switched off before walking
if (PLATFORM === 'android') {
  tryShell(['settings', 'put', 'global', 'hide_error_dialogs', '1']);
}

// Command mode: the app runs once and takes every command from the server
if (MODE === 'command') {
  stopApp();
  launchApp();
}

for (const entry of CASES) {
  // Read the case and its name
  const theme = entry.theme;
  const scheme = entry.scheme;
  const caseId = theme + '-' + scheme;

  // Walk every family and wait for the report
  const report = join(OUT, reportName({ platform: PLATFORM, theme: theme, scheme: scheme }));
  process.stdout.write('native-walk: ' + PLATFORM + ' ' + caseId + ' (' + MODE + ') -> ' + report + '\n');

  // Start from a stopped app when a link opens it
  if (MODE === 'link') {
    stopApp();
  }

  // Start the walk of each family
  const started = Date.now();
  await startWalk(theme, null, scheme);

  // Record a report that did not come, with its evidence
  if (!await waitForFile(report, TIMEOUT_S, started)) {
    // Save what the device shows and go to the next case
    missing.push(report);
    screenshot(join(OUT, PLATFORM + '-' + caseId + '-TIMEOUT.png'));
    captureAndroidEvidence(caseId);
    continue;
  }

  // Read the background that the report names
  const background = JSON.parse(readFileSync(report, 'utf8')).tokens['color.background'];
  // One screenshot per family
  for (const family of FAMILIES) {
    // Open the family and give it time to draw
    await startWalk(theme, family, scheme);
    await new Promise(function (done) {
      // End the wait after five seconds
      setTimeout(done, 5000);
    });
    const file = join(OUT, PLATFORM + '-' + caseId + '-' + family + '.png');
    screenshot(file);

    // Check the painted page of a family that needs it
    if (NATIVE_SCENE_FAMILIES.includes(family)) {
      assertNativeScenePaint(PNG.sync.read(readFileSync(file)), background);
      process.stdout.write('native-walk: scene paint ' + PLATFORM + ' / ' + caseId + ' / ' + family + ' PASS\n');
    }
  }

}

if (missing.length > 0) {
  process.stderr.write('native-walk: no report within ' + TIMEOUT_S + 's for: ' + missing.join(', ') + '\n');
  process.exit(1);
}
if (obscured.length > 0) {
  process.stderr.write('native-walk: another window had focus for: ' + obscured.join(', ') + '\n');
  process.exit(1);
}
process.stdout.write('native-walk: ' + CASES.length + ' reports, ' + (CASES.length * FAMILIES.length) + ' family screenshots\n');
