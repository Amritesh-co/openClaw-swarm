const express = require('express');
const path = require('path');
const fs = require('fs').promises;
const yaml = require('js-yaml');
const WebSocket = require('ws');

const app = express();
const PORT = 9999;
const ROOT = path.join(process.env.HOME, 'Developer', 'openClawSwarm');
const SWARM_YAML = path.join(ROOT, 'config', 'swarm.yaml');
const AGENTS_DIR = path.join(ROOT, 'agents');
const GATEWAY_URL = 'ws://127.0.0.1:18789';

const AVAILABLE_TOOLS = ['Read', 'Write', 'Edit', 'Bash', 'WebSearch', 'WebFetch'];
const CONTEXT_FILES = ['SOUL.md', 'IDENTITY.md', 'TOOLS.md', 'USER.md'];
const CLOUD_MODELS = [
  'anthropic/claude-opus-4-7',
  'anthropic/claude-sonnet-4-6',
  'anthropic/claude-haiku-4-5',
  'openai/gpt-4o',
  'openai/gpt-4o-mini',
  'openrouter/auto',
];

app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

async function readSwarm() {
  const raw = await fs.readFile(SWARM_YAML, 'utf8');
  return yaml.load(raw);
}

async function writeSwarm(data) {
  await fs.writeFile(SWARM_YAML, yaml.dump(data, { lineWidth: -1 }), 'utf8');
}

async function readFileSafe(filePath, fallback = '') {
  try { return await fs.readFile(filePath, 'utf8'); }
  catch { return fallback; }
}

async function readJsonSafe(filePath, fallback = {}) {
  try { return JSON.parse(await fs.readFile(filePath, 'utf8')); }
  catch { return fallback; }
}

// ── GATEWAY STATUS ─────────────────────────────────────────────────────────
app.get('/api/gateway/status', (req, res) => {
  const ws = new WebSocket(GATEWAY_URL);
  const timer = setTimeout(() => { ws.terminate(); res.json({ status: 'offline' }); }, 2000);
  ws.on('open', () => { clearTimeout(timer); ws.close(); res.json({ status: 'online' }); });
  ws.on('error', () => { clearTimeout(timer); res.json({ status: 'offline' }); });
});

// ── MODELS ──────────────────────────────────────────────────────────────────
app.get('/api/models', async (req, res) => {
  try {
    const r = await fetch('http://localhost:11434/api/tags');
    const data = await r.json();
    const local = (data.models || []).map(m => `ollama/${m.name}`);
    res.json([...local, ...CLOUD_MODELS]);
  } catch {
    res.json(['ollama/qwen3:8b', 'ollama/qwen2.5-coder:14b', 'ollama/mistral:7b', ...CLOUD_MODELS]);
  }
});

// ── AGENTS LIST ─────────────────────────────────────────────────────────────
app.get('/api/agents', async (req, res) => {
  try {
    const swarm = await readSwarm();
    res.json(swarm.agents || {});
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── CREATE AGENT ────────────────────────────────────────────────────────────
app.post('/api/agents', async (req, res) => {
  try {
    const { name, description, model, tools, timeout } = req.body;
    if (!name || !/^[a-z0-9-_]+$/.test(name))
      return res.status(400).json({ error: 'Name must be lowercase alphanumeric, hyphens or underscores' });

    const swarm = await readSwarm();
    if (!swarm.agents) swarm.agents = {};
    if (swarm.agents[name]) return res.status(400).json({ error: 'Agent already exists' });

    const agentDir = path.join(AGENTS_DIR, name);
    await fs.mkdir(agentDir, { recursive: true });

    await fs.writeFile(path.join(agentDir, 'SOUL.md'),
      `# ${name} — Soul File\n\nYou are **${name}**, a specialist in the OpenClaw Swarm.\n\n## Core Identity\n- \n\n## Hard Rules\n- \n`);
    await fs.writeFile(path.join(agentDir, 'IDENTITY.md'),
      `# Identity\n\nName: ${name}\nEmoji: 🤖\nTone: professional\n`);
    await fs.writeFile(path.join(agentDir, 'TOOLS.md'), `# Tools\n\n`);
    await fs.writeFile(path.join(agentDir, 'USER.md'), `# User Profile\n\n`);
    await fs.writeFile(path.join(agentDir, 'mcp.json'), JSON.stringify({ mcpServers: {} }, null, 2));
    await fs.writeFile(path.join(agentDir, 'skills.json'), JSON.stringify({ skills: [] }, null, 2));

    swarm.agents[name] = {
      description: description || '',
      model: model || 'ollama/qwen3:8b',
      tools: tools || ['Read', 'Write'],
      soul: `agents/${name}/SOUL.md`,
      timeout: timeout || 300,
    };

    if (!swarm.connections) swarm.connections = [];
    let fromCommander = swarm.connections.find(c => c.from === 'commander');
    if (fromCommander) {
      if (!Array.isArray(fromCommander.to)) fromCommander.to = [fromCommander.to];
      if (!fromCommander.to.includes(name)) fromCommander.to.push(name);
    }
    if (!swarm.connections.find(c => c.from === name && c.to === 'commander'))
      swarm.connections.push({ from: name, to: 'commander' });

    await writeSwarm(swarm);
    res.json({ success: true, agent: swarm.agents[name] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── DELETE AGENT ────────────────────────────────────────────────────────────
app.delete('/api/agents/:name', async (req, res) => {
  try {
    const { name } = req.params;
    if (name === 'commander') return res.status(400).json({ error: 'Cannot delete commander' });

    const swarm = await readSwarm();
    if (!swarm.agents?.[name]) return res.status(404).json({ error: 'Agent not found' });

    delete swarm.agents[name];
    if (swarm.connections) {
      swarm.connections = swarm.connections
        .filter(c => c.from !== name)
        .map(c => {
          if (Array.isArray(c.to)) c.to = c.to.filter(t => t !== name);
          return c;
        });
    }
    await writeSwarm(swarm);
    await fs.rm(path.join(AGENTS_DIR, name), { recursive: true, force: true });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── UPDATE AGENT (model, tools, description, timeout) ───────────────────────
app.put('/api/agents/:name', async (req, res) => {
  try {
    const { name } = req.params;
    const swarm = await readSwarm();
    if (!swarm.agents?.[name]) return res.status(404).json({ error: 'Agent not found' });
    swarm.agents[name] = { ...swarm.agents[name], ...req.body };
    await writeSwarm(swarm);
    res.json({ success: true, agent: swarm.agents[name] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── CONTEXT FILES ───────────────────────────────────────────────────────────
app.get('/api/agents/:name/context', async (req, res) => {
  try {
    const dir = path.join(AGENTS_DIR, req.params.name);
    const result = {};
    for (const f of CONTEXT_FILES)
      result[f] = await readFileSafe(path.join(dir, f));
    res.json(result);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/agents/:name/context/:file', async (req, res) => {
  try {
    const { name, file } = req.params;
    if (!CONTEXT_FILES.includes(file)) return res.status(400).json({ error: 'Invalid file' });
    const dir = path.join(AGENTS_DIR, name);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, file), req.body.content);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── MCP SERVERS ─────────────────────────────────────────────────────────────
app.get('/api/agents/:name/mcp', async (req, res) => {
  try {
    const data = await readJsonSafe(path.join(AGENTS_DIR, req.params.name, 'mcp.json'), { mcpServers: {} });
    res.json(data);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/agents/:name/mcp', async (req, res) => {
  try {
    const file = path.join(AGENTS_DIR, req.params.name, 'mcp.json');
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, JSON.stringify(req.body, null, 2));
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── SKILLS ───────────────────────────────────────────────────────────────────
app.get('/api/agents/:name/skills', async (req, res) => {
  try {
    const data = await readJsonSafe(path.join(AGENTS_DIR, req.params.name, 'skills.json'), { skills: [] });
    res.json(data);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/agents/:name/skills', async (req, res) => {
  try {
    const file = path.join(AGENTS_DIR, req.params.name, 'skills.json');
    const data = await readJsonSafe(file, { skills: [] });
    if (!data.skills.includes(req.body.skill)) data.skills.push(req.body.skill);
    await fs.writeFile(file, JSON.stringify(data, null, 2));
    res.json({ success: true, skills: data.skills });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/agents/:name/skills/:skill', async (req, res) => {
  try {
    const file = path.join(AGENTS_DIR, req.params.name, 'skills.json');
    const data = await readJsonSafe(file, { skills: [] });
    data.skills = data.skills.filter(s => s !== req.params.skill);
    await fs.writeFile(file, JSON.stringify(data, null, 2));
    res.json({ success: true, skills: data.skills });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.listen(PORT, () => {
  console.log(`\n🦞 OpenClaw Swarm Dashboard → http://localhost:${PORT}\n`);
});
