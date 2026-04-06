import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs/promises';
import path from 'path';
import { Cleaner } from '../lib/cleanup.js';
import { createFixtures, cleanFixtures, FIXTURES_DIR } from './setup.js';

describe('Cleaner', () => {
  before(() => createFixtures());
  after(() => cleanFixtures());

  it('should find old files in dry-run mode', async () => {
    const cleaner = new Cleaner();
    const result = await cleaner.run(FIXTURES_DIR, 90, false);

    assert.equal(result.deleted, 0);
    assert.ok(result.oldFiles.length >= 1);
    assert.ok(result.oldFiles.some((f) => f.path.includes('old-report.pdf')));
  });

  it('should not find recent files as old', async () => {
    const cleaner = new Cleaner();
    const result = await cleaner.run(FIXTURES_DIR, 90, false);

    const filenames = result.oldFiles.map((f) => f.path);
    assert.ok(!filenames.some((f) => f.includes('app.js')));
  });

  it('should delete files when confirmed', async () => {
    // Create a temporary old file to delete
    const tempFile = path.join(FIXTURES_DIR, 'temp-old.txt');
    await fs.writeFile(tempFile, 'to be deleted');
    const oldDate = new Date(Date.now() - 200 * 24 * 60 * 60 * 1000);
    await fs.utimes(tempFile, oldDate, oldDate);

    const cleaner = new Cleaner();
    const result = await cleaner.run(FIXTURES_DIR, 150, true);

    assert.ok(result.deleted >= 1);
    assert.ok(result.freedSpace > 0);

    // Verify file was actually deleted
    await assert.rejects(() => fs.access(tempFile));
  });

  it('should emit cleanup events', async () => {
    const cleaner = new Cleaner();
    const events = [];

    cleaner.on('cleanup-start', () => events.push('start'));
    cleaner.on('cleanup-complete', () => events.push('complete'));

    await cleaner.run(FIXTURES_DIR, 90, false);

    assert.deepEqual(events, ['start', 'complete']);
  });
});
