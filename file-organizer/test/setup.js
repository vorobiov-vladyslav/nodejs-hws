import fs from 'fs/promises';
import path from 'path';

const FIXTURES_DIR = new URL('./fixtures/', import.meta.url).pathname;

export async function createFixtures() {
  await fs.rm(FIXTURES_DIR, { recursive: true, force: true });
  await fs.mkdir(FIXTURES_DIR, { recursive: true });
  await fs.mkdir(path.join(FIXTURES_DIR, 'subdir'), { recursive: true });

  // Text files
  await fs.writeFile(path.join(FIXTURES_DIR, 'readme.txt'), 'Hello world');
  await fs.writeFile(path.join(FIXTURES_DIR, 'notes.md'), '# Notes\nSome notes here');

  // Code files
  await fs.writeFile(path.join(FIXTURES_DIR, 'app.js'), 'console.log("hi")');
  await fs.writeFile(path.join(FIXTURES_DIR, 'style.css'), 'body { margin: 0; }');

  // Image-like files (just text with image extensions)
  await fs.writeFile(path.join(FIXTURES_DIR, 'photo.jpg'), 'fake-image-data-1234');
  await fs.writeFile(path.join(FIXTURES_DIR, 'icon.png'), 'fake-png-data');

  // Archive-like file
  await fs.writeFile(path.join(FIXTURES_DIR, 'backup.zip'), 'fake-zip-data');

  // Duplicate files (identical content)
  await fs.writeFile(path.join(FIXTURES_DIR, 'original.txt'), 'duplicate content here');
  await fs.writeFile(path.join(FIXTURES_DIR, 'subdir', 'copy.txt'), 'duplicate content here');

  // Old file (backdate modification time by 120 days)
  const oldFilePath = path.join(FIXTURES_DIR, 'old-report.pdf');
  await fs.writeFile(oldFilePath, 'old pdf content');
  const oldDate = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000);
  await fs.utimes(oldFilePath, oldDate, oldDate);

  return FIXTURES_DIR;
}

export async function cleanFixtures() {
  await fs.rm(FIXTURES_DIR, { recursive: true, force: true });
}

export { FIXTURES_DIR };
