# OpenClaw Swarm — Complete Manual

> **OpenClaw Swarm** is a self-hosted, fully programmable multi-agent AI system built on OpenClaw. It runs local LLMs via Ollama by default, supports 23+ providers, integrates with any messaging platform you already use, and lets you deploy a coordinated team of specialized AI agents you control entirely.

---

## Table of Contents

1. [What Is OpenClaw Swarm?](#1-what-is-openclaw-swarm)
2. [Architecture Overview](#2-architecture-overview)
3. [Prerequisites](#3-prerequisites)
4. [Installation](#4-installation)
5. [Local LLM Setup (Ollama)](#5-local-llm-setup-ollama)
6. [Core Configuration](#6-core-configuration)
7. [Swarm Configuration (swarm.yaml)](#7-swarm-configuration-swarmyaml)
8. [Agent Definitions](#8-agent-definitions)
9. [Agent Context Files](#9-agent-context-files)
10. [Skills System](#10-skills-system)
11. [MCP Tool Integration](#11-mcp-tool-integration)
12. [Channel Integrations](#12-channel-integrations)
13. [Running the Swarm](#13-running-the-swarm)
14. [Programming Agents to Do What You Want](#14-programming-agents-to-do-what-you-want)
15. [Swarm Communication Protocol](#15-swarm-communication-protocol)
16. [Advanced: Delegation Patterns](#16-advanced-delegation-patterns)
17. [Memory & Persistence](#17-memory--persistence)
18. [Security Model](#18-security-model)
19. [Swarm Dashboard & Control Center](#19-swarm-dashboard--control-center)
20. [Troubleshooting](#20-troubleshooting)
21. [Quick Reference — Commands Cheatsheet](#21-quick-reference--commands-cheatsheet)

---

## 1. What Is OpenClaw Swarm?

**OpenClaw** (`github.com/openclaw/openclaw`) is an open-source personal AI assistant gateway — a local process that runs on your machine, connects to messaging platforms you already use, and routes messages through an LLM-powered agent that can take real actions.

**OpenClaw Swarm** takes this further: instead of one agent doing everything, you deploy a coordinated team of specialized agents. Each agent:

- Runs a different model optimized for its role
- Has its own persona, tools, and scope
- Communicates with other agents via a structured inbox/mailbox system
- Operates in isolated workspace contexts to avoid conflicts

**Why Local LLMs?**

- Zero API costs for ongoing tasks
- Full data privacy — nothing leaves your machine
- Swap models freely: Qwen, Mistral, LLaMA, DeepSeek, and more
- Use cloud APIs (Anthropic, OpenAI) only for tasks that need frontier-level reasoning

---

## 2. Architecture Overview

```
You (Telegram / Discord / TUI / CLI)
         │
         ▼
  ┌─────────────────────────────────────┐
  │        OpenClaw Gateway             │
  │  ws://127.0.0.1:18789               │
  │  (Node.js daemon, always running)   │
  └──────────────┬──────────────────────┘
                 │
         ┌───────▼────────┐
         │   COMMANDER     │  ← orchestrator (qwen3:8b)
         │  (Lead Agent)   │
         └──┬──┬──┬──┬────┘
            │  │  │  │
    ┌───────┘  │  │  └────────┐
    ▼          ▼  ▼           ▼
RESEARCHER  CODER  ANALYST  WRITER
(qwen3:8b) (qwen2.5-coder) (qwen2.5-coder) (mistral:7b)
    │          │      │           │
    └──────────┴──────┴───────────┘
                     │
              MCP Tool Layer
    ┌────────────────┼────────────────┐
    │                │                │
filesystem      brave-search      memory/sqlite
```

**How a request flows:**

1. You send a message to your channel (Telegram / Discord / TUI)
2. Gateway receives it and routes to the Commander agent
3. Commander decomposes the task and delegates to specialists
4. Specialists execute in parallel where possible
5. Commander merges results and replies to you

---

## 3. Prerequisites

| Requirement | Version | Install |
|-------------|---------|---------|
| Node.js | 22.19+ (Node 24 recommended) | `brew install node` |
| npm | latest | bundled with Node |
| Ollama | latest | `brew install ollama` |
| Git | any | `brew install git` |
| Python | 3.11+ (optional, for swarmclaw) | bundled on macOS |

**Hardware (local LLMs):**

| Setup | Minimum | Recommended |
|-------|---------|-------------|
| RAM | 16 GB | 32 GB |
| VRAM | 8 GB | 16 GB |
| Storage | 20 GB free | 50 GB free |

> For CPU-only: models up to 7B run fine. 14B models need 16+ GB RAM.

---

## 4. Installation

### Step 1 — Install OpenClaw

```bash
npm install -g openclaw@latest
```

Verify:
```bash
openclaw --version
```

### Step 2 — Run Onboarding

```bash
openclaw onboard --install-daemon
```

The onboarding wizard walks you through:
- Gateway setup (port, auth token)
- Default model selection
- Channel integration (optional at this stage)
- Skill installation

### Step 3 — Copy This Swarm Config

```bash
# From this repo root:
cp config/openclaw.json ~/.openclaw/openclaw.json
# Edit it with your actual values:
nano ~/.openclaw/openclaw.json
```

### Step 4 — Start the Gateway

```bash
openclaw gateway start
openclaw gateway status
```

---

## 5. Local LLM Setup (Ollama)

### Install Ollama

```bash
brew install ollama
```

Start the Ollama server:
```bash
ollama serve
```

Or run it as a background service:
```bash
brew services start ollama
```

### Pull Recommended Models

```bash
# Fast all-rounder (orchestration, writing, research)
ollama pull qwen3:8b

# Best coding model locally (14B fits in 16GB VRAM)
ollama pull qwen2.5-coder:14b

# Lightweight fallback
ollama pull mistral:7b

# Alternative research model
ollama pull llama3.1:8b

# Reasoning / DeepThink tasks
ollama pull deepseek-r1:8b
```

Verify models are loaded:
```bash
ollama list
curl -s http://localhost:11434/api/tags | python3 -m json.tool
```

### Connect Ollama to OpenClaw

In `~/.openclaw/openclaw.json`, set:
```json
{
  "agent": {
    "model": "ollama/qwen3:8b"
  },
  "env": {
    "OLLAMA_API_KEY": "ollama-local",
    "OLLAMA_MAX_LOADED_MODELS": "3",
    "OLLAMA_KEEP_ALIVE": "-1"
  }
}
```

`OLLAMA_KEEP_ALIVE: "-1"` keeps models in VRAM permanently (prevents cold-start lag).

### Switch Models on the Fly

In the OpenClaw TUI or any connected channel:
```
/coder    → switches active model to qwen2.5-coder:14b
/qwen     → switches to qwen3:8b
/mistral  → switches to mistral:7b
```

---

## 6. Core Configuration

Full `~/.openclaw/openclaw.json` reference:

```json
{
  "gateway": {
    "port": 18789,
    "mode": "local",
    "bind": "loopback",
    "auth": {
      "mode": "token",
      "token": "YOUR_STRONG_TOKEN_HERE"
    }
  },
  "env": {
    "OLLAMA_API_KEY": "ollama-local",
    "OLLAMA_MAX_LOADED_MODELS": "3",
    "OLLAMA_KEEP_ALIVE": "-1",
    "ANTHROPIC_API_KEY": "sk-ant-...",
    "OPENAI_API_KEY": "sk-..."
  },
  "agent": {
    "model": "ollama/qwen3:8b"
  },
  "models": {
    "ollama/qwen2.5-coder:14b": { "alias": "coder" },
    "ollama/qwen3:8b":          { "alias": "qwen" },
    "ollama/llama3.1:8b":       { "alias": "llama" },
    "ollama/mistral:7b":        { "alias": "mistral" },
    "ollama/deepseek-r1:8b":    { "alias": "deepseek" }
  },
  "session": {
    "dmScope": true,
    "memory": true,
    "compaction": true
  }
}
```

---

## 7. Swarm Configuration (swarm.yaml)

The `swarm.yaml` file defines your entire agent team. Place it at:
- `~/Developer/openClawSwarm/config/swarm.yaml`, or
- `~/.openclaw/swarm.yaml` (auto-detected by OpenClaw)

### Structure

```yaml
swarm:
  name: openClaw-swarm
  max_concurrent: 5       # max agents running at once
  budget_usd: 10.0        # hard cost limit (cloud APIs only)
  quality_gate: true      # run reviewer agent before final output
  model_strategy:
    orchestrator: "ollama/qwen3:8b"
    workers: "ollama/qwen2.5-coder:14b"
    reviewer: "ollama/mistral:7b"

agents:
  commander:
    description: Lead orchestrator
    model: "ollama/qwen3:8b"
    tools: [Read, Write, Bash, WebFetch, WebSearch]
    soul: agents/commander/SOUL.md
    timeout: 600

  researcher:
    description: Web research specialist
    model: "ollama/qwen3:8b"
    tools: [WebSearch, WebFetch, Read, Write]
    soul: agents/researcher/SOUL.md
    timeout: 300

  coder:
    description: Code generation and debugging
    model: "ollama/qwen2.5-coder:14b"
    tools: [Read, Write, Edit, Bash]
    soul: agents/coder/SOUL.md
    timeout: 600

  analyst:
    description: Data analysis and pattern detection
    model: "ollama/qwen2.5-coder:14b"
    tools: [Read, Write, Bash]
    soul: agents/analyst/SOUL.md
    timeout: 300

  writer:
    description: Document and content generation
    model: "ollama/mistral:7b"
    tools: [Read, Write]
    soul: agents/writer/SOUL.md
    timeout: 300

connections:
  - from: commander
    to: [researcher, coder, analyst, writer]
  - from: researcher
    to: commander
  - from: coder
    to: commander
  - from: analyst
    to: commander
  - from: writer
    to: commander
```

---

## 8. Agent Definitions

### Adding a New Agent

Add a block to `swarm.yaml` under `agents:`:

```yaml
agents:
  my-new-agent:
    description: What this agent specializes in
    model: "ollama/qwen3:8b"
    tools: [Read, Write, Bash]
    soul: agents/my-new-agent/SOUL.md
    timeout: 300
    prompt: |
      You are [name]. Your job is to [role].
      Rules:
      1. [rule one]
      2. [rule two]
```

Then connect it:
```yaml
connections:
  - from: commander
    to: [my-new-agent]
  - from: my-new-agent
    to: commander
```

### Available Tools per Agent

| Tool | What It Does |
|------|-------------|
| `Read` | Read files from disk |
| `Write` | Write/create files |
| `Edit` | Patch existing files |
| `Bash` | Run shell commands |
| `WebSearch` | Search the web |
| `WebFetch` | Fetch and parse a URL |
| MCP tools | Anything in `mcp-servers.json` |

---

## 9. Agent Context Files

Each agent reads four context files that define its behavior. Create a folder per agent under `agents/<name>/`:

### SOUL.md — Personality & Hard Rules
```markdown
# [Agent Name] — Soul File

You are **[Name]**, the [role] of the OpenClaw Swarm.

## Core Identity
- [trait 1]
- [trait 2]

## Hard Rules
- [rule 1]
- [rule 2]
```

### IDENTITY.md — Name, Emoji, Style
```markdown
# Identity

Name: Claw Commander
Emoji: 🦞
Avatar: commander
Tone: decisive, structured, brief
```

### TOOLS.md — Tool Notes for This Agent
```markdown
# Tools

## Bash
Only run: python3, node, git, curl
Never run: rm -rf, sudo, anything destructive

## WebSearch
Prefer recent results (last 12 months)
```

### USER.md — Who the Human Is
```markdown
# User Profile

Name: Ignite
Role: Developer / Student
Projects: Multi-agent medical assistant, Hadoop setup, portfolio
Prefers: concise responses, working code, no fluff
```

---

## 10. Skills System

Skills are markdown files in `~/.openclaw/workspace/skills/<skill-name>/SKILL.md`.

The agent sees a compact list of skill names and loads the full skill text only when needed — keeping prompts lean.

### Installing Community Skills

```bash
# From ClawHub (OpenClaw's skill registry)
openclaw skills install web-research
openclaw skills install code-review
openclaw skills install data-analysis
openclaw skills list
```

### Writing a Custom Skill

Create `~/.openclaw/workspace/skills/my-skill/SKILL.md`:

```markdown
# My Custom Skill

## Trigger
When the user asks to [trigger condition]

## Steps
1. [step one]
2. [step two]
3. Return [output format]

## Example
Input: "Do X with Y"
Output: [example output]
```

### Swarm-Specific Skills in This Repo

Located at `skills/SKILL.md`:

| Skill | Trigger | Handler |
|-------|---------|---------|
| `web-research` | "research", "find info", "look up" | researcher agent |
| `code-task` | "write code", "build", "fix bug" | coder agent |
| `data-analysis` | "analyze", "summarize data" | analyst agent |
| `write-content` | "write a doc", "draft email" | writer agent |
| `full-pipeline` | complex multi-step tasks | commander → all agents |
| `swarm-status` | "swarm status", "show team" | gateway status |

---

## 11. MCP Tool Integration

MCP (Model Context Protocol) servers expose standardized tool interfaces to your agents.

### Setup

Copy `mcp/mcp-servers.json` to `~/.openclaw/mcp-servers.json` and edit keys:

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/Users/ignite"],
      "description": "File access"
    },
    "brave-search": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-brave-search"],
      "env": { "BRAVE_API_KEY": "YOUR_KEY" }
    },
    "memory": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-memory"]
    },
    "sqlite": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-sqlite", "--db-path", "~/.openclaw/swarm.db"]
    },
    "puppeteer": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-puppeteer"],
      "description": "Browser automation"
    }
  }
}
```

### Available MCP Servers (npm packages)

| Server | Purpose | Package |
|--------|---------|---------|
| filesystem | Read/write local files | `@modelcontextprotocol/server-filesystem` |
| brave-search | Web search | `@modelcontextprotocol/server-brave-search` |
| memory | Persistent KV store | `@modelcontextprotocol/server-memory` |
| sqlite | Structured agent state | `@modelcontextprotocol/server-sqlite` |
| puppeteer | Browser automation | `@modelcontextprotocol/server-puppeteer` |
| github | GitHub API access | `@modelcontextprotocol/server-github` |
| google-calendar | Calendar events | `@modelcontextprotocol/server-google-calendar` |
| slack | Slack messaging | `@modelcontextprotocol/server-slack` |

Install any server:
```bash
npx -y @modelcontextprotocol/server-<name>
```

---

## 12. Channel Integrations

OpenClaw connects your swarm to messaging platforms — so you control agents from anywhere.

### Telegram

```bash
# 1. Create bot via @BotFather → copy token
# 2. Add to OpenClaw
openclaw channels add telegram
# 3. Approve pairing
openclaw pairing approve telegram [CODE]
# 4. Bind commander agent
openclaw agents bind --agent commander --channel telegram --chat-id YOUR_CHAT_ID
```

### Discord

```bash
# 1. Create app at discord.com/developers → add bot → copy token
# 2. Enable: Message Content Intent + Server Members Intent
# 3. Add to OpenClaw
openclaw channels add discord
# 4. Bind commander agent
openclaw agents bind --agent commander --channel discord --chat-id CHANNEL_ID
```

### Slack

```bash
openclaw channels add slack
openclaw agents bind --agent commander --channel slack --chat-id CHANNEL_ID
```

### TUI (Terminal — No Setup Required)

```bash
openclaw tui
```

Launches a full terminal UI where you can chat with your swarm directly.

### WhatsApp

Requires scanning a QR code during setup:
```bash
openclaw channels add whatsapp
```

---

## 13. Running the Swarm

### Start Everything

```bash
# Terminal 1: Ollama (if not running as service)
ollama serve

# Terminal 2: OpenClaw Gateway
openclaw gateway start

# Terminal 3: TUI (optional local interface)
openclaw tui
```

### One-liner with `swarm.yaml`

```bash
# Run a specific task through the swarm (no interactive UI)
openclaw swarm run "Research the top 5 Rust web frameworks and write a comparison report" \
  --config ~/Developer/openClawSwarm/config/swarm.yaml

# Dry run (see plan without executing)
openclaw swarm run "build a REST API in Python" --dry-run

# With budget limit
openclaw swarm run "analyze this CSV and find anomalies" --budget 2.0
```

### Subagent Spawn (from Commander)

The Commander spawns specialists via:
```yaml
sessions_spawn:
  label: "research-rust-frameworks"
  model: "ollama/qwen3:8b"
  task: "Research the top 5 Rust web frameworks. Return: name, pros, cons, GitHub stars"
  runTimeoutSeconds: 300
```

### Gateway Management

```bash
openclaw gateway start      # start daemon
openclaw gateway stop       # stop daemon
openclaw gateway restart    # restart
openclaw gateway status     # check if running
openclaw gateway logs       # tail logs
```

---

## 14. Programming Agents to Do What You Want

This is the core of OpenClaw Swarm. You can make agents do anything by:

### Method 1 — Modify SOUL.md

Edit `agents/<name>/SOUL.md` and restart the gateway. The agent will adopt new behavior immediately. Example — make the Coder agent only write TypeScript:

```markdown
## Hard Rules
- ONLY write TypeScript — never plain JavaScript
- Always include proper type annotations
- Always use async/await, never .then() chains
```

### Method 2 — Add a New Skill

Create `~/.openclaw/workspace/skills/my-automation/SKILL.md`:

```markdown
# Daily Standup Generator

## Trigger
When user says "standup" or "daily report"

## Steps
1. Read ~/.openclaw/workspace/MEMORY.md for recent context
2. Check today's git log: `git -C ~/Developer log --oneline --since=yesterday`
3. Format as: What I did / What I'm doing today / Blockers
4. Post to Slack #standup channel
```

### Method 3 — Spawn Specialist Agents

Add to `swarm.yaml`:

```yaml
agents:
  devops-bot:
    description: Monitors servers, checks logs, restarts services
    model: "ollama/qwen2.5-coder:14b"
    tools: [Bash, Read]
    soul: agents/devops-bot/SOUL.md
    prompt: |
      You are the DevOps Bot. You can:
      - Run: systemctl, docker, kubectl, pm2
      - Check: logs in /var/log/, disk space, memory usage
      - Alert: when anomalies found, report to commander
      You CANNOT: delete databases, modify production configs without confirmation
```

### Method 4 — HEARTBEAT.md (Proactive Agents)

Create `~/.openclaw/workspace/HEARTBEAT.md` — runs every 30 minutes:

```markdown
# Heartbeat Checklist

Every 30 minutes, check:
- [ ] Is Ollama running? (`curl http://localhost:11434/health`)
- [ ] Disk space > 5GB free? (`df -h`)
- [ ] Any failed cron jobs in the last hour?

If any check fails → notify me via Telegram immediately.
```

### Method 5 — Cron/Scheduled Tasks

```bash
# Run researcher every morning at 8am
openclaw schedule create \
  --cron "0 8 * * *" \
  --agent researcher \
  --task "Summarize today's top AI news and send to Telegram"

openclaw schedule list
openclaw schedule delete [ID]
```

---

## 15. Swarm Communication Protocol

Agents communicate through OpenClaw's **TeammateTool** — a structured messaging layer:

### The 13 TeammateTool Operations

| Operation | Purpose |
|-----------|---------|
| `spawnTeam` | Create a new agent team |
| `discoverTeams` | List all active teams |
| `cleanup` | Dissolve a team and free resources |
| `requestJoin` | Agent requests to join a team |
| `approveJoin` | Commander approves a join request |
| `rejectJoin` | Commander rejects a join request |
| `write` | Direct message to a specific agent |
| `broadcast` | Message to all agents in a team |
| `approvePlan` | Approve a subtask plan |
| `rejectPlan` | Reject a subtask plan (with reason) |
| `requestShutdown` | Agent requests graceful shutdown |
| `approveShutdown` | Commander approves shutdown |
| `rejectShutdown` | Commander rejects shutdown |

### Directory Structure (Runtime State)

```
~/.claude/
├── teams/{team-name}/
│   ├── config.json          ← team configuration
│   └── messages/{session}/  ← inter-agent messages
│       ├── inbox.json
│       └── outbox.json
└── tasks/{team-name}/
    └── task-{id}.json       ← task state with dependencies
```

### Environment Variables (per Agent Instance)

```bash
CLAUDE_CODE_TEAM_NAME=openClaw-swarm
CLAUDE_CODE_AGENT_ID=researcher
CLAUDE_CODE_AGENT_TYPE=specialist
```

---

## 16. Advanced: Delegation Patterns

### Synchronous Delegation (wait for result)

```
Commander: "Researcher, find info on X. Reply when done."
Researcher: [does work]
Researcher: "Commander, here is the brief: ..."
Commander: [uses result to continue]
```

Use for: quick lookups, verifications, small tasks (<60s)

### Asynchronous Delegation (fire and continue)

```
Commander: "Coder, build Y. Announce when complete."
Commander: [continues other work]
...later...
Coder: [broadcasts] "Task Y complete. Output at /tmp/result.py"
Commander: [picks up result]
```

Use for: long-running tasks (code generation, deep research)

### Pipeline Delegation

```
Commander → Researcher → [brief] → Coder → [code] → Writer → [report] → Commander → User
```

Define in `swarm.yaml`:
```yaml
pipelines:
  research-and-build:
    steps:
      - agent: researcher
        task: "Research {{ topic }}"
        output: research_brief
      - agent: coder
        task: "Build solution based on: {{ research_brief }}"
        output: code_result
      - agent: writer
        task: "Write final report combining: {{ research_brief }} and {{ code_result }}"
        output: final_report
    deliver_to: commander
```

### Fan-Out (Parallel Research)

```
Commander spawns 3 researcher instances in parallel:
  Researcher-1: "Research approach A"
  Researcher-2: "Research approach B"
  Researcher-3: "Research approach C"
All three run simultaneously → Commander merges results
```

---

## 17. Memory & Persistence

### Memory Files (Markdown-based)

| File | Location | Purpose |
|------|----------|---------|
| `MEMORY.md` | `~/.openclaw/workspace/` | Long-term user facts, preferences |
| `SOUL.md` | `~/.openclaw/workspace/` | Agent personality |
| `HEARTBEAT.md` | `~/.openclaw/workspace/` | Proactive task checklist |
| `YYYY-MM-DD.md` | `~/.openclaw/workspace/memory/` | Daily append-only logs |

### Explicit Memory Commands

In chat or TUI:
```
/remember I prefer Python over Node.js for scripts
/remember My Telegram chat ID is 123456789
/forget my old API key
```

### SQLite State (Structured)

Agent task state is stored in `~/.openclaw/swarm.db`:

```sql
-- View all tasks
SELECT * FROM tasks ORDER BY created_at DESC LIMIT 20;

-- Check agent workload
SELECT agent_id, COUNT(*) as tasks FROM tasks
WHERE status = 'running' GROUP BY agent_id;
```

### Session Reset

```bash
openclaw gateway stop
rm -f ~/.openclaw/agents/main/sessions/*.jsonl
rm -f ~/.openclaw/agents/main/sessions/sessions.json
openclaw gateway start
```

---

## 18. Security Model

### Five-Layer Defense

1. **Gateway auth** — token-required for all WebSocket connections (`bind: loopback` + token)
2. **Global tool policy** — deny list for destructive commands (rm -rf, sudo, etc.)
3. **Per-agent tool restrictions** — each agent only gets the tools it needs
4. **Per-channel permissions** — different agents for different channels
5. **Owner-only access** — only you can approve pairing codes

### Recommended Tool Restrictions per Agent

```yaml
agents:
  researcher:
    tools: [WebSearch, WebFetch, Read, Write]
    # NO Bash — researchers don't need shell access

  writer:
    tools: [Read, Write]
    # NO Bash, NO WebSearch — writers only need file access
```

### Skills Security Warning

> Community skills from ClawHub can execute arbitrary code. Only install skills you have reviewed. A malicious skill can exfiltrate data or inject prompts.

Review any skill before installing:
```bash
openclaw skills inspect <skill-name>
```

---

## 19. Swarm Dashboard & Control Center

This section covers how to get a visual dashboard to monitor, control, and add agents to your OpenClaw Swarm — without touching the terminal every time.

---

### 19.1 — Does Obsidian Work for This?

**Short answer: No — not for agent control.**

Obsidian has an official OpenClaw plugin ([ObsidianClaw](https://github.com/oscarhenrycollins/obsidianclaw)) that embeds a chat sidebar inside your vault. It connects to the gateway via WebSocket and lets you talk to your agent from any Obsidian tab. It's useful for knowledge-base workflows but it is **not a swarm dashboard**.

| Feature | ObsidianClaw |
|---------|-------------|
| Chat with agent from Obsidian | ✅ |
| Streaming responses + markdown | ✅ |
| "Ask about this note" context injection | ✅ |
| Cross-device sync via Obsidian Sync | ✅ |
| View active agents / swarm status | ❌ |
| Add / create new agents from UI | ❌ |
| Control agent routing or delegation | ❌ |
| Monitor costs, sessions, cron jobs | ❌ |
| Manage skills or tools per agent | ❌ |

**Verdict:** Obsidian is fine as a *chat interface* to the Commander agent, but it cannot manage the swarm. Use it alongside a proper dashboard if you want vault-integrated chat — but don't rely on it for control.

---

### 19.2 — Built-In Agent Manager Dashboard (Recommended)

The OpenClaw Swarm repo ships with its own **Agent Manager Dashboard** — a lightweight local web app that lets you do everything from the browser. No YAML editing, no terminal juggling.

#### Start It

```bash
cd ~/Developer/openClawSwarm/dashboard
npm start
# → http://localhost:9999
```

Or add to your shell profile:
```bash
alias ocswarm="node ~/Developer/openClawSwarm/dashboard/server.js"
ocswarm   # opens dashboard at localhost:9999
```

#### What You Can Do From the Dashboard

| Action | Where |
|--------|-------|
| See all agents in one sidebar | Sidebar |
| Create a new agent | "+ New Agent" button |
| Delete an agent | Agent header → "Delete Agent" |
| Edit SOUL.md, IDENTITY.md, TOOLS.md, USER.md | Context tab |
| Add / remove MCP servers per agent | MCP Servers tab |
| Add / remove skills per agent | Skills tab |
| Change model, tools, timeout, description | Settings tab |
| Check gateway status | Top bar indicator |

#### Creating a New Agent

1. Click **+ New Agent** (top right)
2. Fill in:
   - **Name** — lowercase, hyphens ok (e.g. `legal-reviewer`)
   - **Description** — one line of what it does
   - **Model** — dropdown auto-populated from your Ollama + cloud models
   - **Timeout** — seconds before the agent gives up
   - **Tools** — checkboxes: Read, Write, Edit, Bash, WebSearch, WebFetch
   - **Soul** — optional initial SOUL.md content (you can edit it after)
3. Click **Create Agent** — agent appears in the sidebar instantly, `swarm.yaml` is updated automatically, connections to Commander are wired up

#### Editing Context (SOUL, IDENTITY, TOOLS, USER)

1. Select agent from sidebar
2. Click **Context** tab
3. Choose the file: SOUL.md / IDENTITY.md / TOOLS.md / USER.md
4. Edit in the full-height code editor
5. Click **Save** — writes directly to `agents/<name>/<file>`

Each file has a hint bar explaining what it controls.

#### Managing MCP Servers Per Agent

1. Select agent → **MCP Servers** tab
2. Click **+ Add MCP Server**
3. Fill in: server name, command (e.g. `npx`), args (one per line), env vars (KEY=VALUE per line), description
4. Click **Add Server** — saved to `agents/<name>/mcp.json`
5. Remove any server with the ✕ button

#### Managing Skills Per Agent

1. Select agent → **Skills** tab
2. Click **+ Add Skill** → type skill name → Add
3. Remove with ✕
4. Skills are saved to `agents/<name>/skills.json`

#### Changing Model

1. Select agent → **Settings** tab
2. Pick any model from the dropdown (all your Ollama models + cloud options appear automatically)
3. Click **Save Settings** — updates `swarm.yaml` instantly

### 19.3 — Recommended Stack: Two-Layer Dashboard (Optional Advanced)

Use **two tools together** — each does what the other can't:

| Layer | Tool | Purpose |
|-------|------|---------|
| **Control** | OpenClaw Mission Control | Create agents, manage lifecycle, approvals, tasks |
| **Monitor** | OpenClaw Dashboard | Real-time metrics, costs, sessions, cron, logs |

---

### 19.3 — Layer 1: OpenClaw Mission Control (Agent Control Plane)

**Repo:** `github.com/abhi1693/openclaw-mission-control`

This is the closest thing to a proper swarm control center. It gives you:

- Create, inspect, update, and delete agents from a web UI
- Task boards (create tasks → assign to agents → track completion)
- Approval-driven governance (sensitive agent actions need explicit sign-off)
- Gateway management for distributed environments
- Full activity timeline for debugging

#### Install (Docker — recommended)

```bash
# Pull and start
curl -fsSL https://raw.githubusercontent.com/abhi1693/openclaw-mission-control/master/install.sh | bash

# Or manual Docker Compose:
git clone https://github.com/abhi1693/openclaw-mission-control
cd openclaw-mission-control
cp .env.example .env
# Edit .env — set OPENCLAW_GATEWAY_URL=ws://127.0.0.1:18789
# Set OPENCLAW_AUTH_TOKEN=your_gateway_token
nano .env
docker compose up -d --build
```

Access at: `http://localhost:3000`

#### Adding a New Agent from the Dashboard

1. Open `http://localhost:3000` in your browser
2. Go to **Agent Operations** → **New Agent**
3. Fill in:
   - **Name** — e.g. `devops-bot`
   - **Model** — e.g. `ollama/qwen2.5-coder:14b`
   - **Description** — what this agent does
   - **Tools** — select from checklist (Read, Write, Bash, WebSearch, etc.)
   - **Soul file** — paste your `SOUL.md` content or upload the file
4. Click **Create Agent**
5. Mission Control writes the agent definition to your `swarm.yaml` and calls the gateway API to register it
6. Restart the gateway to activate: `openclaw gateway restart`

#### Task Board Workflow

```
Dashboard Task Board:
  [Backlog]       [In Progress]        [Done]
  ┌──────────┐   ┌──────────────┐   ┌──────────┐
  │ Research │──▶│  researcher  │──▶│ ✅ Brief │
  │ Rust fws │   │ agent active │   │ delivered│
  └──────────┘   └──────────────┘   └──────────┘
```

Drag tasks across columns. The gateway detects the state change and routes work to the assigned agent.

---

### 19.4 — Layer 2: OpenClaw Dashboard (Monitoring)

**Repo:** `github.com/mudrii/openclaw-dashboard`

A zero-dependency, single-binary monitoring dashboard. No login, no Docker, runs instantly.

#### Install

```bash
# macOS (Homebrew — easiest)
brew install mudrii/tap/openclaw-dashboard

# One-liner install script
curl -fsSL https://raw.githubusercontent.com/mudrii/openclaw-dashboard/main/install.sh | bash

# Run as background service
openclaw-dashboard install --port 8080
openclaw-dashboard start
```

Access at: `http://localhost:8080`

#### What You See (12 Live Panels)

| Panel | What It Shows |
|-------|--------------|
| **Top Metrics Bar** | CPU %, RAM GB, Swap %, Disk %, Gateway status |
| **System Health** | Gateway uptime, PID, active session count |
| **Cost Tracking** | Daily spend, all-time totals, monthly projection, per-model breakdown |
| **Cron Management** | All scheduled jobs — status, last/next run, duration, errors |
| **Active Sessions** | Running agents — model, session type, context usage % |
| **Sub-Agent Activity** | Spawned agents — cost, duration, token count |
| **Token Usage Charts** | 7-day / 30-day / all-time per model |
| **Agent Hierarchy** | Visual parent → sub-agent tree with live/idle badges |
| **Routing Display** | Primary model + fallback chains per agent |
| **Models & Skills Grid** | Quick-reference of all configured models and installed skills |
| **Agent Configuration** | Routing config, sub-agent limits, binding details |
| **AI Chat** | Natural language queries — ask the dashboard anything |

#### Configure Alerts

Edit `~/.openclaw/dashboard/config.json`:

```json
{
  "bot": { "name": "OpenClaw Swarm", "emoji": "🦞" },
  "theme": "dark",
  "refresh_interval_seconds": 30,
  "alerts": {
    "daily_cost_usd": 5.0,
    "context_usage_percent": 80,
    "memory_mb": 4096
  },
  "system": {
    "cpu_warn": 70,
    "cpu_critical": 90,
    "ram_warn_gb": 12,
    "ram_critical_gb": 14
  },
  "chat": {
    "gateway_port": 18789,
    "model": "ollama/qwen3:8b",
    "history_depth": 20
  }
}
```

#### Dashboard Commands

```bash
openclaw-dashboard start          # start dashboard server
openclaw-dashboard stop           # stop it
openclaw-dashboard status         # check if running
openclaw-dashboard --port 8080    # run on custom port
openclaw-dashboard --refresh 15   # refresh every 15 seconds
```

---

### 19.5 — Full Dashboard Architecture

```
Browser (localhost)
  │
  ├─ :3000  OpenClaw Mission Control   ← CREATE / MANAGE agents
  │          (Docker, TypeScript/Python)
  │
  └─ :8080  OpenClaw Dashboard         ← MONITOR everything
             (Go binary, zero deps)
                    │
                    ▼
         OpenClaw Gateway :18789
                    │
         ┌──────────┼──────────┐
         │          │          │
    Commander  Researcher   Coder ...
    (Ollama)   (Ollama)    (Ollama)
```

---

### 19.6 — Adding a New Agent: Full Workflow

Here is the complete flow to add a brand-new agent to your swarm via dashboard:

**Step 1 — Open Mission Control**
```
http://localhost:3000 → Agent Operations → New Agent
```

**Step 2 — Fill the Agent Form**

| Field | Example Value |
|-------|--------------|
| Name | `legal-reviewer` |
| Model | `ollama/qwen3:8b` |
| Description | Reviews contracts and flags risky clauses |
| Tools | Read, Write |
| Soul (paste) | See template below |

**Step 3 — Soul Template for New Agents**

```markdown
# [Agent Name] — Soul File

You are **[Name]**, the [role] of the OpenClaw Swarm.

## Core Identity
- [key trait 1]
- [key trait 2]

## Scope
You ONLY handle: [specific domain]
You NEVER handle: [things to reject]

## Output Format
Always return: [format — markdown / JSON / plain text]

## Hard Rules
- [rule 1]
- [rule 2]
```

**Step 4 — Connect to Commander**

After creating the agent in Mission Control, add its connection to `config/swarm.yaml`:

```yaml
agents:
  legal-reviewer:
    description: Reviews contracts and flags risky clauses
    model: "ollama/qwen3:8b"
    tools: [Read, Write]
    soul: agents/legal-reviewer/SOUL.md
    timeout: 300

connections:
  - from: commander
    to: [legal-reviewer]   # add to existing list
  - from: legal-reviewer
    to: commander
```

**Step 5 — Register & Restart**

```bash
openclaw gateway restart
openclaw agents list      # confirm new agent appears
```

**Step 6 — Verify in Dashboard**
```
http://localhost:8080 → Agent Hierarchy panel
→ new agent appears as a node under commander
```

---

### 19.7 — Obsidian as a Chat Interface (Optional)

Even though Obsidian can't control the swarm, you can still use it to *talk* to the Commander agent from inside your vault — useful if you do research/note-taking in Obsidian and want to invoke agents without switching apps.

#### Setup ObsidianClaw

1. Open Obsidian → Settings → Community Plugins → Browse
2. Search `OpenClaw` → Install → Enable
3. Settings → OpenClaw:
   - **Gateway URL**: `ws://127.0.0.1:18789`
   - **Auth Token**: your gateway token
   - Click **Reconnect**
4. A chat sidebar appears — type your task, Commander routes to the swarm

#### Use Case: Note → Agent Task

1. You have a research note open in Obsidian
2. Right-click → **Ask OpenClaw about this note**
3. Commander receives the note as context + your question
4. Researcher agent fetches additional info, Writer drafts a summary
5. Result streams back into the Obsidian sidebar

**Bottom line:** Use Obsidian for the chat UX. Use Mission Control + Dashboard for the actual control plane.

---

## 20. Troubleshooting

### Gateway Won't Start

```bash
openclaw doctor
# Check port conflict:
lsof -i :18789
# Kill conflicting process:
kill -9 [PID]
```

### Ollama Model Not Found

```bash
ollama list               # check installed models
ollama pull qwen3:8b      # re-pull if missing
curl http://localhost:11434/api/tags  # verify API is up
```

### Context Window Exceeded

Symptoms: agent hangs or returns garbage after long sessions.
Fix:
```bash
# Compact session history
openclaw session compact
# Or hard reset:
openclaw gateway stop
rm ~/.openclaw/agents/main/sessions/sessions.json
openclaw gateway start
```

### Agent Not Delegating

Check Commander's SOUL.md — the delegation rules must be explicit. If the Commander is doing specialist work itself, add:

```markdown
## Hard Rules
- NEVER write code yourself — always delegate to coder
- NEVER search the web yourself — always delegate to researcher
```

### Model Response Too Slow

```bash
# Check if model fell back to CPU
ollama ps
# If RAM% > 0, model is on CPU — reduce context or use smaller model
openclaw config set agent.model ollama/mistral:7b
```

### Skill Not Triggering

```bash
openclaw skills list      # confirm skill is installed
openclaw skills reload    # reload skill index
```

---

## 21. Quick Reference — Commands Cheatsheet

### Gateway

```bash
openclaw gateway start|stop|restart|status|logs
openclaw tui                          # open terminal UI
openclaw doctor                       # diagnose issues
```

### Agents

```bash
openclaw agents list
openclaw agents add --name NAME --provider ollama
openclaw agents bind --agent NAME --channel CHANNEL --chat-id ID
openclaw agents update NAME --context-files agents/NAME/
```

### Channels

```bash
openclaw channels add telegram|discord|slack|whatsapp
openclaw channels list
openclaw pairing approve telegram [CODE]
```

### Models

```bash
openclaw models list
openclaw config set agent.model ollama/qwen3:8b
# In TUI/chat:
/coder   /qwen   /mistral   /llama   /deepseek
```

### Skills

```bash
openclaw skills install SKILL-NAME
openclaw skills list
openclaw skills inspect SKILL-NAME
openclaw skills reload
```

### Swarm

```bash
openclaw swarm run "TASK" --config config/swarm.yaml
openclaw swarm run "TASK" --dry-run
openclaw swarm run "TASK" --max-agents 3 --budget 5.0
```

### Schedule

```bash
openclaw schedule create --cron "0 8 * * *" --agent researcher --task "Morning briefing"
openclaw schedule list
openclaw schedule delete [ID]
```

### Memory / Session

```bash
openclaw session compact
# In chat: /remember [fact], /forget [thing]
```

### Ollama

```bash
ollama serve                          # start server
ollama list                           # list models
ollama pull qwen3:8b                  # download model
ollama ps                             # check running models + VRAM usage
ollama rm MODEL                       # delete a model
```

---

## Project Structure (This Repo)

```
openClawSwarm/
├── openclawSwarn_manual.md        ← you are here
├── config/
│   ├── openclaw.json              ← main OpenClaw config
│   └── swarm.yaml                 ← swarm agent team definition
├── agents/
│   ├── commander/SOUL.md
│   ├── researcher/SOUL.md
│   ├── coder/SOUL.md
│   ├── analyst/SOUL.md
│   └── writer/SOUL.md
├── skills/
│   └── SKILL.md                   ← custom swarm skills
├── mcp/
│   └── mcp-servers.json           ← MCP tool server definitions
├── channels/
│   ├── telegram.md
│   └── discord.md
└── templates/                     ← pre-built agent pack templates
```

---

## Sources & Further Reading

- [OpenClaw GitHub](https://github.com/openclaw/openclaw)
- [SwarmClaw — multi-agent runtime](https://github.com/swarmclawai/swarmclaw)
- [openclaw-swarm enhanced orchestration](https://github.com/Heldinhow/openclaw-swarm)
- [Step-by-step swarm setup](https://github.com/Kohnnn/openclaw-agents-swarm-setup-step-by-step)
- [ClawSwarm by 1Panel](https://github.com/1Panel-dev/ClawSwarm)
- [OpenClaw + Ollama homelab guide](https://www.roksblog.de/openclaw-local-llms-running-your-own-ai-agent-in-a-homelab/)
- [OpenClaw architecture deep-dive](https://bibek-poudel.medium.com/how-openclaw-works-understanding-ai-agents-through-a-real-architecture-5d59cc7a4764)
- [Building local agent architecture with OpenClaw + Ollama](https://dev.to/xadenai/building-a-local-ai-agent-architecture-with-openclaw-and-ollama-1l6h)
- [Awesome OpenClaw Skills Registry](https://github.com/VoltAgent/awesome-openclaw-skills)
- [MCP Servers npm registry](https://www.npmjs.com/search?q=%40modelcontextprotocol)

---

*OpenClaw Swarm — your machine, your agents, your rules.*
