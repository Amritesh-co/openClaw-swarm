# 🦞 OpenClaw Swarm

> A self-hosted, fully programmable multi-agent AI system built on [OpenClaw](https://github.com/openclaw/openclaw). Deploy a coordinated team of specialized AI agents powered by **local LLMs via Ollama** — zero cloud costs, full data privacy, complete control.

---

## What Is This?

OpenClaw Swarm turns a single OpenClaw gateway into a **team of specialized AI agents** that work in parallel, delegate tasks to each other, and deliver results through any messaging platform you already use — Telegram, Discord, Slack, WhatsApp, or a local TUI.

Instead of one agent doing everything, each agent in the swarm has:
- Its own **model** (optimized for its role)
- Its own **persona** defined in `SOUL.md`
- Its own **tools**, **MCP servers**, and **skills**
- A structured **communication lane** back to the Commander

And a local **Agent Manager Dashboard** (Node.js web app) lets you create, configure, and remove agents entirely from the browser — no YAML editing required.

---

## Architecture

```
You  (Telegram / Discord / TUI / CLI)
              │
              ▼
    ┌─────────────────────┐
    │   OpenClaw Gateway  │  ws://127.0.0.1:18789
    └──────────┬──────────┘
               │
       ┌───────▼────────┐
       │   COMMANDER    │  orchestrator · qwen3:8b
       └──┬──┬──┬──┬───┘
          │  │  │  │
  ┌───────┘  │  │  └────────┐
  ▼          ▼  ▼           ▼
RESEARCHER  CODER  ANALYST  WRITER
qwen3:8b  qwen2.5  qwen2.5  mistral:7b
              │
         MCP Tool Layer
   filesystem · brave-search · sqlite
   memory · puppeteer · github ...
```

**Request flow:** You send a message → Gateway → Commander decomposes task → delegates to specialists in parallel → merges results → replies to you.

---

## Agents

| Agent | Model | Role | Tools |
|-------|-------|------|-------|
| **commander** | qwen3:8b | Lead orchestrator — decomposes, delegates, merges | Read, Write, Bash, WebFetch, WebSearch |
| **researcher** | qwen3:8b | Deep-web research — gathers data, produces briefs | WebSearch, WebFetch, Read, Write |
| **coder** | qwen2.5-coder:14b | Full-stack engineer — writes, debugs, refactors | Read, Write, Edit, Bash |
| **analyst** | qwen2.5-coder:14b | Data analysis — CSVs, logs, JSON, patterns | Read, Write, Bash |
| **writer** | mistral:7b | Content & docs — reports, emails, markdown, LaTeX | Read, Write |

All agents are fully programmable: edit their `SOUL.md` to change behavior, swap models, add MCP tools, assign skills — all from the dashboard.

---

## Repo Structure

```
openClaw-swarm/
├── config/
│   ├── openclaw.json          # Gateway + Ollama config
│   └── swarm.yaml             # Full agent team definition
├── agents/
│   ├── commander/SOUL.md
│   ├── researcher/SOUL.md
│   ├── coder/SOUL.md
│   ├── analyst/SOUL.md
│   └── writer/SOUL.md
├── dashboard/
│   ├── server.js              # Express backend API
│   ├── package.json
│   └── public/
│       ├── index.html         # Dashboard UI
│       ├── style.css          # Dark theme
│       └── app.js             # Frontend logic
├── mcp/
│   └── mcp-servers.json       # MCP tool server definitions
├── skills/
│   └── SKILL.md               # Custom swarm skills
├── channels/
│   ├── telegram.md            # Telegram setup guide
│   └── discord.md             # Discord setup guide
├── templates/
│   ├── research-pipeline.yaml # Research → Report pipeline template
│   └── dev-team.yaml          # Research → Build → Document template
├── openclawSwarn_manual.md    # Full 21-section manual (Markdown)
└── openclawSwarn_manual.pdf   # Same manual as PDF
```

---

## Prerequisites

| Requirement | Version | Install |
|------------|---------|---------|
| Node.js | 22.19+ (24 recommended) | `brew install node` |
| Ollama | latest | `brew install ollama` |
| OpenClaw | latest | `npm install -g openclaw@latest` |
| Git | any | bundled on macOS |

**Hardware for local LLMs:**
- RAM: 16 GB minimum, 32 GB recommended
- VRAM: 8 GB minimum (CPU-only works for 7B models)
- Disk: 20 GB free for models

---

## Quick Start

### 1. Clone

```bash
git clone https://github.com/Amritesh-co/openClaw-swarm
cd openClaw-swarm
```

### 2. Install OpenClaw & Ollama

```bash
npm install -g openclaw@latest
brew install ollama
```

Pull recommended models:
```bash
ollama pull qwen3:8b              # orchestrator + researcher
ollama pull qwen2.5-coder:14b    # coder + analyst
ollama pull mistral:7b            # writer
```

### 3. Configure OpenClaw

```bash
cp config/openclaw.json ~/.openclaw/openclaw.json
# Edit and set your gateway token:
nano ~/.openclaw/openclaw.json
```

### 4. Start OpenClaw Gateway

```bash
ollama serve         # start Ollama (or: brew services start ollama)
openclaw onboard     # first-time setup wizard
openclaw gateway start
```

### 5. Start the Agent Manager Dashboard

```bash
cd dashboard
npm install
npm start
# → open http://localhost:9999
```

### 6. (Optional) Connect a Channel

```bash
# Telegram
openclaw channels add telegram
openclaw agents bind --agent commander --channel telegram --chat-id YOUR_CHAT_ID

# Discord
openclaw channels add discord
openclaw agents bind --agent commander --channel discord --chat-id CHANNEL_ID
```

### 7. Run the Swarm

```bash
# Interactive TUI
openclaw tui

# One-shot task
openclaw swarm run "Research the top Rust web frameworks and write a comparison" \
  --config config/swarm.yaml
```

---

## Agent Manager Dashboard

The built-in dashboard runs at `http://localhost:9999` and lets you manage your entire swarm from the browser.

```
cd dashboard && npm start
```

### What You Can Do

| Action | Where in the UI |
|--------|----------------|
| View all agents | Left sidebar |
| Create a new agent | **+ New Agent** button (top right) |
| Delete an agent | Agent header → Delete Agent |
| Edit SOUL / IDENTITY / TOOLS / USER context | **Context** tab → choose file → edit → Save |
| Add / remove MCP servers per agent | **MCP Servers** tab |
| Add / remove skills per agent | **Skills** tab |
| Change model, tools, timeout | **Settings** tab |
| Check gateway online/offline | Top bar indicator |

### Creating a New Agent from the Dashboard

1. Click **+ New Agent**
2. Fill in name, description, model (auto-populated from Ollama), tools, and optional soul
3. Click **Create Agent** — `swarm.yaml` is updated, connections to Commander are wired automatically
4. Go to **Context** tab to refine the agent's personality and rules

> The dashboard is not yet deployed — to add it later, clone and `cd dashboard && npm start`.

---

## Swarm Configuration

`config/swarm.yaml` defines your entire agent team:

```yaml
swarm:
  name: openClaw-swarm
  max_concurrent: 5
  budget_usd: 10.0
  quality_gate: true
  model_strategy:
    orchestrator: "ollama/qwen3:8b"
    workers:      "ollama/qwen2.5-coder:14b"
    reviewer:     "ollama/mistral:7b"

agents:
  my-agent:
    description: What this agent does
    model: "ollama/qwen3:8b"
    tools: [Read, Write, WebSearch]
    soul: agents/my-agent/SOUL.md
    timeout: 300
```

Add new agents here or use the dashboard — both update the same file.

---

## Agent Context Files

Each agent reads four Markdown files that define its behavior:

| File | Purpose |
|------|---------|
| `SOUL.md` | Personality, core identity, hard rules — injected into every prompt |
| `IDENTITY.md` | Name, emoji, tone — cosmetic but affects inter-agent communication |
| `TOOLS.md` | Tool-specific notes and constraints for this agent |
| `USER.md` | Who you are — role, projects, preferences |

Edit these from the **Context** tab in the dashboard, or directly in the `agents/<name>/` folder.

---

## MCP Tool Integration

MCP (Model Context Protocol) servers expose standardized tool interfaces to agents. Configure them per agent via the dashboard or edit `agents/<name>/mcp.json`.

Servers defined in `mcp/mcp-servers.json`:

| Server | Purpose |
|--------|---------|
| `filesystem` | Local file read/write access |
| `brave-search` | Web search via Brave API |
| `memory` | Persistent key-value memory |
| `sqlite` | Structured agent task state |
| `puppeteer` | Browser automation for research |

Install any MCP server:
```bash
npx -y @modelcontextprotocol/server-<name>
```

---

## Skills System

Skills are Markdown files that trigger specific behaviors. Assign them per agent from the dashboard (**Skills** tab).

Custom swarm skills defined in `skills/SKILL.md`:

| Skill | Trigger | Handler Agent |
|-------|---------|--------------|
| `web-research` | "research", "find info" | researcher |
| `code-task` | "write code", "build", "fix" | coder |
| `data-analysis` | "analyze", "summarize data" | analyst |
| `write-content` | "write a doc", "draft email" | writer |
| `full-pipeline` | complex multi-step tasks | commander → all |
| `swarm-status` | "swarm status" | gateway |

Install community skills:
```bash
openclaw skills install web-research
openclaw skills list
```

---

## Pipeline Templates

Ready-to-use swarm pipelines in `templates/`:

### Research + Report
```bash
openclaw swarm run "Research X and write a full report" \
  --config templates/research-pipeline.yaml
```
Flow: `researcher → analyst → writer → commander → you`

### Dev Team (Research + Build + Document)
```bash
openclaw swarm run "Build a REST API for X" \
  --config templates/dev-team.yaml
```
Flow: `researcher → coder → writer → commander → you`

---

## Local LLM Setup (Ollama)

```bash
# Start Ollama
brew services start ollama

# Pull models
ollama pull qwen3:8b
ollama pull qwen2.5-coder:14b
ollama pull mistral:7b
ollama pull deepseek-r1:8b     # optional: reasoning tasks
ollama pull llama3.1:8b        # optional: general fallback

# Check what's running + VRAM usage
ollama ps

# Switch model on the fly (in TUI or chat)
/coder     # → qwen2.5-coder:14b
/qwen      # → qwen3:8b
/mistral   # → mistral:7b
```

Connect to OpenClaw via `~/.openclaw/openclaw.json`:
```json
{
  "agent": { "model": "ollama/qwen3:8b" },
  "env": {
    "OLLAMA_API_KEY": "ollama-local",
    "OLLAMA_MAX_LOADED_MODELS": "3",
    "OLLAMA_KEEP_ALIVE": "-1"
  }
}
```

`OLLAMA_KEEP_ALIVE: "-1"` keeps models in VRAM permanently — eliminates cold-start lag.

---

## Channel Integrations

| Channel | Setup |
|---------|-------|
| **Telegram** | `openclaw channels add telegram` → paste BotFather token → approve pairing |
| **Discord** | `openclaw channels add discord` → paste bot token |
| **Slack** | `openclaw channels add slack` |
| **WhatsApp** | `openclaw channels add whatsapp` → scan QR code |
| **TUI** | `openclaw tui` — no setup needed |

See `channels/telegram.md` and `channels/discord.md` for step-by-step instructions.

---

## Swarm Communication

Agents talk via OpenClaw's **TeammateTool** — 13 operations covering the full agent lifecycle:

| Category | Operations |
|----------|-----------|
| Team management | `spawnTeam`, `discoverTeams`, `cleanup` |
| Membership | `requestJoin`, `approveJoin`, `rejectJoin` |
| Messaging | `write` (direct), `broadcast` (all agents) |
| Task coordination | `approvePlan`, `rejectPlan` |
| Shutdown | `requestShutdown`, `approveShutdown`, `rejectShutdown` |

---

## Commands Cheatsheet

```bash
# Gateway
openclaw gateway start | stop | restart | status | logs
openclaw tui

# Swarm
openclaw swarm run "TASK" --config config/swarm.yaml
openclaw swarm run "TASK" --dry-run
openclaw swarm run "TASK" --max-agents 3 --budget 5.0

# Agents
openclaw agents list
openclaw agents bind --agent NAME --channel CHANNEL --chat-id ID

# Skills
openclaw skills install SKILL-NAME
openclaw skills list

# Schedule
openclaw schedule create --cron "0 8 * * *" --agent researcher --task "Morning briefing"
openclaw schedule list

# Dashboard
cd dashboard && npm start   # → http://localhost:9999

# Ollama
ollama serve
ollama list
ollama ps
```

---

## Documentation

The full manual is included in two formats:

- **[openclawSwarn_manual.md](./openclawSwarn_manual.md)** — 21-section Markdown manual
- **[openclawSwarn_manual.pdf](./openclawSwarn_manual.pdf)** — Same content as PDF

Manual covers: architecture, installation, Ollama setup, swarm config, agent definitions, context files, skills, MCP, channels, delegation patterns, memory, security, dashboard, troubleshooting, and a full commands cheatsheet.

---

## Roadmap

- [ ] Deploy Agent Manager Dashboard as a standalone web app
- [ ] Real-time agent status via WebSocket in the dashboard
- [ ] Drag-and-drop pipeline builder
- [ ] One-click skill install from ClawHub inside dashboard
- [ ] Agent cost tracking and budget alerts in dashboard
- [ ] Docker Compose for full stack deployment

---

## References

- [OpenClaw](https://github.com/openclaw/openclaw) — the core gateway
- [SwarmClaw](https://github.com/swarmclawai/swarmclaw) — multi-agent runtime
- [openclaw-swarm](https://github.com/Heldinhow/openclaw-swarm) — enhanced orchestration
- [openclaw-dashboard](https://github.com/mudrii/openclaw-dashboard) — monitoring dashboard
- [OpenClaw Mission Control](https://github.com/abhi1693/openclaw-mission-control) — full control plane
- [Awesome OpenClaw Skills](https://github.com/VoltAgent/awesome-openclaw-skills) — 5,400+ skills
- [MCP Servers Registry](https://www.npmjs.com/search?q=%40modelcontextprotocol)

---

## License

MIT — use it, fork it, extend it.
