import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const publicDirectory = new URL('./public/', import.meta.url);
const googleFormEndpoint = 'https://docs.google.com/forms/d/e/1FAIpQLSeTWLkazJYy9fRPgvPDYwy7WTqpYYeC2YEfGKknYQ4XVd-z3Q/formResponse';
const googleFormEntries = {
  name: 'entry.522060518',
  joiningDate: 'entry.1495243921',
  phone: 'entry.1690031308',
  alternatePhone: 'entry.1242770477',
  exam: 'entry.459777826',
  idNumber: 'entry.1592282286',
  address: 'entry.881749732',
};
const maxApplicationBytes = 16 * 1024;

const staticFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/main.js', ['main.js', 'text/javascript; charset=utf-8']],
  ['/assets/library.webp', ['assets/library.webp', 'image/webp']],
  ['/assets/study.webp', ['assets/study.webp', 'image/webp']],
  ['/assets/favicon.png', ['assets/favicon.png', 'image/png']],
  ['/assets/dm-sans.woff2', ['assets/dm-sans.woff2', 'font/woff2']],
  ['/assets/playfair.woff2', ['assets/playfair.woff2', 'font/woff2']],
  ['/assets/playfair-italic.woff2', ['assets/playfair-italic.woff2', 'font/woff2']],
  ['/assets/icons.woff2', ['assets/icons.woff2', 'font/woff2']],
]);

function sendError(response, status, message) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify({ error: message }));
}

async function submitApplication(request, response) {
  if (request.headers['sec-fetch-site'] === 'cross-site') return sendError(response, 403, 'Open the joining form directly.');
  const contentType = request.headers['content-type'] ?? '';
  if (contentType.split(';', 1)[0].trim().toLowerCase() !== 'application/x-www-form-urlencoded') {
    return sendError(response, 415, 'Use the joining form to submit your application.');
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxApplicationBytes) {
      response.setHeader('Connection', 'close');
      request.resume();
      return sendError(response, 413, 'The application is too large.');
    }
    chunks.push(chunk);
  }

  const form = new URLSearchParams(Buffer.concat(chunks).toString('utf8'));

  const fields = {};
  for (const [name, limit] of Object.entries({
    name: 100, joiningDate: 10, phone: 24, alternatePhone: 24, exam: 120, idNumber: 40, address: 500,
  })) {
    const value = form.get(name);
    fields[name] = typeof value === 'string' ? value.trim() : '';
    if (fields[name].length > limit) return sendError(response, 400, 'One of the answers is too long.');
  }
  if (['name', 'joiningDate', 'phone', 'idNumber', 'address'].some((name) => !fields[name])) {
    return sendError(response, 400, 'Complete the required fields.');
  }
  const date = new Date(fields.joiningDate + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.joiningDate) || !Number.isFinite(date.valueOf()) ||
      date.toISOString().slice(0, 10) !== fields.joiningDate || date.getUTCFullYear() < 1) {
    return sendError(response, 400, 'Enter a valid joining date.');
  }
  if ([fields.phone, fields.alternatePhone].some((value) =>
    value && (!/^\+?[\d ().-]+$/.test(value) || !/^\d{10,15}$/.test(value.replace(/\D/g, ''))))) {
    return sendError(response, 400, 'Enter phone numbers with 10 to 15 digits.');
  }

  const googleAnswers = new URLSearchParams({ fvv: '1', pageHistory: '0' });
  for (const [field, entry] of Object.entries(googleFormEntries)) {
    if (field !== 'joiningDate' && fields[field]) googleAnswers.set(entry, fields[field]);
  }
  const [year, month, day] = fields.joiningDate.split('-');
  const dateEntry = googleFormEntries.joiningDate;
  googleAnswers.set(`${dateEntry}_year`, year);
  googleAnswers.set(`${dateEntry}_month`, month);
  googleAnswers.set(`${dateEntry}_day`, day);

  try {
    const result = await fetch(googleFormEndpoint, {
      method: 'POST',
      body: googleAnswers,
      redirect: 'error',
      signal: AbortSignal.timeout(25_000),
    });
    const confirmation = result.ok ? await result.text() : '';
    // Google can return HTTP 200 for the form page or an error page.
    const saved = /<div\b[^>]*\bclass=["'][^"']*\b(?:vHW8K|freebirdFormviewerViewResponseConfirmationMessage)\b[^"']*["']/i.test(confirmation);
    if (saved && !/<form\b[^>]*\baction=["'][^"']*\/formResponse\b/i.test(confirmation)) {
      response.writeHead(201, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return response.end(JSON.stringify({ submitted: true }));
    }
  } catch {
    // Google may have received the request before the connection failed.
  }
  return sendError(response, 502, 'Submission could not be confirmed. Contact the library for help.');
}

export async function handleRequest(request, response, path = new URL(request.url, 'http://localhost').pathname) {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'");

  try {
    if (path === '/api/applications' && request.method === 'GET') {
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return response.end(JSON.stringify({ available: true }));
    }
    if (path === '/api/applications' && request.method === 'POST') {
      return await submitApplication(request, response);
    }
    const asset = staticFiles.get(path);

    if (asset && (request.method === 'GET' || request.method === 'HEAD')) {
      const [file, type] = asset;
      const content = await readFile(new URL(file, publicDirectory));

      response.writeHead(200, {
        'Content-Type': type,
        'Content-Length': content.length,
        'Cache-Control': type.startsWith('text/html') ? 'no-cache' : 'public, max-age=3600',
      });
      return response.end(request.method === 'HEAD' ? undefined : content);
    }

    return sendError(response, 404, 'Page not found.');
  } catch {
    if (!response.headersSent && !response.destroyed) {
      return sendError(response, 500, 'The library page could not be loaded. Please try again.');
    }
    response.end();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000);
  createServer(handleRequest).listen(port, '0.0.0.0', () => {
    console.log(`The Shivalik Library is listening on port ${port}.`);
  });
}
