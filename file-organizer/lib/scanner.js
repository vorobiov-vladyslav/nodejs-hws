import { EventEmitter } from 'events';
import fs from 'fs/promises';
import path from 'path';

export class Scanner extends EventEmitter {
  async scan(directory) {
    this.emit('scan-start', { directory });

    try {
      const entries = await fs.readdir(directory, { recursive: true });
      const totalEntries = entries.length;
      let processed = 0;

      const stats = {
        totalFiles: 0,
        totalSize: 0,
        byExtension: new Map(),
        byAge: { last7days: 0, last30days: 0, last90days: 0, older: 0 },
        topLargest: [],
        oldestFile: null,
      };

      const now = Date.now();

      for (const entry of entries) {
        const fullPath = path.join(directory, entry);
        try {
          const fileStat = await fs.stat(fullPath);
          if (!fileStat.isFile()) continue;

          stats.totalFiles++;
          stats.totalSize += fileStat.size;

          const ext = path.extname(fullPath).toLowerCase() || '(no extension)';
          if (!stats.byExtension.has(ext)) {
            stats.byExtension.set(ext, { count: 0, totalSize: 0 });
          }
          const extData = stats.byExtension.get(ext);
          extData.count++;
          extData.totalSize += fileStat.size;

          const ageMs = now - fileStat.mtime.getTime();
          const ageDays = ageMs / (1000 * 60 * 60 * 24);

          if (ageDays <= 7) {
            stats.byAge.last7days++;
          } else if (ageDays <= 30) {
            stats.byAge.last30days++;
          } else if (ageDays <= 90) {
            stats.byAge.last90days++;
          } else {
            stats.byAge.older++;
          }

          stats.topLargest.push({ path: fullPath, size: fileStat.size });
          stats.topLargest.sort((a, b) => b.size - a.size);
          if (stats.topLargest.length > 3) stats.topLargest.length = 3;

          if (!stats.oldestFile || fileStat.mtime < stats.oldestFile.mtime) {
            stats.oldestFile = { path: fullPath, mtime: fileStat.mtime };
          }

          processed++;
          this.emit('file-found', { file: fullPath, processed, total: totalEntries });
        } catch (err) {
          if (err.code === 'EACCES') {
            this.emit('error-file', { file: fullPath, message: `Permission denied: ${fullPath}` });
          }
        }
      }

      this.emit('scan-complete', stats);
      return stats;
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
