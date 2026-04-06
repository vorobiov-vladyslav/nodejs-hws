import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { DuplicateFinder } from '../lib/duplicates.js';
import { createFixtures, cleanFixtures, FIXTURES_DIR } from './setup.js';

describe('DuplicateFinder', () => {
  before(() => createFixtures());
  after(() => cleanFixtures());

  it('should find one duplicate group', async () => {
    const finder = new DuplicateFinder();
    const result = await finder.find(FIXTURES_DIR);

    assert.equal(result.duplicateGroups.length, 1);
  });

  it('should identify original.txt and copy.txt as duplicates', async () => {
    const finder = new DuplicateFinder();
    const result = await finder.find(FIXTURES_DIR);

    const group = result.duplicateGroups[0];
    const filenames = group.files.map((f) => f.split('/').pop()).sort();

    assert.deepEqual(filenames, ['copy.txt', 'original.txt']);
  });

  it('should calculate wasted space', async () => {
    const finder = new DuplicateFinder();
    const result = await finder.find(FIXTURES_DIR);

    assert.ok(result.totalWastedSpace > 0);
    assert.equal(result.duplicateGroups[0].wastedSpace, result.duplicateGroups[0].fileSize);
  });

  it('should emit events', async () => {
    const finder = new DuplicateFinder();
    const events = [];

    finder.on('scan-start', () => events.push('start'));
    finder.on('duplicates-found', () => events.push('found'));

    await finder.find(FIXTURES_DIR);

    assert.deepEqual(events, ['start', 'found']);
  });
});
