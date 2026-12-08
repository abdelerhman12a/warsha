export async function* sseLines(res) {
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).replace(/\r$/, '');
      buf = buf.slice(i + 1);
      yield line;
    }
  }
  if (buf.trim()) yield buf;
}

// Turn an OpenAI-compatible SSE stream into events:
// {type:'text', text} | {type:'tool_calls', calls} | {type:'usage', usage} | {type:'meta', ...} | {type:'error', ...}
export async function* openaiStream(res, { signal } = {}) {
  const calls = new Map();
  let sawAny = false;
  for await (const line of sseLines(res)) {
    if (signal && signal.aborted) break;
    if (!line.startsWith('data:')) continue;
    const payload = line.slice(5).trim();
    if (!payload) continue;
    if (payload === '[DONE]') break;
    let chunk;
    try { chunk = JSON.parse(payload); } catch { continue; }
    sawAny = true;
    if (chunk.warsha) yield { type: 'meta', ...chunk.warsha };
    if (chunk.usage) yield { type: 'usage', usage: chunk.usage };
    const choice = chunk.choices && chunk.choices[0];
    if (!choice) continue;
    const delta = choice.delta || choice.message || {};
    if (delta.content) yield { type: 'text', text: delta.content };
    for (const tc of delta.tool_calls || []) {
      const idx = tc.index == null ? 0 : tc.index;
      const cur = calls.get(idx) || { id: '', name: '', arguments: '' };
      if (tc.id) cur.id = tc.id;
      if (tc.function && tc.function.name) cur.name += tc.function.name;
      if (tc.function && tc.function.arguments) cur.arguments += tc.function.arguments;
      calls.set(idx, cur);
    }
  }
  if (calls.size) {
    yield { type: 'tool_calls', calls: [...calls.values()].filter((c) => c.name).map((c, i) => ({ id: c.id || 'call_' + i + '_' + Date.now(), name: c.name, arguments: c.arguments })) };
  }
  if (!sawAny) yield { type: 'error', message: 'the provider sent an empty stream' };
}
