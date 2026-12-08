// Tool schemas the model sees. The server re-checks every call; this list is
// only what we advertise.
export const TOOL_DEFS = [
  { type: 'function', function: { name: 'list_dir', description: 'List files and folders inside the project. Read-only.', parameters: { type: 'object', properties: { path: { type: 'string' }, depth: { type: 'integer' } }, required: [] } } },
  { type: 'function', function: { name: 'read_file', description: 'Read a text file with line numbers. Read-only.', parameters: { type: 'object', properties: { path: { type: 'string' }, offset: { type: 'integer' }, limit: { type: 'integer' } }, required: ['path'] } } },
  { type: 'function', function: { name: 'write_file', description: 'Create or overwrite a file. Needs approval.', parameters: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } } },
  { type: 'function', function: { name: 'edit_file', description: 'Replace one exact unique snippet. Needs approval.', parameters: { type: 'object', properties: { path: { type: 'string' }, find: { type: 'string' }, replace: { type: 'string' } }, required: ['path', 'find', 'replace'] } } },
  { type: 'function', function: { name: 'search_repo', description: 'Search file contents (regex). Read-only.', parameters: { type: 'object', properties: { query: { type: 'string' }, path: { type: 'string' } }, required: ['query'] } } },
  { type: 'function', function: { name: 'run_command', description: 'Run a shell command inside the project folder. Risky commands need approval.', parameters: { type: 'object', properties: { command: { type: 'string' }, timeout_ms: { type: 'integer' } }, required: ['command'] } } },
  { type: 'function', function: { name: 'todo_write', description: 'Replace the visible task list for this session.', parameters: { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' }, status: { type: 'string', enum: ['pending', 'in_progress', 'done'] } }, required: ['text'] } } }, required: ['items'] } } },
  { type: 'function', function: { name: 'checkpoint', description: 'Commit the project as a restore point with a label.', parameters: { type: 'object', properties: { label: { type: 'string' } }, required: ['label'] } } }
];

export function toolsForMode(mode) {
  if (mode === 'ask') return [];
  if (mode === 'plan') return TOOL_DEFS.filter((t) => ['list_dir', 'read_file', 'search_repo'].includes(t.function.name));
  return TOOL_DEFS;
}

export function summarizeCall(name, args) {
  const a = args || {};
  switch (name) {
    case 'run_command': return '$ ' + (a.command || '');
    case 'write_file': return (a.path || '') + '  (' + String(a.content || '').length + ' chars)';
    case 'edit_file': return (a.path || '') + '  -' + String(a.find || '').length + ' +' + String(a.replace || '').length;
    case 'read_file': return a.path || '';
    case 'list_dir': return a.path || '.';
    case 'search_repo': return '/' + (a.query || '') + '/';
    case 'todo_write': return (a.items || []).length + ' items';
    case 'checkpoint': return a.label || '';
    default: return JSON.stringify(a).slice(0, 120);
  }
}

export function riskLabel(name, args) {
  if (name === 'run_command') {
    const c = String((args && args.command) || '');
    if (/rm\s+-rf\s+(\/|~|\*)|mkfs|dd if=|sudo|git push|npm publish|shutdown|curl[^|]*\|\s*(ba)?sh/.test(c)) return 'danger';
    if (/rm |mv |npm i|npm install|pip install|git (commit|reset|checkout|clean)|chmod/.test(c)) return 'risky';
    return 'safe';
  }
  if (['write_file', 'edit_file'].includes(name)) return 'write';
  return 'safe';
}
