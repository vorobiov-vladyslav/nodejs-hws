import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Scanner } from '../lib/scanner.js';
import { createFixtures, cleanFixtures, FIXTURES_DIR } from './setup.js';

describe('Scanner', () => {
  before(() => createFixtures());
  after(() => cleanFixtures());

  it('should count all files recursively', async () => {
    const scanner = new Scanner();
    const stats = await scanner.scan(FIXTURES_DIR);

    assert.equal(stats.totalFiles, 10);
  });

  it('should group files by extension', async () => {
    const scanner = new Scanner();
    const stats = await scanner.scan(FIXTURES_DIR);

    assert.ok(stats.byExtension.has('.txt'));
    assert.ok(stats.byExtension.has('.js'));
    assert.ok(stats.byExtension.has('.jpg'));
  });

  it('should find the top largest files', async () => {
    const scanner = new Scanner();
    const stats = await scanner.scan(FIXTURES_DIR);

    assert.ok(stats.topLargest.length > 0);
    assert.ok(stats.topLargest.length <= 3);
    // sorted descending
    for (let i = 1; i < stats.topLargest.length; i++) {
      assert.ok(stats.topLargest[i - 1].size >= stats.topLargest[i].size);
    }
  });

  it('should find the oldest file', async () => {
    const scanner = new Scanner();
    const stats = await scanner.scan(FIXTURES_DIR);

    assert.ok(stats.oldestFile);
    assert.ok(stats.oldestFile.path.includes('old-report.pdf'));
  });

  it('should categorize files by age', async () => {
    const scanner = new Scanner();
    const stats = await scanner.scan(FIXTURES_DIR);

    assert.ok(stats.byAge.older >= 1); // old-report.pdf
    assert.ok(stats.byAge.last7days >= 1); // recently created files
  });

  it('should emit scan-start and scan-complete events', async () => {
    const scanner = new Scanner();
    const events = [];

    scanner.on('scan-start', () => events.push('start'));
    scanner.on('scan-complete', () => events.push('complete'));

    await scanner.scan(FIXTURES_DIR);

    assert.deepEqual(events, ['start', 'complete']);
  });
});
