import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs/promises';
import path from 'path';
import { Organizer } from '../lib/organizer.js';
import { createFixtures, cleanFixtures, FIXTURES_DIR } from './setup.js';

const OUTPUT_DIR = new URL('./organized-output/', import.meta.url).pathname;

describe('Organizer', () => {
  before(() => createFixtures());

  after(async () => {
    await cleanFixtures();
    await fs.rm(OUTPUT_DIR, { recursive: true, force: true });
  });

  it('should create category folders', async () => {
    const organizer = new Organizer();
    await organizer.organize(FIXTURES_DIR, OUTPUT_DIR);

    const folders = await fs.readdir(OUTPUT_DIR);
    assert.ok(folders.includes('Documents'));
    assert.ok(folders.includes('Images'));
    assert.ok(folders.includes('Code'));
    assert.ok(folders.includes('Archives'));
    assert.ok(folders.includes('Videos'));
    assert.ok(folders.includes('Other'));
  });

  it('should sort files into correct categories', async () => {
    const docs = await fs.readdir(path.join(OUTPUT_DIR, 'Documents'));
    assert.ok(docs.includes('readme.txt'));
    assert.ok(docs.includes('notes.md'));
    assert.ok(docs.includes('old-report.pdf'));

    const images = await fs.readdir(path.join(OUTPUT_DIR, 'Images'));
    assert.ok(images.includes('photo.jpg'));
    assert.ok(images.includes('icon.png'));

    const code = await fs.readdir(path.join(OUTPUT_DIR, 'Code'));
    assert.ok(code.includes('app.js'));
    assert.ok(code.includes('style.css'));

    const archives = await fs.readdir(path.join(OUTPUT_DIR, 'Archives'));
    assert.ok(archives.includes('backup.zip'));
  });

  it('should copy file contents correctly', async () => {
    const content = await fs.readFile(path.join(OUTPUT_DIR, 'Code', 'app.js'), 'utf-8');
    assert.equal(content, 'console.log("hi")');
  });

  it('should handle duplicate filenames', async () => {
    const docs = await fs.readdir(path.join(OUTPUT_DIR, 'Documents'));
    // original.txt and copy.txt both have .txt — but different names, so no collision
    // Let's verify by running organize again into the same output
    const organizer = new Organizer();
    await organizer.organize(FIXTURES_DIR, OUTPUT_DIR);

    const docsAfter = await fs.readdir(path.join(OUTPUT_DIR, 'Documents'));
    // Should have renamed duplicates with (1) suffix
    assert.ok(docsAfter.some((f) => f.includes('(1)')));
  });

  it('should report correct summary', async () => {
    const organizer = new Organizer();
    const result = await organizer.organize(FIXTURES_DIR, OUTPUT_DIR);

    assert.ok(result.totalFiles > 0);
    assert.ok(result.totalCopiedSize > 0);
    assert.ok(result.summary.Documents > 0);
    assert.ok(result.summary.Images > 0);
  });
});
