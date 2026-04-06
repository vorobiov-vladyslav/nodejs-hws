import { EventEmitter } from 'events';
import fs from 'fs/promises';
import { createReadStream, createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';
import path from 'path';

const LARGE_FILE_THRESHOLD = 10 * 1024 * 1024; // 10 MB

const categories = {
  Documents: ['.pdf', '.docx', '.doc', '.txt', '.md', '.xlsx', '.pptx'],
  Images: ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.bmp'],
  Archives: ['.zip', '.rar', '.tar', '.gz', '.7z'],
  Code: ['.js', '.py', '.java', '.cpp', '.html', '.css', '.json'],
  Videos: ['.mp4', '.avi', '.mkv', '.mov', '.webm'],
};

function getCategory(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  for (const [category, extensions] of Object.entries(categories)) {
    if (extensions.includes(ext)) return category;
  }
  return 'Other';
}

async function getUniquePath(targetPath) {
  let candidate = targetPath;
  let counter = 1;
  const ext = path.extname(targetPath);
  const base = targetPath.slice(0, -ext.length || undefined);

  while (true) {
    try {
      await fs.access(candidate);
      candidate = `${base}(${counter})${ext}`;
      counter++;
    } catch {
      return candidate;
    }
  }
}

export class Organizer extends EventEmitter {
  async organize(sourceDir, outputDir) {
    this.emit('organize-start', { sourceDir, outputDir });

    try {
      const allCategories = [...Object.keys(categories), 'Other'];
      for (const cat of allCategories) {
        await fs.mkdir(path.join(outputDir, cat), { recursive: true });
        this.emit('folder-created', { category: cat });
      }

      const entries = await fs.readdir(sourceDir, { recursive: true });
      const files = [];

      for (const entry of entries) {
        const fullPath = path.join(sourceDir, entry);
        try {
          const stat = await fs.stat(fullPath);
          if (stat.isFile()) {
            files.push({ path: fullPath, size: stat.size });
          }
        } catch {
          // skip inaccessible
        }
      }

      const totalFiles = files.length;
      const summary = {};
      for (const cat of allCategories) summary[cat] = 0;

      let totalCopiedSize = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const category = getCategory(file.path);
        const fileName = path.basename(file.path);
        let targetPath = path.join(outputDir, category, fileName);
        targetPath = await getUniquePath(targetPath);

        this.emit('copy-start', { file: file.path, target: targetPath, processed: i + 1, total: totalFiles });

        try {
          if (file.size >= LARGE_FILE_THRESHOLD) {
            await pipeline(
              createReadStream(file.path),
              createWriteStream(targetPath)
            );
          } else {
            await fs.copyFile(file.path, targetPath);
          }

          summary[category]++;
          totalCopiedSize += file.size;
          this.emit('copy-complete', { file: file.path, target: targetPath, processed: i + 1, total: totalFiles });
        } catch (err) {
          this.emit('copy-error', { file: file.path, error: err.message });
        }
      }

      const result = { totalFiles, summary, totalCopiedSize };
      this.emit('organize-complete', result);
      return result;
    } catch (error) {
      if (error.code === 'ENOENT') {
        console.error(`❌ Error: Directory not found: ${sourceDir}`);
        process.exit(1);
      } else if (error.code === 'EACCES') {
        console.error(`❌ Error: Permission denied: ${sourceDir}`);
        process.exit(1);
      } else {
        console.error(`❌ Error: ${error.message}`);
        process.exit(1);
      }
    }
  }
}
