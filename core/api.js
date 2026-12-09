// One interface, two runtimes: the local server, or a static page with no backend.
const LS = 'warsha.sessions.v1';      // chat sessions (no credentials)
const LSUI = 'warsha.ui.v1';          // language and default mode only
const LSCFG = 'warsha.config.v1';     // legacy key: older builds wrote provider keys here

// Provider config, API key included, lives in memory for the life of the page only.
// Nothing in this module writes it to localStorage, sessionStorage or IndexedDB.
const mem = { providers: {} };

// Remove any provider config an older build left in this origin's storage. Runs when
// this module loads, so a key stored by the previous build is wiped on first open.
export function purgeLegacyConfig() {
  try { localStorage.removeItem(LSCFG); } catch {}
  try { sessionStorage.removeItem(LSCFG); } catch {}
}
purgeLegacyConfig();

// Drop the in-memory key and any leftover stored entry.
export function forgetProviderKeys() {
  mem.providers = {};
  purgeLegacyConfig();
  return { providers: {} };
}

const readJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const writeJSON = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const uid = (p) => p + '_' + Math.random().toString(36).slice(2, 10);

async function jfetch(url, opts = {}) {
  const res = await fetch(url, { headers: { 'content-type': 'application/json' }, ...opts });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  if (!res.ok) { const e = new Error((data && (data.error || data.message)) || ('HTTP ' + res.status)); e.status = res.status; e.data = data; throw e; }
  return data;
}

export const localApi = {
  mode: 'local',
  async health() { return jfetch('api/health'); },
  async state() { return jfetch('api/state'); },
  async saveProviders(providers) { return jfetch('api/providers', { method: 'POST', body: JSON.stringify({ providers }) }); },
  async syncModels(provider) { return jfetch('api/models/sync', { method: 'POST', body: JSON.stringify({ provider }) }); },
  async testProvider(provider) { return jfetch('api/providers/test', { method: 'POST', body: JSON.stringify({ provider }) }); },
  async createProject(name) { return (await jfetch('api/projects', { method: 'POST', body: JSON.stringify({ name }) })).project; },
  async createSession(opts) { return jfetch('api/sessions', { method: 'POST', body: JSON.stringify(opts) }); },
  async getSession(id) { return jfetch('api/sessions/' + id); },
  async patchSession(id, patch) { return jfetch('api/sessions/' + id, { method: 'PATCH', body: JSON.stringify(patch) }); },
  async addMessage(sessionId, msg) { return jfetch('api/sessions/' + sessionId + '/messages', { method: 'POST', body: JSON.stringify(msg) }); },
  async setTodos(sessionId, items) { return jfetch('api/sessions/' + sessionId + '/todos', { method: 'POST', body: JSON.stringify({ items }) }); },
  async execTool(payload) { return jfetch('api/tools/exec', { method: 'POST', body: JSON.stringify(payload) }); },
  async decideApproval(id, status) { return jfetch('api/approvals/' + id, { method: 'POST', body: JSON.stringify({ status }) }); },
  async projectFiles(id) { return jfetch('api/projects/' + id + '/files'); },
  async checkpoints(id) { return jfetch('api/projects/' + id + '/checkpoints'); },
  async chatStream(body) { return fetch('api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); },
  async deleteSession(id) { return jfetch('api/sessions/' + id, { method: 'DELETE' }); }
};

export const webApi = {
  mode: 'web',
  async health() { return { ok: true, mode: 'web', engine_ready: Object.values(mem.providers || {}).some((p) => p.api_key || p.id === 'ollama') }; },
  async state() {
    const cfg = { providers: mem.providers };
    const sessions = readJSON(LS, []);
    return {
      mode: 'web', engine_ready: Object.values(cfg.providers || {}).some((p) => p.api_key || p.id === 'ollama'),
      providers: cfg.providers || {}, catalog: [], projects: [], sessions: sessions.map((s) => ({ id: s.id, title: s.title, mode: s.mode, updated_at: s.updated_at })),
      usage: { prompt: 0, completion: 0, calls: 0 }, tools: [], tools_available: false
    };
  },
  async saveProviders(providers) {
    mem.providers = { ...(mem.providers || {}), ...providers };
    return { providers: mem.providers };
  },
  async syncModels() { throw new Error('sync needs the local app; in the browser paste the model name instead'); },
  async testProvider(id) {
    const p = (mem.providers || {})[id];
    if (!p || !p.base_url) throw new Error('no base URL saved for ' + id);
    const headers = {};
    if (p.api_key) headers.authorization = 'Bearer ' + p.api_key;
    const r = await fetch(String(p.base_url).replace(/\/+$/, '') + '/models', { headers });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    const models = (j.data || j.models || []).map((m) => m.id || m.name).filter(Boolean);
    return { ok: true, count: models.length, models };
  },
  async createProject() { throw new Error('projects need the local app'); },
  async createSession(opts) {
    const sessions = readJSON(LS, []);
    const s = { id: uid('sess'), title: opts.title || 'New session', mode: opts.mode || 'chat', messages: [], todos: [], created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    sessions.unshift(s);
    writeJSON(LS, sessions.slice(0, 30));
    return { session: s };
  },
  async getSession(id) { const s = readJSON(LS, []).find((x) => x.id === id); if (!s) throw new Error('no such session'); return { session: s, messages: s.messages, todos: s.todos }; },
  async patchSession(id, patch) { const sessions = readJSON(LS, []); const s = sessions.find((x) => x.id === id); Object.assign(s, patch, { updated_at: new Date().toISOString() }); writeJSON(LS, sessions); return { session: s }; },
  async addMessage(sessionId, msg) { const sessions = readJSON(LS, []); const s = sessions.find((x) => x.id === sessionId); s.messages.push(msg); s.updated_at = new Date().toISOString(); writeJSON(LS, sessions); return { ok: true }; },
  async setTodos(sessionId, items) { const sessions = readJSON(LS, []); const s = sessions.find((x) => x.id === sessionId); s.todos = items; writeJSON(LS, sessions); return { todos: items }; },
  async execTool() { return { ok: false, blocked: true, output: 'This page is the web build: it has no file or terminal access. Run the local app for tools.' }; },
  async decideApproval() { return { ok: true }; },
  async projectFiles() { return { listing: '' }; },
  async checkpoints() { return { checkpoints: [] }; },
  async chatStream(body) {
    const p = (mem.providers || {})[body.provider];
    if (!p || !p.base_url) throw new Error('no provider configured in this browser');
    const headers = { 'content-type': 'application/json' };
    if (p.api_key) headers.authorization = 'Bearer ' + p.api_key;
    if (/openrouter\.ai/.test(p.base_url)) { headers['x-title'] = 'Warsha'; headers['http-referer'] = location.origin; }
    return fetch(String(p.base_url).replace(/\/+$/, '') + '/chat/completions', {
      method: 'POST', headers,
      body: JSON.stringify({ model: body.model || p.model, messages: body.messages, tools: body.tools && body.tools.length ? body.tools : undefined, tool_choice: body.tools && body.tools.length ? 'auto' : undefined, stream: true, temperature: 0.2 })
    });
  },
  async deleteSession(id) { writeJSON(LS, readJSON(LS, []).filter((s) => s.id !== id)); return { deleted: true }; }
};

export async function detectApi() {
  const meta = document.querySelector('meta[name="warsha-runtime"]');
  if (meta && meta.content === 'web') return webApi;
  try {
    const r = await fetch('api/health', { headers: { accept: 'application/json' } });
    if (r.ok) { const h = await r.json(); if (h && h.ok && h.mode === 'local') return localApi; }
  } catch {}
  return webApi;
}
export { readJSON, writeJSON, LSCFG, LSUI };
