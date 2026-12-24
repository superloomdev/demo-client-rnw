// Info: Receives walker reports and holds the current walk command.
// `POST /report` writes `<platform>-<theme>-<scheme>[-<brand>][-<family>].json`
// and answers 200 with the file name; `GET /health` answers 200; `GET /reports`
// lists what was received. `POST /command` stores `{ theme, scheme, family }` (or
// `null`) and `GET /command` returns it: an app in autopilot mode polls it
// instead of receiving a deep link (iOS confirms custom-scheme links with a
// dialog no simulator command can tap). CORS is open so the web walker (a
// different origin) can post. Used by the native gate on CI and by the web
// e2e walker test.
//
// Usage: node scripts/walk-server.js [--port 8787] [--out test-results/walk]

import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { reportName } from './walk-matrix.js';

const arg = function (flag, fallback) {

  // Find the flag in the arguments
  const index = process.argv.indexOf(flag);

  // Return the value after the flag, or the fallback
  return index === -1 ? fallback : process.argv[index + 1];
};
const PORT = Number(arg('--port', '8787'));
const OUT = resolve(arg('--out', 'test-results/walk'));
const received = [];
let command = null;

mkdirSync(OUT, { recursive: true });

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, GET, OPTIONS',
  'access-control-allow-headers': 'content-type'
};


const server = createServer(function (req, res) {

  // Read the path without its query
  const path = req.url.split('?')[0];

  // Preflight
  if (req.method === 'OPTIONS') {
    // Answer with the headers alone
    res.writeHead(204, CORS);
    res.end();

    // The request is done
    return;
  }

  // Health and the received list
  if (req.method === 'GET' && path === '/health') {
    // Answer that the server runs
    res.writeHead(200, Object.assign({ 'content-type': 'text/plain' }, CORS));
    res.end('ok');

    // The request is done
    return;
  }

  // Send the list of the received reports
  if (req.method === 'GET' && path === '/reports') {
    // Answer with the names of the files
    res.writeHead(200, Object.assign({ 'content-type': 'application/json' }, CORS));
    res.end(JSON.stringify(received));

    // The request is done
    return;
  }

  // The current command
  if (req.method === 'GET' && path === '/command') {
    // Answer with the command, or with null
    res.writeHead(200, Object.assign({ 'content-type': 'application/json' }, CORS));
    res.end(JSON.stringify(command));

    // The request is done
    return;
  }

  // Take a new command
  if (req.method === 'POST' && path === '/command') {
    // Collect the body
    let body = '';
    req.on('data', function (chunk) {
      // Add the part to the body
      body += chunk;
    });
    req.on('end', function () {
      // Read the body as JSON
      try {
        command = JSON.parse(body);
      } catch {
        // Refuse a body that is not JSON
        res.writeHead(400, CORS);
        res.end('body is not JSON');

        // Keep the old command
        return;
      }

      // Answer with the new command
      process.stdout.write('walk-server: command ' + JSON.stringify(command) + '\n');
      res.writeHead(200, Object.assign({ 'content-type': 'application/json' }, CORS));
      res.end(JSON.stringify(command));
    });

    // The answer follows when the body is complete
    return;
  }

  // A report
  if (req.method === 'POST' && path === '/report') {
    // Collect the body
    let body = '';
    req.on('data', function (chunk) {
      // Add the part to the body
      body += chunk;
    });
    req.on('end', function () {
      // Hold the parsed report
      let report;

      // Read the body as JSON
      try {
        report = JSON.parse(body);
      } catch {
        // Refuse a body that is not JSON
        res.writeHead(400, CORS);
        res.end('body is not JSON');

        // Save nothing
        return;
      }

      // Hold the name of the file
      let name;

      // Build the name from the report
      try {
        name = reportName(report);
      } catch (error) {
        // Refuse a report with an unsafe name
        res.writeHead(400, CORS);
        res.end(error.message);

        // Save nothing
        return;
      }

      // Save the report and answer with its name
      writeFileSync(join(OUT, name), JSON.stringify(report, null, 2) + '\n');
      received.push(name);
      process.stdout.write('walk-server: received ' + name + '\n');
      res.writeHead(200, Object.assign({ 'content-type': 'application/json' }, CORS));
      res.end(JSON.stringify({ received: name }));
    });

    // The answer follows when the body is complete
    return;
  }

  // Refuse each other request
  res.writeHead(404, CORS);
  res.end('not found');

});

server.listen(PORT, function () {
  // Say where the server listens
  process.stdout.write('walk-server listening on http://localhost:' + PORT + ' -> ' + OUT + '\n');
});
