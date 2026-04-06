# File Organizer CLI

CLI-інструмент для організації, аналізу та очищення файлів, побудований на Node.js.

## Встановлення

```bash
git clone <repository-url>
cd file-organizer
```

Зовнішні залежності не потрібні — використовуються лише вбудовані модулі Node.js.

## Використання

### Команда `scan` — аналіз директорії

Рекурсивно сканує директорію та виводить детальну статистику: кількість файлів, розмір, розподіл за типами та віком.

```bash
node file-organizer.js scan /path/to/directory
# або
npm run scan -- /path/to/directory
```

**Приклад виведення:**

```
📂 Scanning: /Users/student/Downloads
Processing... ████████████████████ 247/247 files

📊 Scan Results:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Total files: 247
  Total size:  1.2 GB

  📁 Files by type:
     .pdf              45 files      234.5 MB
     .jpg              38 files      187.2 MB
     ...

  📅 Files by age:
     Last 7 days:    12 files
     Last 30 days:   45 files
     Last 90 days:   89 files
     Older:          101 files

  📦 Top 3 largest files:
     ...

  🕰️  Oldest file: /path/to/old-file.txt
     Modified: 2022-01-15
```

### Команда `duplicates` — пошук дублікатів

Знаходить файли з однаковим вмістом шляхом обчислення SHA-256 хешів через streams.

```bash
node file-organizer.js duplicates /path/to/directory
# або
npm run duplicates -- /path/to/directory
```

**Приклад виведення:**

```
🔍 Searching for duplicates in: /Users/student/Downloads
Calculating hashes... ████████████████████ 247/247 files

Found 3 duplicate group(s):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  SHA-256: a1b2c3d4e5f6...
    📄 /path/to/lecture.pdf
    📄 /path/to/backup/lecture_copy.pdf
    Wasted space: 6.4 MB

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Total wasted space: 8.7 MB
```

### Команда `organize` — сортування файлів по категоріях

Копіює файли з вихідної директорії в цільову, розподіляючи їх по категоріях: Documents, Images, Archives, Code, Videos, Other.

```bash
node file-organizer.js organize /source/directory --output /target/directory
# або
npm run organize -- /source/directory --output /target/directory

# без --output — файли копіюються в ./organized
node file-organizer.js organize /source/directory
```

**Аргументи:**
- Перший аргумент — шлях до вихідної директорії
- `--output` — шлях до цільової директорії (за замовчуванням: `./organized`)

**Категорії та розширення:**
| Категорія  | Розширення                                    |
|------------|-----------------------------------------------|
| Documents  | .pdf, .docx, .doc, .txt, .md, .xlsx, .pptx   |
| Images     | .png, .jpg, .jpeg, .gif, .svg, .webp, .bmp   |
| Archives   | .zip, .rar, .tar, .gz, .7z                    |
| Code       | .js, .py, .java, .cpp, .html, .css, .json     |
| Videos     | .mp4, .avi, .mkv, .mov, .webm                 |
| Other      | всі інші розширення                           |

Для файлів ≥10 MB використовуються streams замість `fs.copyFile()`. Якщо файл з такою назвою вже існує, додається суфікс: `file(1).pdf`, `file(2).pdf` тощо.

### Команда `cleanup` — видалення старих файлів

Знаходить файли, старіші за вказану кількість днів. За замовчуванням працює в режимі dry run (лише показує список).

```bash
# Dry run — тільки показати список
node file-organizer.js cleanup /path/to/directory --older-than 90

# Фактичне видалення
node file-organizer.js cleanup /path/to/directory --older-than 90 --confirm

# або через npm
npm run cleanup -- /path/to/directory --older-than 90 --confirm
```

**Аргументи:**
- Перший аргумент — шлях до директорії
- `--older-than <days>` — мінімальний вік файлу в днях
- `--confirm` — підтвердити видалення (без цього прапорця файли не видаляються)

## Тестування

Тести написані з використанням вбудованого модуля `node:test` (Node.js Test Runner). Кожна команда покрита окремим тест-файлом.

### Запуск тестів

```bash
npm test
```

Або напряму:

```bash
node --test --test-concurrency 1 test/*.test.js
```

### Структура тестів

| Файл                     | Що тестує                                                        |
|--------------------------|------------------------------------------------------------------|
| `test/scanner.test.js`   | Рекурсивний підрахунок файлів, групування за типом/віком, події  |
| `test/duplicates.test.js`| Пошук дублікатів за SHA-256 хешем, підрахунок витраченого місця  |
| `test/organizer.test.js` | Створення категорій, сортування файлів, обробка дублікатів імен  |
| `test/cleanup.test.js`   | Dry-run режим, фактичне видалення старих файлів, події           |

Тести використовують спільний модуль `test/setup.js`, який створює та очищує тимчасову директорію з фікстурами перед/після кожного тест-набору.

## Структура проєкту

```
file-organizer/
├── package.json          # Конфігурація проєкту
├── .gitignore            # Виключення з git
├── README.md             # Документація
├── file-organizer.js     # Головний файл (точка входу)
├── lib/
│   ├── scanner.js        # Реалізація команди scan
│   ├── duplicates.js     # Реалізація команди duplicates
│   ├── organizer.js      # Реалізація команди organize
│   └── cleanup.js        # Реалізація команди cleanup
└── test/
    ├── setup.js          # Фікстури та хелпери для тестів
    ├── scanner.test.js   # Тести для Scanner
    ├── duplicates.test.js# Тести для DuplicateFinder
    ├── organizer.test.js # Тести для Organizer
    └── cleanup.test.js   # Тести для Cleaner
```

## Архітектура

Кожна команда реалізована як клас, що наслідується від `EventEmitter`:

- **Scanner** — події: `scan-start`, `file-found`, `scan-complete`
- **DuplicateFinder** — події: `scan-start`, `file-processed`, `duplicates-found`
- **Organizer** — події: `organize-start`, `folder-created`, `copy-start`, `copy-complete`, `copy-error`, `organize-complete`
- **Cleaner** — події: `cleanup-start`, `file-found`, `file-deleted`, `delete-error`, `cleanup-complete`

## Технології

- Node.js (ES Modules)
- `fs/promises` — асинхронна робота з файловою системою
- `crypto` — обчислення SHA-256 хешів
- `stream/promises` — pipeline для копіювання великих файлів
- `events` — EventEmitter для архітектури на подіях
