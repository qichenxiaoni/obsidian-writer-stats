# Writer Stats

Writer Stats is a local writing activity tracking and analytics plugin for Obsidian. It helps you understand your writing habits, track daily goals, explore historical trends, and review your editing activity over time.

The plugin focuses on writing activity rather than simply counting the current length of a note.

## Features

| Feature                  | Description                                                  |
| ------------------------ | ------------------------------------------------------------ |
| Daily writing statistics | Track additions, deletions, net growth, and active files.    |
| Daily writing goals      | Set a daily goal and monitor your progress.                  |
| Status bar               | View today's writing progress and open the daily statistics modal. |
| Writing dashboard        | Explore your writing activity in a dedicated dashboard.      |
| Historical statistics    | Review writing trends over the last 7 or 30 days.            |
| Writing streaks          | Track current and longest writing streaks within the displayed range. |
| Writing heatmaps         | Visualize daily writing activity across a year.              |
| Monthly statistics       | Browse monthly summaries and daily writing trends.           |
| Folder statistics        | Explore writing activity grouped by folder.                  |
| File rankings            | Rank files by additions, deletions, or net growth.           |
| File details             | Review historical writing activity for individual files.     |
| Writing time analysis    | Estimate active editing time and writing speed.              |
| CSV export               | Export monthly daily summaries and per-file statistics.      |
| Backup and restore       | Create and restore local JSON backups.                       |

## Requirements

- Obsidian 1.13.0 or later.
- Desktop version of Obsidian.
- The current plugin interface is primarily in Simplified Chinese.

Mobile support is not currently enabled.

## Installation

### Manual installation

1. Download `main.js`, `manifest.json`, and `styles.css` from the repository's Releases page when a release is available.
2. Create a folder named `writer-stats` inside your vault's `.obsidian/plugins/` directory.
3. Copy the three downloaded files into that folder.
4. Restart Obsidian.
5. Open **Settings → Community plugins** and enable **Writer Stats**.

The default installation directory is:

```
<Vault>/.obsidian/plugins/writer-stats/
```

If your vault uses a custom configuration folder, use that folder instead of `.obsidian`.

### Upgrading from a development version

Earlier development versions used the plugin ID `word-count-plugin`.

Before upgrading:

1. Create a complete JSON backup using the old plugin's backup manager.
2. Stop editing, disable the old plugin, and close Obsidian.
3. Keep a separate copy of the old plugin folder and its `data.json`.
4. Install Writer Stats into the new `writer-stats` directory.
5. Copy the old `data.json` into the new directory before enabling the new plugin.
6. Restart Obsidian and enable Writer Stats.
7. Verify your historical statistics, daily goal, and current writing activity.

Do not enable the old and new plugins at the same time.

Do not overwrite existing data in the new plugin directory without creating a separate backup.

## Getting started

### Daily writing statistics

Click the Writer Stats status bar item or open the daily writing statistics command.

The daily statistics modal includes:

- Today's additions, deletions, net growth, and active files.
- Daily goal progress.
- Historical summaries and writing trends.
- A rolling one-year heatmap.
- Current file statistics.
- Today's file activity.

### Writing dashboard

Click the ribbon icon or run the dashboard command.

The dashboard provides daily, historical, annual, monthly, folder, file, and writing time statistics in a dedicated workspace view.

### Commands

The current command labels are:

| Command                     | Description                           |
| --------------------------- | ------------------------------------- |
| 打开今日写作统计            | Open daily writing statistics.        |
| 打开 Writer Stats Dashboard | Open the writing analytics dashboard. |
| 打开统计数据备份与恢复      | Open backup and restore management.   |

Search for `Writer Stats` in Obsidian's command palette to find these commands.

### Daily goal

Open **Settings → Writer Stats** and enter a positive integer as your daily writing goal.

Goal progress is calculated using additions, not net growth.

Deleting previously written content does not reduce the accumulated additions for the day.

## How statistics are calculated

Writer Stats analyzes Markdown content and compares count snapshots to estimate writing activity.

The primary count includes:

- Chinese Han characters.
- English letters.
- Numeric characters.
- Punctuation.

Whitespace is tracked separately and excluded from the primary total. English words are also counted internally, but the primary total uses English letters rather than English word count.

The analyzer excludes supported frontmatter, code blocks, inline code, Obsidian comments, and embeds by default. It also processes common Markdown and Obsidian syntax before counting.

### Important limitations

- Statistics represent differences between count snapshots, not a complete character-by-character edit history.
- Rapid edits within one debounce interval may be combined.
- The first observation of a file without an existing snapshot establishes a baseline rather than counting its entire content as new writing.
- Historical activity before tracking began cannot be reconstructed.
- File renaming migrates stored snapshots and writing activity. When historical paths collide, records are combined according to the repository's merge rules.
- Historical activity may remain after the original file is deleted.

Writer Stats is not intended to exactly reproduce the word count shown by Obsidian's built-in word count feature.

## Writing time analysis

Active editing time is estimated from consecutive editor change events within the same file and local date.

Intervals greater than 60 seconds are excluded.

Switching files or losing window focus interrupts the active editing session.

Writing time statistics are estimates and do not represent the total time Obsidian has been open.

Historical records created before writing time tracking was introduced cannot be reconstructed automatically.

## Data export

The monthly statistics section provides a CSV export action.

Exported files are saved to:

```
Writer Stats Exports/
```

Each export contains two CSV files:

- Daily writing summaries.
- Per-file daily writing activity.

Existing export files are preserved by using an alternative filename when necessary.

## Backup and restore

Open the backup manager from the command palette or plugin settings.

Backups are stored in:

```
Writer Stats Backups/
```

A complete backup contains plugin settings, file snapshots, and historical writing activity.

Backups do not contain the Markdown text of your notes.

Before restoring a backup:

1. Stop editing notes.
2. Select and validate the backup.
3. Confirm the restore operation.
4. Reload the plugin immediately after a successful restore.

Restoring a backup replaces the current plugin statistics. A safety backup is created before the replacement.

## Privacy and local storage

Writer Stats processes writing activity locally.

The plugin does not require an account, an API key, or an external service.

Plugin statistics are stored in the plugin's local `data.json` file. The stored data contains settings, file paths, count snapshots, dates, and historical activity, rather than complete Markdown note content.

CSV exports and JSON backups are stored inside your vault. If your vault or configuration folder is synchronized using another service, that service may also synchronize these files.

## Development

### Install dependencies

```
npm ci
```

### Development build

```
npm run dev
```

### Validation

```
npm test
npm run check
npm run build
```

### Project structure

```
src/
├── core/          # Statistics and application services
├── domain/        # Data models and domain types
├── events/        # Editor and vault event controllers
├── persistence/   # Data stores and repositories
├── ui/            # Dashboard, modals, charts, and settings
├── utils/         # Shared utilities
└── main.ts        # Plugin entry point

test/              # Automated tests
manifest.json      # Obsidian plugin metadata
versions.json      # Version compatibility mapping
styles.css         # Plugin styles
```

### Release versioning

Keep the version information synchronized across:

- `manifest.json`
- `package.json`
- `package-lock.json`
- `versions.json`

The GitHub release tag must match the version in `manifest.json`.

## 中文说明

Writer Stats 是一款面向 Obsidian 用户的本地写作统计与写作行为分析插件。

它不仅统计笔记当前的内容数量，还记录写作过程中的新增、删除、净增长、活跃文件及有效编辑时长，帮助用户长期观察自己的写作习惯。

### 核心功能

- 今日写作统计与每日目标。
- 状态栏写作进度。
- 最近 7 天和 30 天历史统计。
- 连续写作与最长连续记录。
- 年度写作热力图。
- 月度统计与趋势分析。
- 文件夹写作统计。
- 文件写作排行榜。
- 单文件历史写作详情。
- 写作时间与新增效率分析。
- 月度 CSV 数据导出。
- 本地 JSON 数据备份与恢复。

### 使用方式

在第三方插件设置中启用 Writer Stats。

点击状态栏可以打开今日写作统计；点击左侧 Ribbon 图标可以打开完整写作统计面板。

也可以通过 Obsidian 命令面板搜索 `Writer Stats`，打开今日统计、Dashboard 或备份管理。

每日写作目标可以在插件设置中修改，完成进度按照累计新增字数计算，而非净增长。

### 数据说明

插件采用快照差值统计方式，不能完整还原每一次字符编辑操作。

首次遇到没有历史快照的文件时，插件会建立统计基线，不会直接把原有全部内容计入新增字数。

写作时长为基于连续编辑事件的估算结果，不代表 Obsidian 的总打开时长。

数据存储在本地，插件本身不需要联网或注册账户。备份和 CSV 文件可能包含笔记路径及写作行为数据，请妥善保管。

当前版本仅开放桌面端支持。

## License

BSD Zero Clause License (0BSD). See [LICENSE](LICENSE) for details.

This project originated from the Obsidian Sample Plugin. The original copyright notice from Dynalist Inc. is retained in the LICENSE file.
