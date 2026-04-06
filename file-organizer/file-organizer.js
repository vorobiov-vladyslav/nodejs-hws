import { program } from 'commander';
import { Scanner } from './lib/scanner.js';
import { DuplicateFinder } from './lib/duplicates.js';
import { Organizer } from './lib/organizer.js';
import { Cleaner } from './lib/cleanup.js';

function formatSize(bytes) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  } else if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  } else {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  }
}

function drawProgressBar(current, total, width = 20) {
  const percentage = current / total;
  const filled = Math.round(percentage * width);
  const bar = '█'.repeat(filled) + '░'.repeat(width - filled);
  return `${bar} ${current}/${total}`;
}

program
  .name('file-organizer')
  .description('CLI tool to organize, scan, find duplicates and clean up files')
  .version('1.0.0');

program
  .command('scan')
  .description('Scan directory and show statistics')
  .argument('<directory>', 'directory to scan')
  .action(async (directory) => {
    const scanner = new Scanner();

    scanner.on('scan-start', (data) => {
      console.log(`\n📂 Scanning: ${data.directory}`);
    });

    let lastProgress = '';
    scanner.on('file-found', (data) => {
      const progress = `\rProcessing... ${drawProgressBar(data.processed, data.total)} files`;
      if (progress !== lastProgress) {
        process.stdout.write(progress);
        lastProgress = progress;
      }
    });

    scanner.on('scan-complete', (stats) => {
      console.log('\n');
      console.log('📊 Scan Results:');
      console.log('━'.repeat(50));
      console.log(`  Total files: ${stats.totalFiles}`);
      console.log(`  Total size:  ${formatSize(stats.totalSize)}`);
      console.log('');

      console.log('  📁 Files by type:');
      const sorted = [...stats.byExtension.entries()].sort((a, b) => b[1].count - a[1].count);
      for (const [ext, data] of sorted) {
        console.log(`     ${ext.padEnd(15)} ${String(data.count).padStart(5)} files  ${formatSize(data.totalSize).padStart(10)}`);
      }
      console.log('');

      console.log('  📅 Files by age:');
      console.log(`     Last 7 days:    ${stats.byAge.last7days} files`);
      console.log(`     Last 30 days:   ${stats.byAge.last30days} files`);
      console.log(`     Last 90 days:   ${stats.byAge.last90days} files`);
      console.log(`     Older:          ${stats.byAge.older} files`);
      console.log('');

      if (stats.topLargest.length > 0) {
        console.log('  📦 Top 3 largest files:');
        for (const file of stats.topLargest) {
          console.log(`     ${formatSize(file.size).padStart(10)}  ${file.path}`);
        }
        console.log('');
      }

      if (stats.oldestFile) {
        console.log(`  🕰️  Oldest file: ${stats.oldestFile.path}`);
        console.log(`     Modified: ${stats.oldestFile.mtime.toISOString().split('T')[0]}`);
      }
    });

    await scanner.scan(directory);
  });

program
  .command('duplicates')
  .description('Find duplicate files')
  .argument('<directory>', 'directory to search')
  .action(async (directory) => {
    const finder = new DuplicateFinder();

    finder.on('scan-start', (data) => {
      console.log(`\n🔍 Searching for duplicates in: ${data.directory}`);
    });

    let lastProgress = '';
    finder.on('file-processed', (data) => {
      const progress = `\rCalculating hashes... ${drawProgressBar(data.processed, data.total)} files`;
      if (progress !== lastProgress) {
        process.stdout.write(progress);
        lastProgress = progress;
      }
    });

    finder.on('duplicates-found', (result) => {
      console.log('\n');
      if (result.duplicateGroups.length === 0) {
        console.log('✅ No duplicate files found!');
        return;
      }

      console.log(`Found ${result.duplicateGroups.length} duplicate group(s):`);
      console.log('━'.repeat(50));

      for (const group of result.duplicateGroups) {
        console.log(`\n  SHA-256: ${group.hash.slice(0, 16)}...`);
        for (const file of group.files) {
          console.log(`    📄 ${file}`);
        }
        console.log(`    Wasted space: ${formatSize(group.wastedSpace)}`);
      }

      console.log('\n' + '━'.repeat(50));
      console.log(`  Total wasted space: ${formatSize(result.totalWastedSpace)}`);
    });

    await finder.find(directory);
  });

program
  .command('organize')
  .description('Organize files by category')
  .argument('<source>', 'source directory')
  .option('-o, --output <target>', 'target directory', './organized')
  .action(async (sourceDir, options) => {
    const outputDir = options.output;
    const organizer = new Organizer();

    organizer.on('organize-start', (data) => {
      console.log(`\n📦 Organizing: ${data.sourceDir}`);
      console.log(`   Target: ${data.outputDir}`);
    });

    organizer.on('folder-created', (data) => {
      console.log(`  ✓ ${data.category}`);
    });

    let lastProgress = '';
    organizer.on('copy-complete', (data) => {
      const progress = `\rCopying files... ${drawProgressBar(data.processed, data.total)} files`;
      if (progress !== lastProgress) {
        process.stdout.write(progress);
        lastProgress = progress;
      }
    });

    organizer.on('copy-error', (data) => {
      console.error(`\n  ⚠️  Failed to copy ${data.file}: ${data.error}`);
    });

    organizer.on('organize-complete', (result) => {
      console.log('\n');
      console.log('📊 Summary:');
      console.log('━'.repeat(50));
      for (const [category, count] of Object.entries(result.summary)) {
        if (count > 0) {
          console.log(`  ${category}: ${count} files`);
        }
      }
      console.log(`\n  Total files copied: ${result.totalFiles}`);
      console.log(`  Total size: ${formatSize(result.totalCopiedSize)}`);
    });

    await organizer.organize(sourceDir, outputDir);
  });

program
  .command('cleanup')
  .description('Remove old files')
  .argument('<directory>', 'directory to clean')
  .requiredOption('--older-than <days>', 'minimum file age in days', parseInt)
  .option('--confirm', 'actually delete files (default is dry run)', false)
  .action(async (directory, options) => {
    const olderThanDays = options.olderThan;
    const confirm = options.confirm;

    if (isNaN(olderThanDays)) {
      console.error('❌ Error: --older-than must be a number');
      process.exit(1);
    }

    const cleanup = new Cleaner();

    cleanup.on('cleanup-start', (data) => {
      console.log(`\n🧹 Cleanup: ${data.directory}`);
      console.log(`   Looking for files older than ${data.olderThanDays} days...`);
    });

    cleanup.on('file-found', (fileInfo) => {
      console.log(`  📄 ${fileInfo.path}`);
      console.log(`     Size: ${formatSize(fileInfo.size)}  Modified: ${fileInfo.daysOld} days ago (${fileInfo.mtime.toISOString().split('T')[0]})`);
    });

    cleanup.on('file-deleted', (data) => {
      console.log(`  🗑️  Deleted: ${data.path}`);
    });

    cleanup.on('delete-error', (data) => {
      console.error(`  ⚠️  Failed to delete ${data.path}: ${data.error}`);
    });

    cleanup.on('cleanup-complete', (result) => {
      console.log('\n' + '━'.repeat(50));
      if (result.dryRun) {
        console.log(`  Found ${result.found} file(s) to delete`);
        console.log(`  Total: ${formatSize(result.totalSize)}`);
        console.log(`\n  ⚠️  DRY RUN MODE: No files were deleted.`);
        console.log(`  Run with --confirm to actually delete files.`);
      } else {
        console.log(`  Deleted: ${result.deleted} file(s)`);
        console.log(`  Freed space: ${formatSize(result.freedSpace)}`);
      }
    });

    await cleanup.run(directory, olderThanDays, confirm);
  });

program.parse();
