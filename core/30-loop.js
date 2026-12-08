import { openaiStream } from './sse.js';
import { toolsForMode, summarizeCall } from './tools.js';

export function systemPrompt({ mode, projectName, rules, notes, lang }) {
  const lines = [];
  lines.push('You are Warsha (ورشة), a coding agent working inside the user\'s own project folder.');
  lines.push('You are not a chatbot: you read the real files, make small exact edits, run commands when asked, and report what actually happened.');
  lines.push('');
  lines.push('Rules:');
  lines.push('1. Reply in the language the user writes in. Arabic in, Arabic out.');
  lines.push('2. Read before you write. Never invent file contents.');
  lines.push('3. Prefer edit_file for small changes; use write_file only for new files or full rewrites.');
  lines.push('4. File writes and risky commands need the user\'s approval. If an action is discarded, do not repeat it; ask what to change.');
  lines.push('5. Say what you are about to do in one short line before calling a tool.');
  lines.push('6. If work has more than two steps, keep todo_write current.');
  lines.push('7. Never claim a check passed unless a tool result shows it.');
  if (mode === 'plan') lines.push('8. Plan mode: you may only read. Propose the changes instead of making them.');
  if (mode === 'ask') lines.push('8. Ask mode: no tools. Answer from the conversation only.');
  lines.push('');
  lines.push('Session mode: ' + mode);
  if (projectName) lines.push('Project: ' + projectName);
  if (rules) lines.push('\nProject rules (from the user):\n' + rules);
  if (notes && notes.length) lines.push('\nNotes the user saved for this project:\n' + notes.map((n) => '- ' + n.text).join('\n'));
  return lines.join('\n');
}

async function execWithApproval({ api, session, call, args, policy, callbacks }) {
  let r = await api.execTool({ session_id: session.id, name: call.name, args, policy });
  if (r && r.needs_approval) {
    if (r.preview) r.approval.preview = r.preview;
    const decision = await callbacks.approve(r.approval, call, args);
    if (decision === 'approved') {
      await api.decideApproval(r.approval.id, 'approved');
      r = await api.execTool({ session_id: session.id, name: call.name, args, policy, approval_id: r.approval.id });
    } else {
      await api.decideApproval(r.approval.id, 'discarded');
      r = { ok: false, blocked: true, output: 'the user discarded this action. Do not repeat it. Ask what they want instead.' };
    }
  }
  return r || { ok: false, output: 'no result from the tool bridge' };
}

export async function runTurn({ api, session, history, mode, model, provider, policy, callbacks, signal, maxSteps = 12 }) {
  const tools = toolsForMode(mode);
  const msgs = [{ role: 'system', content: systemPrompt({ mode, projectName: session.project_name, rules: session.rules, notes: session.notes }) }, ...history];
  for (let step = 0; step < maxSteps; step++) {
    if (signal && signal.aborted) return msgs;
    let res;
    try {
      res = await api.chatStream({ provider, model, messages: msgs, tools, mode });
    } catch (e) {
      callbacks.onError(e.message || String(e));
      return msgs;
    }
    if (!res.ok) {
      let detail = '';
      try { detail = (await res.text()).slice(0, 300); } catch {}
      callbacks.onError('HTTP ' + res.status + ' ' + detail);
      return msgs;
    }
    let text = '';
    let calls = [];
    let fatal = null;
    let lastErr = null;
    let aborted = false;
    try {
    for await (const ev of openaiStream(res, { signal })) {
      if (ev.type === 'text') { text += ev.text; callbacks.onText(ev.text); }
      else if (ev.type === 'tool_calls') calls = ev.calls;
      else if (ev.type === 'usage') callbacks.onUsage && callbacks.onUsage(ev.usage);
      else if (ev.type === 'meta') { if (ev.error) lastErr = { status: ev.status, message: ev.error }; if (ev.fatal) fatal = ev; }
      else if (ev.type === 'error') callbacks.onError(ev.message);
    }
    } catch (e) {
      if (!(e && (e.name === 'AbortError' || /abort/i.test(e.message || '')))) throw e;
      aborted = true;
    }
    if (aborted) {
      const assistant = { role: 'assistant', content: text || null };
      if (text) { msgs.push(assistant); callbacks.onAssistant(assistant); }
      callbacks.onDone && callbacks.onDone();
      return msgs;
    }
    if (fatal && !text && !calls.length) {
      callbacks.onError(lastErr ? 'HTTP ' + lastErr.status + ' ' + lastErr.message : 'HTTP 0 every provider failed');
      return msgs;
    }
    const assistant = { role: 'assistant', content: text || null };
    if (calls.length) assistant.tool_calls = calls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: c.arguments } }));
    msgs.push(assistant);
    callbacks.onAssistant(assistant);
    if (!calls.length) { callbacks.onDone(); return msgs; }
    for (const call of calls) {
      let args = {};
      try { args = JSON.parse(call.arguments || '{}'); } catch { args = { __raw: call.arguments }; }
      callbacks.onToolStart(call, args, summarizeCall(call.name, args));
      const out = await execWithApproval({ api, session, call, args, policy, callbacks });
      const toolMsg = { role: 'tool', tool_call_id: call.id, name: call.name, content: String(out.output == null ? '' : out.output) };
      msgs.push(toolMsg);
      callbacks.onToolResult(call, out);
      if (call.name === 'todo_write' && callbacks.onTodos) callbacks.onTodos(args.items || []);
    }
  }
  callbacks.onError('stopped after ' + maxSteps + ' steps');
  return msgs;
}
