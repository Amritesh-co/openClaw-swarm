// ── STATE ────────────────────────────────────────────────────────────────────
let agents = {};
let currentAgent = null;
let currentContextFile = 'SOUL.md';
let availableModels = [];
let currentMcp = { mcpServers: {} };

const CONTEXT_HINTS = {
  'SOUL.md':     'Defines personality, core identity, and hard rules. The agent\'s "character" — loaded into every prompt.',
  'IDENTITY.md': 'Name, emoji, avatar, and communication tone. Cosmetic but affects how agents address each other.',
  'TOOLS.md':    'Role-specific tool notes and environment constraints. Injected as tool-use instructions.',
  'USER.md':     'Who you are — role, projects, preferences. Helps the agent tailor responses to you.',
};

const TOOLS_LIST = ['Read', 'Write', 'Edit', 'Bash', 'WebSearch', 'WebFetch'];

// ── INIT ─────────────────────────────────────────────────────────────────────
async function init() {
  await Promise.all([
    checkGateway(),
    loadModels(),
    loadAgents(),
  ]);
  setInterval(checkGateway, 15000);
}

// ── GATEWAY ──────────────────────────────────────────────────────────────────
async function checkGateway() {
  try {
    const r = await fetch('/api/gateway/status');
    const { status } = await r.json();
    const dot = document.getElementById('gatewayDot');
    const label = document.getElementById('gatewayLabel');
    dot.className = `dot ${status}`;
    label.textContent = status === 'online' ? 'Gateway Online' : 'Gateway Offline';
  } catch {
    document.getElementById('gatewayLabel').textContent = 'Gateway Offline';
  }
}

// ── MODELS ───────────────────────────────────────────────────────────────────
async function loadModels() {
  try {
    const r = await fetch('/api/models');
    availableModels = await r.json();
  } catch {
    availableModels = ['ollama/qwen3:8b', 'ollama/qwen2.5-coder:14b', 'ollama/mistral:7b'];
  }
}

function populateModelSelect(selectId, selected) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  sel.innerHTML = '';
  availableModels.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m;
    opt.textContent = m;
    if (m === selected) opt.selected = true;
    sel.appendChild(opt);
  });
  // Add the currently selected model even if not in list
  if (selected && !availableModels.includes(selected)) {
    const opt = document.createElement('option');
    opt.value = selected;
    opt.textContent = selected;
    opt.selected = true;
    sel.prepend(opt);
  }
}

// ── AGENTS ───────────────────────────────────────────────────────────────────
async function loadAgents() {
  try {
    const r = await fetch('/api/agents');
    agents = await r.json();
    renderSidebar();
    if (currentAgent && agents[currentAgent]) {
      selectAgent(currentAgent);
    }
  } catch (e) {
    console.error('Failed to load agents', e);
  }
}

function renderSidebar() {
  const list = document.getElementById('agentList');
  list.innerHTML = '';
  const names = Object.keys(agents);
  if (names.length === 0) {
    list.innerHTML = '<li style="padding:12px;color:var(--muted);font-size:12px;">No agents yet</li>';
    return;
  }
  names.forEach(name => {
    const agent = agents[name];
    const li = document.createElement('li');
    li.className = `agent-item${currentAgent === name ? ' active' : ''}`;
    li.dataset.name = name;
    li.onclick = () => selectAgent(name);
    const shortModel = agent.model ? agent.model.split('/').pop() : '';
    li.innerHTML = `
      <span class="agent-dot"></span>
      <div style="flex:1;overflow:hidden">
        <div class="agent-item-name">${name}</div>
        <div class="agent-item-model">${shortModel}</div>
      </div>`;
    list.appendChild(li);
  });
}

async function selectAgent(name) {
  currentAgent = name;
  const agent = agents[name];
  renderSidebar();

  document.getElementById('emptyState').style.display = 'none';
  document.getElementById('agentPanel').style.display = 'block';
  document.getElementById('panelAgentName').textContent = name;
  document.getElementById('panelAgentModel').textContent = agent.model || '';

  // Switch to overview tab
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelector('.tab[data-tab="overview"]').classList.add('active');
  document.querySelectorAll('.tab-content').forEach(t => t.style.display = 'none');
  document.getElementById('tab-overview').style.display = 'block';

  renderOverview(agent);
  populateModelSelect('setModel', agent.model);
  populateModelSelect('newModel', agent.model);
  renderSettingsTools(agent.tools || []);

  // Prefill settings form
  document.getElementById('setDescription').value = agent.description || '';
  document.getElementById('setTimeout').value = agent.timeout || 300;
}

function renderOverview(agent) {
  document.getElementById('ovDescription').textContent = agent.description || '—';
  document.getElementById('ovModel').textContent = agent.model || '—';
  document.getElementById('ovTimeout').textContent = `${agent.timeout || 300}s`;
  const tools = agent.tools || [];
  document.getElementById('ovTools').innerHTML = tools.length
    ? tools.map(t => `<span class="tool-chip">${t}</span>`).join('')
    : '<span style="color:var(--muted)">None</span>';
}

function renderSettingsTools(selected) {
  const container = document.getElementById('setTools');
  container.innerHTML = TOOLS_LIST.map(t => `
    <label class="chk">
      <input type="checkbox" value="${t}" ${selected.includes(t) ? 'checked' : ''}> ${t}
    </label>`).join('');
}

// ── TABS ─────────────────────────────────────────────────────────────────────
function switchTab(btn, tab) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  document.querySelectorAll('.tab-content').forEach(t => t.style.display = 'none');
  document.getElementById(`tab-${tab}`).style.display = 'block';

  if (tab === 'context') loadContextFile('SOUL.md');
  if (tab === 'mcp') loadMcp();
  if (tab === 'skills') loadSkills();
  if (tab === 'settings') {
    const agent = agents[currentAgent];
    populateModelSelect('setModel', agent.model);
    renderSettingsTools(agent.tools || []);
    document.getElementById('setDescription').value = agent.description || '';
    document.getElementById('setTimeout').value = agent.timeout || 300;
  }
}

// ── CONTEXT ──────────────────────────────────────────────────────────────────
async function loadContextFile(file) {
  currentContextFile = file;
  document.querySelectorAll('.ctx-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.file === file);
  });
  document.getElementById('contextHint').textContent = CONTEXT_HINTS[file] || '';
  document.getElementById('contextEditor').value = 'Loading...';
  document.getElementById('saveStatus').textContent = '';
  try {
    const r = await fetch(`/api/agents/${currentAgent}/context`);
    const ctx = await r.json();
    document.getElementById('contextEditor').value = ctx[file] || '';
  } catch {
    document.getElementById('contextEditor').value = '';
  }
}

function switchContextFile(btn, file) {
  loadContextFile(file);
}

async function saveContextFile() {
  const content = document.getElementById('contextEditor').value;
  const status = document.getElementById('saveStatus');
  status.textContent = 'Saving...';
  try {
    await fetch(`/api/agents/${currentAgent}/context/${currentContextFile}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    });
    status.textContent = '✓ Saved';
    setTimeout(() => status.textContent = '', 2500);
  } catch {
    status.textContent = 'Save failed';
    status.style.color = 'var(--red)';
  }
}

// ── MCP ───────────────────────────────────────────────────────────────────────
async function loadMcp() {
  try {
    const r = await fetch(`/api/agents/${currentAgent}/mcp`);
    currentMcp = await r.json();
    renderMcpList();
  } catch (e) {
    currentMcp = { mcpServers: {} };
    renderMcpList();
  }
}

function renderMcpList() {
  const list = document.getElementById('mcpList');
  const servers = currentMcp.mcpServers || {};
  const names = Object.keys(servers);
  if (names.length === 0) {
    list.innerHTML = '<div class="empty-list">No MCP servers configured for this agent.<br>Click "+ Add MCP Server" to add one.</div>';
    return;
  }
  list.innerHTML = names.map(name => {
    const s = servers[name];
    const args = Array.isArray(s.args) ? s.args.join(' ') : '';
    const envKeys = s.env ? Object.keys(s.env).map(k => `<span class="mcp-env-badge">${k}</span>`).join(' ') : '';
    return `
      <div class="mcp-item">
        <div class="mcp-item-info">
          <div class="mcp-name">${name}</div>
          <div class="mcp-command"><code>${s.command} ${args}</code></div>
          ${s.description ? `<div class="mcp-desc">${s.description}</div>` : ''}
          ${envKeys ? `<div style="margin-top:6px">${envKeys}</div>` : ''}
        </div>
        <button class="btn-icon" title="Remove" onclick="removeMcpServer('${name}')">✕</button>
      </div>`;
  }).join('');
}

function openMcpModal() {
  document.getElementById('mcpName').value = '';
  document.getElementById('mcpCommand').value = 'npx';
  document.getElementById('mcpArgs').value = '';
  document.getElementById('mcpEnv').value = '';
  document.getElementById('mcpDesc').value = '';
  document.getElementById('mcpModal').style.display = 'flex';
}

async function addMcpServer() {
  const name = document.getElementById('mcpName').value.trim();
  const command = document.getElementById('mcpCommand').value.trim();
  const argsRaw = document.getElementById('mcpArgs').value.trim();
  const envRaw = document.getElementById('mcpEnv').value.trim();
  const desc = document.getElementById('mcpDesc').value.trim();

  if (!name || !command) return;

  const args = argsRaw ? argsRaw.split('\n').map(s => s.trim()).filter(Boolean) : [];
  const env = {};
  if (envRaw) {
    envRaw.split('\n').forEach(line => {
      const idx = line.indexOf('=');
      if (idx > 0) env[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    });
  }

  if (!currentMcp.mcpServers) currentMcp.mcpServers = {};
  currentMcp.mcpServers[name] = { command, args, ...(Object.keys(env).length ? { env } : {}), ...(desc ? { description: desc } : {}) };

  await fetch(`/api/agents/${currentAgent}/mcp`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(currentMcp),
  });
  closeModal('mcpModal');
  renderMcpList();
}

async function removeMcpServer(name) {
  delete currentMcp.mcpServers[name];
  await fetch(`/api/agents/${currentAgent}/mcp`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(currentMcp),
  });
  renderMcpList();
}

// ── SKILLS ────────────────────────────────────────────────────────────────────
async function loadSkills() {
  try {
    const r = await fetch(`/api/agents/${currentAgent}/skills`);
    const data = await r.json();
    renderSkillsList(data.skills || []);
  } catch {
    renderSkillsList([]);
  }
}

function renderSkillsList(skills) {
  const list = document.getElementById('skillsList');
  if (skills.length === 0) {
    list.innerHTML = '<div class="empty-list">No skills assigned to this agent.<br>Click "+ Add Skill" to assign one.</div>';
    return;
  }
  list.innerHTML = skills.map(s => `
    <div class="skill-item">
      <div>
        <div class="skill-item-name">📦 ${s}</div>
      </div>
      <button class="btn-icon" title="Remove" onclick="removeSkill('${s}')">✕</button>
    </div>`).join('');
}

function openSkillModal() {
  document.getElementById('skillName').value = '';
  document.getElementById('skillModal').style.display = 'flex';
}

async function addSkill() {
  const skill = document.getElementById('skillName').value.trim();
  if (!skill) return;
  await fetch(`/api/agents/${currentAgent}/skills`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ skill }),
  });
  closeModal('skillModal');
  loadSkills();
}

async function removeSkill(skill) {
  await fetch(`/api/agents/${currentAgent}/skills/${encodeURIComponent(skill)}`, { method: 'DELETE' });
  loadSkills();
}

// ── SETTINGS ─────────────────────────────────────────────────────────────────
async function saveSettings() {
  const model = document.getElementById('setModel').value;
  const description = document.getElementById('setDescription').value;
  const timeout = parseInt(document.getElementById('setTimeout').value) || 300;
  const tools = [...document.querySelectorAll('#setTools input:checked')].map(i => i.value);
  const status = document.getElementById('settingsSaveStatus');
  status.textContent = 'Saving...';
  try {
    const r = await fetch(`/api/agents/${currentAgent}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, description, timeout, tools }),
    });
    const data = await r.json();
    agents[currentAgent] = { ...agents[currentAgent], ...data.agent };
    document.getElementById('panelAgentModel').textContent = model;
    document.getElementById('ovModel').textContent = model;
    renderOverview(agents[currentAgent]);
    renderSidebar();
    status.textContent = '✓ Saved';
    status.style.color = 'var(--green)';
    setTimeout(() => status.textContent = '', 2500);
  } catch {
    status.textContent = 'Save failed';
    status.style.color = 'var(--red)';
  }
}

// ── CREATE AGENT ──────────────────────────────────────────────────────────────
function openNewAgentModal() {
  document.getElementById('newName').value = '';
  document.getElementById('newDescription').value = '';
  document.getElementById('newTimeout').value = '300';
  document.getElementById('newSoul').value = '';
  document.getElementById('newAgentError').textContent = '';
  document.querySelectorAll('#newTools input').forEach(i => {
    i.checked = (i.value === 'Read' || i.value === 'Write');
  });
  populateModelSelect('newModel', 'ollama/qwen3:8b');
  document.getElementById('newAgentModal').style.display = 'flex';
}

async function createAgent() {
  const name = document.getElementById('newName').value.trim().toLowerCase();
  const description = document.getElementById('newDescription').value.trim();
  const model = document.getElementById('newModel').value;
  const timeout = parseInt(document.getElementById('newTimeout').value) || 300;
  const tools = [...document.querySelectorAll('#newTools input:checked')].map(i => i.value);
  const soul = document.getElementById('newSoul').value;
  const errEl = document.getElementById('newAgentError');
  errEl.textContent = '';

  if (!name) { errEl.textContent = 'Name is required'; return; }
  if (!/^[a-z0-9-_]+$/.test(name)) { errEl.textContent = 'Name must be lowercase alphanumeric (hyphens and underscores ok)'; return; }

  try {
    const r = await fetch('/api/agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description, model, timeout, tools, soul }),
    });
    const data = await r.json();
    if (!r.ok) { errEl.textContent = data.error || 'Failed to create agent'; return; }
    closeModal('newAgentModal');
    await loadAgents();
    selectAgent(name);
  } catch (e) {
    errEl.textContent = e.message;
  }
}

// ── DELETE AGENT ──────────────────────────────────────────────────────────────
async function deleteCurrentAgent() {
  if (!currentAgent) return;
  if (currentAgent === 'commander') { alert('Cannot delete the commander agent.'); return; }
  if (!confirm(`Delete agent "${currentAgent}"? This will remove its files and config.`)) return;
  try {
    await fetch(`/api/agents/${currentAgent}`, { method: 'DELETE' });
    currentAgent = null;
    document.getElementById('agentPanel').style.display = 'none';
    document.getElementById('emptyState').style.display = 'flex';
    await loadAgents();
  } catch (e) {
    alert('Failed to delete agent: ' + e.message);
  }
}

// ── MODAL ─────────────────────────────────────────────────────────────────────
function closeModal(id) {
  document.getElementById(id).style.display = 'none';
}

// Close modal on overlay click
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.style.display = 'none';
  }
});

// ── BOOT ──────────────────────────────────────────────────────────────────────
init();
