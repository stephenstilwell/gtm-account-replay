import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { importBatch } from '../docs/model.mjs';

const command = fileURLToPath(new URL('../capture-signals.mjs', import.meta.url));

test('capture command invokes the CLI once, timestamps the response, and protects existing files', async (t) => {
  const root = tmpdir();
  const fixture = await mkdtemp(join(root, 'account-replay-capture-'));
  t.after(async () => {
    if (fixture.startsWith(join(root, 'account-replay-capture-'))) {
      await rm(fixture, { recursive: true, force: true });
    }
  });
  await writeFile(join(fixture, 'gtm-fixture.cjs'), `
    const fs = require('node:fs');
    fs.appendFileSync('cli-calls.txt', process.argv.slice(2).join(' ') + '\\n');
    if (process.argv.includes('999')) process.exit(1);
    console.log(JSON.stringify({ results: [{ company: { zoominfoCompanyId: 123, name: 'Example' }, signals: [] }] }));
  `);
  if (process.platform === 'win32') {
    await writeFile(join(fixture, 'gtm.cmd'), `@"${process.execPath}" "%~dp0gtm-fixture.cjs" %*\r\n`);
  } else {
    await writeFile(join(fixture, 'gtm'), '#!/bin/sh\nexec node "$(dirname "$0")/gtm-fixture.cjs" "$@"\n', { mode: 0o700 });
  }
  const run = (...args) => spawnSync(process.execPath, [command, ...args], {
    cwd: fixture,
    env: { ...process.env, PATH: [fixture, process.env.PATH].join(delimiter) },
    encoding: 'utf8',
    timeout: 5000,
  });

  const result = run('signals-baseline.json', '123');
  assert.equal(result.status, 0, result.stderr);
  const captured = JSON.parse(await readFile(join(fixture, 'signals-baseline.json'), 'utf8'));
  assert.equal(importBatch([captured]).accounts[0].name, 'Example');
  assert.match(captured.capturedAt, /\.\d{3}Z$/);
  assert.equal(run('signals-baseline.json', '123').status, 1);
  assert.equal(await readFile(join(fixture, 'cli-calls.txt'), 'utf8'), 'signals --company-ids 123 -f json\n');
  assert.equal(run('signals-failed.json', '999').status, 1);
  await assert.rejects(readFile(join(fixture, 'signals-failed.json')), { code: 'ENOENT' });
});
