import { EventEmitter } from 'events';
import fs from 'fs/promises';
import path from 'path';

export class Cleaner extends EventEmitter {
  async run(directory, olderThanDays, confirm = false) {
    this.emit('cleanup-start', { directory, olderThanDays, confirm });

    try {
      const entries = await fs.readdir(directory, { recursive: true });
      const now = Date.now();
      const oldFiles = [];

      for (const entry of entries) {
        const fullPath = path.join(directory, entry);
        try {
          const stat = await fs.stat(fullPath);
          if (!stat.isFile()) continue;

          const ageMs = now - stat.mtime.getTime();
          const daysOld = Math.floor(ageMs / (1000 * 60 * 60 * 24));

          if (daysOld >= olderThanDays) {
            const fileInfo = {
              path: fullPath,
              size: stat.size,
              daysOld,
              mtime: stat.mtime,
            };
            oldFiles.push(fileInfo);
            this.emit('file-found', fileInfo);
          }
        } catch {
          // skip inaccessible files
        }
      }

      if (oldFiles.length === 0) {
        this.emit('cleanup-complete', { deleted: 0, found: 0, totalSize: 0, freedSpace: 0, dryRun: !confirm });
        return { deleted: 0, freedSpace: 0, oldFiles: [] };
      }

      if (!confirm) {
        const totalSize = oldFiles.reduce((sum, f) => sum + f.size, 0);
        this.emit('cleanup-complete', {
          deleted: 0,
          found: oldFiles.length,
          totalSize,
          dryRun: true,
          files: oldFiles,
        });
        return { deleted: 0, freedSpace: 0, oldFiles };
      }

      let deleted = 0;
      let freedSpace = 0;

      for (const file of oldFiles) {
        try {
          await fs.unlink(file.path);
          deleted++;
          freedSpace += file.size;
          this.emit('file-deleted', { path: file.path, size: file.size });
        } catch (err) {
          this.emit('delete-error', { path: file.path, error: err.message });
        }
      }

      this.emit('cleanup-complete', { deleted, freedSpace, dryRun: false });
      return { deleted, freedSpace, oldFiles };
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
