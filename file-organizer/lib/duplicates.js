import { EventEmitter } from 'events';
import fs from 'fs/promises';
import { createReadStream } from 'fs';
import crypto from 'crypto';
import path from 'path';

function calculateHash(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', (err) => reject(err));
  });
}

export class DuplicateFinder extends EventEmitter {
  async find(directory) {
    this.emit('scan-start', { directory });

    try {
      const entries = await fs.readdir(directory, { recursive: true });
      const files = [];

      for (const entry of entries) {
        const fullPath = path.join(directory, entry);
        try {
          const stat = await fs.stat(fullPath);
          if (stat.isFile()) {
            files.push({ path: fullPath, size: stat.size });
          }
        } catch {
          // skip inaccessible files
        }
      }

      const totalFiles = files.length;
      const hashMap = new Map();

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        try {
          const hash = await calculateHash(file.path);
          if (!hashMap.has(hash)) {
            hashMap.set(hash, []);
          }
          hashMap.get(hash).push({ path: file.path, size: file.size });
        } catch {
          // skip files that can't be read
        }
        this.emit('file-processed', { processed: i + 1, total: totalFiles });
      }

      const duplicateGroups = [];
      let totalWastedSpace = 0;

      for (const [hash, filePaths] of hashMap) {
        if (filePaths.length > 1) {
          const fileSize = filePaths[0].size;
          const wastedSpace = fileSize * (filePaths.length - 1);
          totalWastedSpace += wastedSpace;
          duplicateGroups.push({
            hash,
            files: filePaths.map((f) => f.path),
            fileSize,
            wastedSpace,
          });
        }
      }

      const result = { duplicateGroups, totalWastedSpace, totalFiles };
      this.emit('duplicates-found', result);
      return result;
    } catch (error) {
      if (error.code === 'ENOENT') {
        console.error(`❌ Error: Directory not found: ${directory}`);
        process.exit(1);
      } else if (error.code === 'EACCES') {
        console.error(`❌ Error: Permission denied: ${directory}`);
        process.exit(1);
      } else {
        console.error(`❌ Error: ${error.message}`);
        process.exit(1);
      }
    }
  }
}
