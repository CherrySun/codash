# codash — Codex CLI Dashboard

A lightweight, zero-dependency web dashboard for browsing, managing, and analyzing [Codex CLI](https://github.com/openai/codex) sessions.

Built with native Node.js (>=18) — no Express, no React, no build step. Just run and go.

---

## Screenshots

### Sessions Overview
> Browse all sessions grouped by project, with status badges, token counts, and cost estimates.

```
┌──────────────────────────────────────────────────────────────────────┐
│  codash                              [ Sessions ]  [ 💰 Costs ]     │
│                                                                      │
│  Group: [By Project ▾]   Filter: [all] [backend] [refactor] [docs]  │
│                                                                      │
│  📁 ~/projects/my-api  (5 sessions)                                  │
│  ┌─────────────────────┐  ┌─────────────────────┐                    │
│  │ 🟢 Add auth middleware│  │ ⚪ Fix rate limiter  │                   │
│  │ 12 turns · $0.42     │  │ 8 turns · $0.18     │                   │
│  │ gpt-4.1              │  │ o4-mini              │                   │
│  │ 🏷 backend           │  │ 🏷 bugfix            │                   │
│  └─────────────────────┘  └─────────────────────┘                    │
│                                                                      │
│  📁 ~/projects/docs-site  (3 sessions)                               │
│  ┌─────────────────────┐  ┌─────────────────────┐                    │
│  │ ⚪ Rewrite landing pg│  │ ⚪ Add search feature│                   │
│  │ 22 turns · $1.05     │  │ 6 turns · $0.09     │                   │
│  └─────────────────────┘  └─────────────────────┘                    │
└──────────────────────────────────────────────────────────────────────┘
```

### Session Detail
> Full conversation viewer with tool usage breakdown and token/cost analysis.

```
┌──────────────────────────────────────────────────────────────────────┐
│  ← Back                                                              │
│                                                                      │
│  Add auth middleware                          🟢 ACTIVE  a1b2c3d4    │
│  [Resume] [Kill] [Delete]                                            │
│                                                                      │
│  ┌─ Session Info ──────────────┐  ┌─ Token Usage & Cost ──────────┐  │
│  │ Project  ~/projects/my-api  │  │ Input     12,450 tk    $0.025 │  │
│  │ Model    gpt-4.1            │  │ Output     3,820 tk    $0.031 │  │
│  │ Provider openai             │  │ Cache R  145,200 tk    $0.073 │  │
│  │ Source   Cli                │  │ Cache W   28,100 tk    $0.056 │  │
│  │ Turns    12 (6u / 6a)       │  │ ─────────────────────────     │  │
│  │ Branch   feature/auth       │  │ Total              $0.185     │  │
│  │ Tools    Read, Edit, Bash   │  │                               │  │
│  └─────────────────────────────┘  └───────────────────────────────┘  │
│                                                                      │
│  ┌─ Tool Usage ────────────────────────────────────────────────────┐ │
│  │ Read   ████████████████  16                                     │ │
│  │ Edit   ██████████  10                                           │ │
│  │ Bash   ██████  6                                                │ │
│  │ Grep   ████  4                                                  │ │
│  └─────────────────────────────────────────────────────────────────┘ │
│                                                                      │
│  ┌─ Conversation ──────────────────────────────────────────────────┐ │
│  │ 🟢 You: Add JWT auth middleware to the Express routes...        │ │
│  │ 🔵 Codex: I'll implement JWT authentication middleware...       │ │
│  │    → tools: Read, Edit, Bash                                    │ │
│  └─────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────┘
```

### Cost Dashboard
> Aggregated cost reports with bar charts, pie charts, and per-project breakdowns.

```
┌──────────────────────────────────────────────────────────────────────┐
│  codash                              [ Sessions ]  [ 💰 Costs ]     │
│                                                                      │
│  Period: [Today] [Week] [Month] [All]                                │
│                                                                      │
│  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐            │
│  │ $12.47 │ │ 2.1M   │ │ $2.83  │ │ $6.15  │ │ $3.49  │            │
│  │  Total │ │ Tokens │ │ Input  │ │ Output │ │ Cache  │            │
│  └────────┘ └────────┘ └────────┘ └────────┘ └────────┘            │
│                                                                      │
│  Daily Cost Trend                    Cost by Project                  │
│  ┌────────────────────────┐         ┌──────────────────┐            │
│  │     ██                 │         │    ╭──────╮       │            │
│  │     ██  ██             │         │   ╱ my-api ╲      │            │
│  │  ██ ██  ██ ██          │         │  │  42.3%   │     │            │
│  │  ██ ██  ██ ██ ██       │         │   ╲ docs  ╱      │            │
│  │  ██ ██  ██ ██ ██ ██    │         │    ╰──────╯       │            │
│  │  M  T   W  T  F  S    │         └──────────────────┘            │
│  └────────────────────────┘                                          │
│                                                                      │
│  Top Sessions by Cost                                                │
│  ┌─────────────────────────────────────────────────────────────────┐ │
│  │  #  Session       Project        Model        In    Out  Total │ │
│  │  1  a1b2c3d4  ~/my-api     gpt-4.1      $0.12 $0.85  $1.05 │ │
│  │  2  e5f6g7h8  ~/docs-site  o4-mini      $0.08 $0.62  $0.74 │ │
│  │  3  i9j0k1l2  ~/my-api     o3           $0.45 $2.10  $2.67 │ │
│  └─────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────┘
```

---

## How to Use

### Install

```bash
git clone https://github.com/CherrySun/codash.git
cd codash

# Option A: Run directly
node src/cli.js

# Option B: Install globally, then use "codash" from anywhere
npm install -g .
codash
```

> **Requirements:** Node.js >= 18. No other dependencies needed.

The dashboard opens automatically at **http://localhost:3457**.

### Web Dashboard

| Action | How |
|--------|-----|
| **Browse sessions** | Open `codash` — sessions are grouped by project |
| **View session detail** | Click any session card |
| **Track costs** | Click the **Costs** tab, select a time period |
| **Search everything** | Use the search bar — searches messages, paths, tags, notes |
| **Resume a session** | Click **Resume** in session detail → opens `codex --resume-session-id` in Terminal |
| **Organize with tags** | Click **+ Tag** on any session, filter by tag chips at the top |
| **Add notes** | Click the notes area in session detail, type and save |
| **Preview files** | Click any file in the project file tree to see syntax-highlighted preview |
| **View Codex Config** | Click the Codex Config tab in sidebar to view `~/.codex/config.toml` |
| **Monitor active sessions** | Active sessions show a green badge; use **Kill** button |

### CLI Commands

```bash
codash                     # Open web dashboard (default)
codash cli                 # Session list in terminal
codash show <id>           # Session details & conversation preview
codash resume <id>         # Resume session (spawns codex --resume-session-id)
codash cost [period]       # Cost report: today / week / month / all
codash search <keyword>    # Search across all session content
codash active              # List running Codex processes
codash serve [port]        # Start dashboard on custom port (default: 3457)
codash help                # Show help
```

> **Tip:** Session IDs can be abbreviated — just use the first 8 characters.

---

## Features

### Web Dashboard
- **Session Overview** — Browse all sessions grouped by project or tag, with status indicators, token counts, and cost estimates
- **Session Detail** — Full conversation viewer with markdown rendering, tool usage breakdown, token/cost analysis
- **Codex Metadata** — Shows Provider, Source (CLI/VSCode/Atlas), Agent nickname, Git branch, CLI version per session
- **Cost Dashboard** — Aggregated cost reports by period (today/week/month/all), by project, by day, with bar and pie charts
- **Active Process Monitor** — Real-time view of running Codex CLI processes with kill controls
- **Full-Text Search** — Search across message content, folder paths, tags, titles, notes, and descriptions
- **Session Management** — Resume sessions in Terminal, rename/alias sessions, add notes & tags, delete sessions
- **Project File Browser** — Browse project directories with inline file preview (syntax-highlighted, line numbers)
- **Codex Config Viewer** — Read-only viewer for `~/.codex/config.toml`

### Organization
- **Tags** — Color-coded tags with deterministic hashing, filter/group sessions by tag
- **Notes** — Free-text notes per session
- **Rename** — Custom display names for sessions (inline editing)
- **Group By** — Switch between project-based and tag-based grouping

### UX
- **Resume Feedback** — Toast notifications on resume success/failure
- **Loading States** — Button spinner animations during async operations
- **Live Status** — Active session status dots refresh automatically after actions

## Architecture

```
~/.codex/sessions/        ← Codex CLI session data (read-only)
~/.codash/notes.json      ← codash user metadata (notes, tags, renames)

src/
├── cli.js                ← CLI entry point & commands
├── server.js             ← Native HTTP server & REST API
├── dashboard.js          ← Single-file HTML/CSS/JS dashboard
├── scanner.js            ← Session JSONL parser & process detector
├── pricing.js            ← Token cost calculator (OpenAI model pricing)
└── notes.js              ← Notes/tags/rename storage manager
```

**Zero dependencies.** No `node_modules`, no `package-lock.json`. Everything uses Node.js built-in modules (`http`, `fs`, `child_process`, `path`, `os`).

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/sessions` | All sessions with metadata |
| GET | `/api/session/:id` | Full session with messages |
| GET | `/api/active` | Active Codex processes |
| GET | `/api/costs?period=` | Cost aggregation |
| GET | `/api/search?q=` | Full-text search |
| GET | `/api/tags` | All available tags |
| GET | `/api/filetree?path=` | Directory listing |
| GET | `/api/file-content?path=` | Read file content for preview |
| GET | `/api/codex-config` | Read `~/.codex/config.toml` |
| GET | `/api/platform` | Platform info (macOS/Linux) |
| POST | `/api/notes` | Set session note |
| POST | `/api/tags` | Add/remove tag |
| POST | `/api/rename` | Set session display name |
| POST | `/api/refresh` | Force cache refresh |
| POST | `/api/resume` | Resume session in Terminal |
| POST | `/api/kill` | Kill active session process |
| POST | `/api/delete-session` | Delete session JSONL file |

## Cost Calculation

Pricing is based on published OpenAI API rates (per million tokens):

| Model | Input | Output | Cache Read | Cache Write |
|-------|-------|--------|------------|-------------|
| GPT-4.1 | $2.00 | $8.00 | $0.50 | $2.00 |
| GPT-4.1 Mini | $0.40 | $1.60 | $0.10 | $0.40 |
| GPT-4.1 Nano | $0.10 | $0.40 | $0.025 | $0.10 |
| GPT-5 | $2.00 | $8.00 | $0.50 | $2.00 |
| o3 | $2.00 | $8.00 | $0.50 | $2.00 |
| o3-pro | $20.00 | $80.00 | $5.00 | $20.00 |
| o4-mini | $1.10 | $4.40 | $0.275 | $1.10 |
| GPT-4o | $2.50 | $10.00 | $1.25 | $2.50 |
| GPT-4o Mini | $0.15 | $0.60 | $0.075 | $0.15 |

Unknown models default to GPT-4.1 pricing. Costs are estimates — actual billing may vary based on your plan.

## Platform Notes

- **macOS** — Full feature support (Terminal resume integration)
- **Linux** — Core features work; Terminal integrations are macOS-only
- **Windows** — Not tested; session scanning should work, platform integrations won't

## Data Safety

- codash **never writes** to `~/.codex/` — all Codex CLI data is read-only
- User metadata (notes, tags, renames) are stored separately in `~/.codash/notes.json`
- Deleting a session removes its JSONL file from `~/.codex/sessions/` (requires explicit confirmation)

## License

MIT
