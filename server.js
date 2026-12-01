/* ============================================================
   ENGIE Picnic registration server

   - Zero external dependencies
   - Saves to data/registrations.csv
   - Validates all selections on the server
   - Allows only explicitly listed public files

   Run:
     npm start
   ============================================================ */

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const CONFIG = require('./js/config.js');

const PORT = process.env.PORT || 3000;

/*
 * By default the application is available only on this computer.
 * Set HOST to an appropriate address only after adding proper
 * authentication and access controls.
 */
const HOST = process.env.HOST || '127.0.0.1';

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const CSV_FILE = path.join(DATA_DIR, 'registrations.csv');

const HEADERS = [
  'Timestamp',
  'EmpID',
  'Name',
  'Mobile',
  'Gender',
  'Route',
  'PickupLocation',
  'Food',
  'Shift',
  'TravelDays'
];

const FIELDS = [
  'empId',
  'name',
  'mobile',
  'gender',
  'route',
  'pickup',
  'food',
  'shift',
  'days'
];

const MAX_BODY_BYTES = 16 * 1024;

/*
 * Only these files are served. The CSV, server code, package
 * files, and any other local files are not publicly served.
 */
const PUBLIC_FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/css/style.css': ['css/style.css', 'text/css; charset=utf-8'],
  '/js/config.js': ['js/config.js', 'text/javascript; charset=utf-8'],
  '/js/app.js': ['js/app.js', 'text/javascript; charset=utf-8']
};

function sendJSON(res, status, payload) {
  if (res.writableEnded) return;

  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });

  res.end(JSON.stringify(payload));
}

function sendText(res, status, message) {
  if (res.writableEnded) return;

  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });

  res.end(message);
}

/* Standard CSV quoting. */
function csvEscape(value) {
  const text = String(value);
  return /[",\r\n]/.test(text)
    ? `"${text.replace(/"/g, '""')}"`
    : text;
}

/*
 * Handles commas, quoted cells, escaped quotes, and line breaks.
 * Existing files from the original server remain compatible.
 */
function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;

      row.push(cell);
      cell = '';

      if (row.length > 1 || row[0]) {
        rows.push(row);
      }

      row = [];
    } else {
      cell += ch;
    }
  }

  if (quoted) {
    throw new Error('CSV contains an unclosed quoted field.');
  }

  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

function ensureStore() {
  fs.mkdirSync(DATA_DIR, {
    recursive: true,
    mode: 0o700
  });

  try {
    /*
     * wx creates a new file only if it does not exist.
     * Existing registration data is never overwritten.
     */
    fs.writeFileSync(
      CSV_FILE,
      HEADERS.join(',') + '\n',
      { encoding: 'utf8', flag: 'wx', mode: 0o600 }
    );
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
  }
}

function readAll() {
  const content = fs.readFileSync(CSV_FILE, 'utf8');
  const rows = parseCSV(content);

  if (!rows.length) {
    throw new Error('Registration CSV is empty or invalid.');
  }

  /*
   * Check the header rather than silently interpreting an
   * unrelated CSV file as registration data.
   */
  const actualHeader = rows[0].map((value, index) =>
    index === 0 ? value.replace(/^\uFEFF/, '') : value
  );

  if (
    actualHeader.length !== HEADERS.length ||
    actualHeader.some((value, index) => value !== HEADERS[index])
  ) {
    throw new Error('Registration CSV header does not match expected format.');
  }

  return rows.slice(1).map((row, index) => {
    if (row.length !== HEADERS.length) {
      throw new Error(`Invalid CSV row at line ${index + 2}.`);
    }

    return {
      time: row[0],
      empId: row[1],
      name: row[2],
      mobile: row[3],
      gender: row[4],
      route: row[5],
      pickup: row[6],
      food: row[7],
      shift: row[8],
      days: row[9]
    };
  });
}

function normalizeRegistration(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Invalid registration data.');
  }

  const result = {};

  for (const field of FIELDS) {
    if (typeof input[field] !== 'string') {
      throw new Error('Please fill in every field.');
    }

    const value = input[field]
      .replace(/[\r\n]+/g, ' ')
      .trim();

    if (!value) {
      throw new Error('Please fill in every field.');
    }

    if (value.length > 120) {
      throw new Error('Each field must be 120 characters or fewer.');
    }

    /*
     * Reject spreadsheet-formula prefixes in user-provided text.
     * This prevents newly saved values from being interpreted as
     * formulas when opening the CSV in spreadsheet software.
     */
    if (/^[=+\-@\t\r]/.test(value)) {
      throw new Error(`${field} starts with an unsupported character.`);
    }

    result[field] = value;
  }

  if (!/^[6-9]\d{9}$/.test(result.mobile)) {
    throw new Error('Enter a valid 10-digit mobile number.');
  }

  if (!CONFIG.gender.includes(result.gender)) {
    throw new Error('Please select a valid gender option.');
  }

  if (!CONFIG.routes.includes(result.route)) {
    throw new Error('Please select a valid route.');
  }

  const allowedPickups = CONFIG.pickupsByRoute[result.route] || [];

  if (!allowedPickups.includes(result.pickup)) {
    throw new Error('The pickup location does not match the selected route.');
  }

  if (!CONFIG.food.includes(result.food)) {
    throw new Error('Please select a valid food preference.');
  }

  if (!CONFIG.extra1.options.includes(result.shift)) {
    throw new Error(`Please select a valid ${CONFIG.extra1.label}.`);
  }

  if (!CONFIG.extra2.options.includes(result.days)) {
    throw new Error(`Please select a valid ${CONFIG.extra2.label}.`);
  }

  return result;
}

function handleRegister(req, res) {
  let body = '';
  let size = 0;
  let tooLarge = false;

  req.setEncoding('utf8');

  req.on('data', chunk => {
    size += Buffer.byteLength(chunk, 'utf8');

    if (size > MAX_BODY_BYTES) {
      if (!tooLarge) {
        tooLarge = true;
        sendJSON(res, 413, { error: 'Request is too large.' });
      }
      return;
    }

    body += chunk;
  });

  req.on('end', () => {
    if (tooLarge || res.writableEnded) return;

    let parsed;

    try {
      parsed = JSON.parse(body);
    } catch {
      return sendJSON(res, 400, { error: 'Invalid JSON data.' });
    }

    let registration;

    try {
      registration = normalizeRegistration(parsed);
    } catch (err) {
      return sendJSON(res, 400, { error: err.message });
    }

    try {
      const registrations = readAll();

      const duplicate = registrations.some(
        row =>
          row.empId.toLowerCase() === registration.empId.toLowerCase()
      );

      if (duplicate) {
        return sendJSON(res, 409, {
          error: 'This Employee ID is already registered.'
        });
      }

      const timestamp = new Date().toISOString();

      const line = [
        timestamp,
        registration.empId,
        registration.name,
        registration.mobile,
        registration.gender,
        registration.route,
        registration.pickup,
        registration.food,
        registration.shift,
        registration.days
      ]
        .map(csvEscape)
        .join(',');

      /*
       * Synchronous read/check/append keeps duplicate checking
       * and saving together within this single Node process.
       */
      fs.appendFileSync(CSV_FILE, line + '\n', 'utf8');

      return sendJSON(res, 201, {
        ok: true,
        message: 'Registration saved successfully.'
      });
    } catch (err) {
      console.error('Registration save failed:', err);

      return sendJSON(res, 500, {
        error: 'Could not save the registration. Contact the administrator.'
      });
    }
  });

  req.on('error', err => {
    console.error('Request error:', err.message);

    if (!res.writableEnded) {
      sendJSON(res, 400, { error: 'Request could not be read.' });
    }
  });
}

function serveStatic(req, res, pathname) {
  const entry = PUBLIC_FILES[pathname];

  if (!entry) {
    return sendText(res, 404, 'Not found.');
  }

  const [relativeFile, contentType] = entry;
  const filePath = path.join(ROOT, relativeFile);

  fs.readFile(filePath, (err, content) => {
    if (err) {
      console.error('Static file error:', err.message);
      return sendText(res, 404, 'Not found.');
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': content.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin'
    });

    if (req.method === 'HEAD') {
      return res.end();
    }

    res.end(content);
  });
}

/* Fail early if the storage directory is not writable. */
try {
  ensureStore();
  readAll();
} catch (err) {
  console.error('Cannot initialize registration storage:', err.message);
  process.exit(1);
}

const server = http.createServer((req, res) => {
  let pathname;

  try {
    pathname = new URL(req.url, 'http://localhost').pathname;
  } catch {
    return sendText(res, 400, 'Invalid request.');
  }

  if (pathname === '/api/registrations') {
    if (req.method !== 'GET') {
      return sendJSON(res, 405, { error: 'Method not allowed.' });
    }

    try {
      return sendJSON(res, 200, readAll());
    } catch (err) {
      console.error('Registration read failed:', err);

      return sendJSON(res, 500, {
        error: 'Could not load registrations. Contact the administrator.'
      });
    }
  }

  if (pathname === '/api/register') {
    if (req.method !== 'POST') {
      return sendJSON(res, 405, { error: 'Method not allowed.' });
    }

    return handleRegister(req, res);
  }

  if (pathname.startsWith('/api/')) {
    return sendJSON(res, 404, { error: 'Unknown API endpoint.' });
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendText(res, 405, 'Method not allowed.');
  }

  return serveStatic(req, res, pathname);
});

server.listen(PORT, HOST, () => {
  console.log(`Registration portal: http://${HOST}:${PORT}`);
  console.log(`CSV storage: ${CSV_FILE}`);
});
