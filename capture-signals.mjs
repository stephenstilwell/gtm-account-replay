import { execFile } from 'node:child_process';
import { open, unlink } from 'node:fs/promises';
import { promisify } from 'node:util';
import { captureSchema, importSignals } from './docs/model.mjs';

const [output, ...companyIds] = process.argv.slice(2);
if (!output?.endsWith('.json') || companyIds.length < 1 || companyIds.length > 10
    || companyIds.some((id) => !/^[1-9]\d{0,14}$/.test(id))) {
  console.error('Usage: node capture-signals.mjs <output.json> <company-id> [company-id ...]');
  process.exit(1);
}

const maxBytes = 2 * 1024 * 1024;
let file;
try {
  // Reserve the requested destination before making a potentially billable call.
  file = await open(output, 'wx');
  const args = ['signals', '--company-ids', ...companyIds, '-f', 'json'];
  // cmd.exe lets the Windows gtm.cmd shim resolve on PATH. Only validated numeric IDs reach it.
  const windows = process.platform === 'win32';
  const run = promisify(execFile);
  const { stdout } = await run(
    windows ? process.env.ComSpec || 'cmd.exe' : 'gtm',
    windows ? ['/d', '/c', 'gtm', ...args] : args,
    { timeout: 120_000, maxBuffer: maxBytes, windowsHide: true },
  ).catch(() => {
    throw new Error('GTM CLI did not return a successful response. Check your CLI install, sign-in, and company IDs.');
  });
  const capturedAt = new Date().toISOString();
  const signals = JSON.parse(stdout);
  importSignals(signals);
  const content = JSON.stringify({ schema: captureSchema, capturedAt, signals }) + '\n';
  if (Buffer.byteLength(content) > maxBytes) throw new Error('The capture exceeds the 2 MB import limit. Retry with fewer companies.');
  await file.writeFile(content, 'utf8');
  await file.close();
  console.log(`Saved ${companyIds.length} requested companies to ${output} at ${capturedAt}.`);
} catch (error) {
  if (file) {
    await file.close().catch(() => {});
    await unlink(output).catch(() => {});
  }
  const message = error.code === 'EEXIST' ? 'Choose a new output filename. This capture already exists.'
    : error instanceof SyntaxError ? 'GTM CLI returned malformed JSON.' : error.message;
  console.error(message);
  process.exitCode = 1;
}
