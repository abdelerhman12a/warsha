import { detectApi, readJSON, writeJSON, LSUI, forgetProviderKeys } from './core/api.js';
import { runTurn } from './core/loop.js';
import { summarizeCall, riskLabel } from './core/tools.js';
import { FEATURES, UPSTREAM } from './features.js';
import { lineDiff, diffStats } from './core/diff.js';
import { mdToHtml } from './core/md.js';
import { describeError, parseStatusFromMessage } from './core/errors.js';
import { CATALOG as FALLBACK_CATALOG } from './core/catalog.js';

const S = {
  api: null, mode: 'local', lang: 'ar', tab: 'chat',
  session: null, messages: [], todos: [], approvals: [],
  providers: {}, catalog: [], engineReady: false, demo: false,
  busy: false, model: '', provider: '', mode_: 'code', usage: { prompt: 0, completion: 0, calls: 0 },
  pending: new Map(), files: '', checkpoints: [], error: null, sessions: [],
  setup: { provider: 'groq', key: '', base: '', models: [], model: '', busy: false, msg: '', ok: false }, lastText: ''
};

const I18N = {
  ar: {
    'app.name': 'ورشة', 'tab.chat': 'المحادثة', 'tab.files': 'الملفات', 'tab.features': 'المميزات', 'tab.settings': 'الإعدادات',
    'empty.title': 'ورشة — مساحة شغل واحدة للموديلات المجانية',
    'empty.sub': 'بتكلّم موديل، بيقرأ ملفات مشروعك، بيقترح تعديل، وانت اللي بتوافق قبل أي كتابة.',
    'needKey.title': 'محتاج مفتاح مجاني الأول',
    'needKey.body': 'الصفحة دي مش بترد من نفسها. حط مفتاح من Groq أو Google AI Studio أو OpenRouter (:free) أو شغّل Ollama على جهازك، وبعدها الشات بيشتغل بجد.',
    'needKey.btn': 'افتح الإعدادات وحط المفتاح',
    'placeholder': 'اكتب طلبك…',
    'send': 'إرسال', 'stop': 'إيقاف',
    'mode.ask': 'اسأل', 'mode.plan': 'خطّط', 'mode.code': 'نفّذ',
    'mode.ask.hint': 'بدون أدوات', 'mode.plan.hint': 'قراءة فقط', 'mode.code.hint': 'تنفيذ بموافقة',
    'approve.title': 'محتاج موافقتك', 'approve.run': 'موافق، نفّذ', 'approve.skip': 'تجاهل',
    'risk.write': 'تعديل ملفات', 'risk.risky': 'أمر محفوف', 'risk.danger': 'أمر خطير', 'risk.safe': 'قراءة',
    'tool.running': 'بيشتغل…', 'tool.ok': 'تم', 'tool.fail': 'فشل', 'tool.blocked': 'اتمنع',
    'todos': 'خطة الشغل',
    'settings.title': 'المزوّدات', 'settings.sub': 'كل الحاجات هنا مجانية: مفيش خطة مدفوعة ومفيش كارت. المفتاح بيفضل في التاب ده بس ومش بيتحفظ؛ بعد أي ريفريش هتلزقه تاني.',
    'settings.key': 'المفتاح (API key)', 'settings.model': 'اسم الموديل', 'settings.base': 'الرابط',
    'settings.save': 'حفظ', 'settings.sync': 'مزامنة الموديلات', 'settings.saved': 'اتحفظ', 'settings.test': 'اختبار الاتصال', 'settings.active': 'المستخدم دلوقتي', 'settings.testok': 'الاتصال شغال', 'settings.testfail': 'الاتصال فشل', 'settings.models': 'موديل',
    'settings.getkey': 'هات مفتاح من هنا', 'settings.enabled': 'مفعّل',
    'settings.mode': 'الوضع الافتراضي', 'settings.lang': 'اللغة',
    'settings.demo': 'محرك تجريبي شغال: الردود مكتوبة مسبقًا مش موديل حقيقي.',
    'features.title': 'إيه اللي بيشتغل وإيه اللي لأ',
    'features.sub': 'كل صف هنا اتأكد منه بالتشغيل أو بقراءة كود الأداة الأصلية. اللي مش موصول مكتوب عليه كده.', 'features.upstream': 'الأدوات الأصلية اللي اتقرت', 'features.upstream.sub': 'اتقرت من الريبو نفسه (README + LICENSE) مش من صفحة تسويق.',
    'status.works': 'بيشتغل', 'status.partial': 'جزئي', 'status.not_wired': 'موثّق وغير موصول', 'status.local_only': 'بيشتغل في الوضع المحلي', 'status.needs_key': 'بيشتغل بمفتاحك',
    'files.title': 'ملفات المشروع', 'files.empty': 'لسه مفيش ملفات. اطلب من الشات يعمل ملف.',
    'files.localonly': 'قراءة الملفات محتاجة التطبيق المحلي. الصفحة دي نسخة ويب بدون وصول للديسك.', 'files.noproject': 'لسه مفيش مشروع. أول رسالة في الشات بتنشئ مشروع في ~/.warsha/workspaces.',
    'chat.you': 'انت', 'chat.model': 'الموديل',
    'new': 'جلسة جديدة', 'sessions': 'الجلسات', 'delete': 'حذف',
    'error': 'خطأ', 'copied': 'اتنسخ',
    'engine.ready': 'جاهز', 'engine.demo': 'تجريبي', 'engine.nokey': 'محتاج مفتاح', 'retry': 'جرّب تاني',
    'setup.title': 'خلّينا نوصّل موديل مجاني', 'setup.sub': 'أربع خطوات، دقيقة واحدة. المفتاح بيفضل في التاب ده بس ومش بيتحفظ.',
    'setup.s1': 'اختار مزوّد مجاني', 'setup.s2': 'هات مفتاح من المزوّد', 'setup.s3': 'الصق المفتاح واختبره', 'setup.s4': 'اختار موديل وابدأ',
    'setup.openkeys': 'افتح صفحة المفاتيح', 'setup.paste': 'الصق المفتاح هنا', 'setup.test': 'اختبر المفتاح', 'setup.start': 'ابدأ الشات',
    'setup.base': 'الرابط (لو عندك سيرفر خاص)', 'setup.needkey': 'لازم تحط المفتاح الأول.', 'setup.testing': 'بجرّب…', 'setup.step4wait': 'اختبر المفتاح الأول.',
    'setup.keywhere': 'المفتاح بيفضل في التاب ده بس، وبيتبعت للمزوّد اللي اخترته بس، ومش بيتحفظ.',
    'setup.forget': 'امسح المفتاح', 'setup.forgotten': 'المفتاح اتشال من الذاكرة، وأي نسخة قديمة كانت متخزنة اتمسحت.',
    'noengine.title': 'مفيش مزوّد مفعّل',
    'noengine.body': 'اختار مزوّد وحط مفتاحك في الإعدادات. من غير مفتاح مفيش رد خالص.',
    'web.note': 'دي نسخة الويب: الشات بيشتغل بمفتاحك في التاب ده بس ومش بيتحفظ، لكن الأدوات (قراءة/كتابة/ترمنال) محتاجة التطبيق المحلي.',
    'tools.note': 'الأدوات شغالة في الوضع المحلي فقط.'
  },
  en: {
    'app.name': 'Warsha', 'tab.chat': 'Chat', 'tab.files': 'Files', 'tab.features': 'Features', 'tab.settings': 'Settings',
    'empty.title': 'Warsha — one workbench for free models',
    'empty.sub': 'You talk to a model, it reads your project files, it proposes edits, and you approve before anything is written.',
    'needKey.title': 'A free key comes first',
    'needKey.body': 'This page does not answer on its own. Add a key from Groq, Google AI Studio or OpenRouter (:free), or run Ollama locally, and the chat becomes real.',
    'needKey.btn': 'Open settings and add the key',
    'placeholder': 'Ask for something…',
    'send': 'Send', 'stop': 'Stop',
    'mode.ask': 'Ask', 'mode.plan': 'Plan', 'mode.code': 'Code',
    'mode.ask.hint': 'no tools', 'mode.plan.hint': 'read only', 'mode.code.hint': 'with approval',
    'approve.title': 'Needs your approval', 'approve.run': 'Approve and run', 'approve.skip': 'Discard',
    'risk.write': 'file write', 'risk.risky': 'risky command', 'risk.danger': 'dangerous command', 'risk.safe': 'read',
    'tool.running': 'running…', 'tool.ok': 'done', 'tool.fail': 'failed', 'tool.blocked': 'blocked',
    'todos': 'Plan',
    'settings.title': 'Providers', 'settings.sub': 'Everything here is free: no paid plan, no card. The key stays in this tab and is not saved; after a reload you paste it again.',
    'settings.key': 'API key', 'settings.model': 'Model id', 'settings.base': 'Base URL',
    'settings.save': 'Save', 'settings.sync': 'Sync models', 'settings.saved': 'Saved', 'settings.test': 'Test connection', 'settings.active': 'in use', 'settings.testok': 'Connection works', 'settings.testfail': 'Connection failed', 'settings.models': 'models',
    'settings.getkey': 'Get a key here', 'settings.enabled': 'Enabled',
    'settings.mode': 'Default mode', 'settings.lang': 'Language',
    'settings.demo': 'Demo engine is on: replies are scripted, not a real model.',
    'features.title': 'What works and what does not',
    'features.sub': 'Each row was checked by running it or by reading the upstream tool. Anything unwired says so.', 'features.upstream': 'The upstream tools, as read', 'features.upstream.sub': 'Read from each repo itself (README + LICENSE), not from a marketing page.',
    'status.works': 'works', 'status.partial': 'partial', 'status.not_wired': 'documented, not wired', 'status.local_only': 'works in local mode', 'status.needs_key': 'works with your key',
    'files.title': 'Project files', 'files.empty': 'No files yet. Ask the chat to create one.',
    'files.localonly': 'Reading files needs the local app. This page is the web build with no disk access.', 'files.noproject': 'No project yet. Your first chat message creates one under ~/.warsha/workspaces.',
    'chat.you': 'You', 'chat.model': 'Model',
    'new': 'New session', 'sessions': 'Sessions', 'delete': 'Delete',
    'error': 'Error', 'copied': 'Copied',
    'engine.ready': 'ready', 'engine.demo': 'demo', 'engine.nokey': 'needs key', 'retry': 'Try again',
    'setup.title': 'Let us connect a free model', 'setup.sub': 'Four steps, one minute. The key stays in this tab only and is not saved.',
    'setup.s1': 'Pick a free provider', 'setup.s2': 'Get a key from the provider', 'setup.s3': 'Paste the key and test it', 'setup.s4': 'Pick a model and start',
    'setup.openkeys': 'Open the keys page', 'setup.paste': 'Paste the key here', 'setup.test': 'Test the key', 'setup.start': 'Start chatting',
    'setup.base': 'Base URL (only if you have your own server)', 'setup.needkey': 'Paste the key first.', 'setup.testing': 'Testing…', 'setup.step4wait': 'Test the key first.',
    'setup.keywhere': 'The key stays in this tab, goes only to the provider you picked, and is not saved.',
    'setup.forget': 'Clear the key', 'setup.forgotten': 'Key cleared from memory, and any older stored copy was deleted.',
    'noengine.title': 'No provider enabled',
    'noengine.body': 'Pick a provider and paste your key in settings. With no key there is no reply at all.',
    'web.note': 'This is the web build: chat works with your key held in this tab (not saved), but tools (files, terminal) need the local app.',
    'tools.note': 'Tools run in local mode only.'
  }
};
const WHY_AR = {
  'changes files in the project': 'بيغيّر ملفات في المشروع',
  'deletes files': 'بيمسح ملفات',
  'moves or copies files': 'بينقل أو ينسخ ملفات',
  'installs dependencies (network)': 'بينزّل حزم من النت',
  'rewrites repository state': 'بيغيّر حالة الريبو',
  'changes permissions': 'بيغيّر صلاحيات',
  'modifies files in place': 'بيعدّل ملفات في مكانها',
  'compound shell expression': 'أمر مركّب',
  'destroys disk data': 'بيدمّر بيانات',
  'escalates privileges': 'بياخد صلاحيات أعلى',
  'publishes commits to a remote': 'بيرفع الكود على ريموت',
  'publishes a package': 'بينشر باكدج',
  'pipes remote code into a shell': 'بينفّذ كود من النت في الشل',
  'controls the machine': 'بيتحكم في الجهاز',
  'discards uncommitted work': 'بيرمي شغل مش متسجل',
  'changes system state': 'بيغيّر حالة النظام',
  'read-only or plain command': 'أمر قراءة',
  'session is in read-only (plan) mode': 'الجلسة في وضع القراءة فقط',
  'auto policy': 'الوضع التلقائي',
  'read-only tool': 'أداة قراءة'
};
const localizeWhy = (w) => (S.lang === 'ar' && WHY_AR[w] ? WHY_AR[w] : w);
const t = (k) => (I18N[S.lang] && I18N[S.lang][k]) || (I18N.en[k] || k);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const $ = (sel) => document.querySelector(sel);
const view = () => $('#view');

function toast(msg, ms = 2200) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.hidden = true; }, ms);
}

function applyLang() {
  document.documentElement.lang = S.lang;
  document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
  $('#lang-btn').textContent = S.lang === 'ar' ? 'EN' : 'ع';
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
}

function chipForEngine() {
  const c = $('#engine-chip');
  const { provider } = pickProvider();
  if (!S.engineReady || !provider) { c.className = 'chip chip-muted'; c.textContent = t('engine.nokey'); return; }
  if (provider === 'demo') { c.className = 'chip chip-warn'; c.textContent = t('engine.demo'); return; }
  const p = S.providers[provider] || {};
  c.className = 'chip chip-ok';
  c.textContent = (p.model || p.name || provider) + (p.api_key === 'saved' || p.api_key ? '' : ' · local');
}

function setTab(tab) {
  S.tab = tab;
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === tab));
  render();
}

function scrollBottom() {
  const v = view();
  requestAnimationFrame(() => { v.scrollTop = v.scrollHeight; });
}


function setupCatalog() {
  const cat = S.catalog.length ? S.catalog : FALLBACK_CATALOG;
  return ['groq', 'google', 'openrouter', 'custom'].map((id) => cat.find((c) => c.id === id)).filter(Boolean);
}

function renderSetup() {
  const cat = setupCatalog();
  const cur = cat.find((c) => c.id === S.setup.provider) || cat[0];
  const name = (c) => (S.lang === 'ar' ? (c.name_ar || c.name) : c.name);
  const steps = [];
  steps.push('<div class="card step"><div class="stepnum">1</div><div class="stepbody"><b>' + t('setup.s1') + '</b>' +
    '<div class="provrow">' + cat.map((c) => '<button class="provbtn ' + (c.id === cur.id ? 'is-active' : '') + '" data-prov="' + esc(c.id) + '">' + esc(name(c)) + '</button>').join('') + '</div>' +
    (cur.id === 'custom' ? '<label class="field" style="margin-top:8px">' + t('setup.base') + '<input id="setup-base" value="' + esc(S.setup.base || '') + '" placeholder="https://…/v1" inputmode="url"></label>' : '') +
    '</div></div>');
  steps.push('<div class="card step"><div class="stepnum">2</div><div class="stepbody"><b>' + t('setup.s2') + '</b>' +
    (cur.key_url ? '<a class="btn btn-block" style="display:block;text-align:center;text-decoration:none" href="' + esc(cur.key_url) + '" target="_blank" rel="noreferrer">' + t('setup.openkeys') + ' ↗</a>' : '<p class="hint">' + esc(S.lang === 'ar' ? (cur.free_note_ar || '') : (cur.free_note || '')) + '</p>') +
    '</div></div>');
  steps.push('<div class="card step"><div class="stepnum">3</div><div class="stepbody"><b>' + t('setup.s3') + '</b>' +
    '<p class="hint" id="setup-keywhere" style="margin:6px 0 4px">' + t('setup.keywhere') + '</p>' +
    '<label class="field">' + t('setup.paste') + '<input id="setup-key" type="password" autocomplete="off" spellcheck="false" value="' + esc(S.setup.key) + '" placeholder="sk-…"></label>' +
    '<button class="btn btn-primary btn-block" id="setup-test" ' + (S.setup.busy ? 'disabled' : '') + '>' + (S.setup.busy ? t('setup.testing') : t('setup.test')) + '</button>' +
    '<button class="btn btn-ghost btn-block" id="setup-forget" style="margin-top:6px">' + t('setup.forget') + '</button>' +
    (S.setup.msg ? '<div class="banner ' + (S.setup.ok ? 'info' : 'danger') + '" style="margin-top:8px">' + esc(S.setup.msg) + '</div>' : '') +
    '</div></div>');
  steps.push('<div class="card step"><div class="stepnum">4</div><div class="stepbody"><b>' + t('setup.s4') + '</b>' +
    (S.setup.ok && S.setup.models.length
      ? '<label class="field"><select id="setup-model">' + S.setup.models.slice(0, 40).map((m) => '<option value="' + esc(m) + '"' + (m === S.setup.model ? ' selected' : '') + '>' + esc(m) + '</option>').join('') + '</select></label>' +
        '<button class="btn btn-primary btn-block" id="setup-start">' + t('setup.start') + '</button>'
      : '<p class="hint">' + t('setup.step4wait') + '</p>') +
    '</div></div>');

  view().innerHTML = '<div class="section"><h2 style="margin:4px 0 0">' + t('setup.title') + '</h2><p class="hint">' + t('setup.sub') + '</p>' + steps.join('') + '</div>';

  document.querySelectorAll('[data-prov]').forEach((b) => b.addEventListener('click', () => {
    S.setup.provider = b.dataset.prov; S.setup.ok = false; S.setup.msg = ''; S.setup.models = [];
    renderSetup();
  }));
  const keyEl = $('#setup-key');
  if (keyEl) keyEl.addEventListener('input', () => { S.setup.key = keyEl.value.trim(); });
  const baseEl = $('#setup-base');
  if (baseEl) baseEl.addEventListener('input', () => { S.setup.base = baseEl.value.trim(); });
  const testBtn = $('#setup-test');
  if (testBtn) testBtn.addEventListener('click', setupTest);
  const modelEl = $('#setup-model');
  if (modelEl) modelEl.addEventListener('change', () => { S.setup.model = modelEl.value; });
  const startBtn = $('#setup-start');
  if (startBtn) startBtn.addEventListener('click', setupStart);
  const forgetBtn = $('#setup-forget');
  if (forgetBtn) forgetBtn.addEventListener('click', () => forgetKey());
}

async function setupTest() {
  const cat = setupCatalog();
  const cur = cat.find((c) => c.id === S.setup.provider) || cat[0];
  if (cur.needs_key && !S.setup.key) { toast(t('setup.needkey')); return; }
  S.setup.busy = true; renderSetup();
  try {
    const patch = { enabled: true, preferred: true, base_url: (S.setup.base || cur.base_url || '') };
    if (S.setup.key) patch.api_key = S.setup.key;
    await S.api.saveProviders({ [cur.id]: patch });
    const r = await S.api.testProvider(cur.id);
    S.setup.models = r.models && r.models.length ? r.models : (S.providers[cur.id] && S.providers[cur.id].models) || [];
    S.setup.model = S.setup.models[0] || '';
    S.setup.ok = true;
    S.setup.msg = (S.lang === 'ar' ? 'تمام — المفتاح شغال، وفيه ' : 'Works — the key is valid, ') + r.count + (S.lang === 'ar' ? ' موديل متاح.' : ' models available.');
  } catch (e) {
    const d = describeError(parseStatusFromMessage(e.message), e.message);
    S.setup.ok = false;
    S.setup.msg = (S.lang === 'ar' ? d.ar + '\n' + d.ar_do : d.en + ' ' + d.en_do);
  }
  S.setup.busy = false;
  renderSetup();
}

async function setupStart() {
  const id = S.setup.provider;
  await S.api.saveProviders({ [id]: { model: S.setup.model, enabled: true, preferred: true } });
  try {
    const st = await S.api.state();
    S.providers = st.providers || S.providers;
    S.engineReady = !!st.engine_ready;
    S.demo = !!st.demo;
    S.sessions = st.sessions || [];
  } catch {}
  S.model = S.setup.model; S.provider = id;
  toast(S.lang === 'ar' ? 'جاهز — اكتب أول طلب' : 'Ready — ask for something');
  render();
}

/* ---------------- chat rendering ---------------- */
function bubbleHTML(m, results) {
  const isUser = m.role === 'user';
  const body = esc(m.content || '');
  let html = '';
  if (m.content) {
    const inner = isUser ? body : mdToHtml(m.content);
    html += '<div class="msg ' + (isUser ? 'user' : 'assistant') + '"><div class="bubble">' + inner + '</div></div>';
  }
  for (const call of m.tool_calls || []) {
    const name = call.function.name;
    let args = {};
    try { args = JSON.parse(call.function.arguments || '{}'); } catch { args = { __raw: call.function.arguments }; }
    const res = results[call.id];
    const risk = riskLabel(name, args);
    const state = res ? (res.ok ? 'ok' : res.blocked ? 'blocked' : 'fail') : 'running';
    const chip = state === 'ok' ? 'chip-ok' : state === 'blocked' ? 'chip-warn' : state === 'fail' ? 'chip-danger' : 'chip-muted';
    html += '<div class="toolcard" data-tool="' + esc(call.id) + '">' +
      '<h4><span>🛠 ' + esc(name) + '</span><span class="chip ' + chip + '">' + t('tool.' + state) + '</span>' +
      (risk !== 'safe' ? '<span class="chip chip-warn">' + t('risk.' + risk) + '</span>' : '') + '</h4>' +
      '<pre>' + esc(summarizeCall(name, args)) + '</pre>' +
      (res ? '<pre>' + esc(String(res.output || '').slice(0, 4000)) + '</pre>' : '') +
      '</div>';
  }
  return html;
}

function chatHTML() {
  if (!S.messages.length) return emptyHTML();
  const results = {};
  for (const m of S.messages) if (m.role === 'tool') results[m.tool_call_id] = { ok: !/^(error|failed|blocked|approval was|tool error)/i.test(String(m.content || '').trim()), output: m.content, blocked: /^(blocked|approval was)|discard/i.test(String(m.content || '').trim()) };
  let html = '<div class="chat" id="chat-list">';
  for (const m of S.messages) {
    if (m.role === 'system') continue;
    if (m.role === 'tool') continue;
    html += bubbleHTML(m, results);
  }
  if (S.error) {
    const e = S.error;
    const ar = S.lang === 'ar';
    html += '<div class="banner danger"><div><b>' + esc(ar ? e.ar : e.en) + '</b><br>' + esc(ar ? e.ar_do : e.en_do) + '</div></div>';
    html += e.action === 'settings'
      ? '<button class="btn btn-block" data-act="go-settings">' + t('needKey.btn') + '</button>'
      : '<button class="btn btn-block" data-act="retry">' + t('retry') + '</button>';
  }
  html += '</div>';
  if (S.todos.length) {
    html += '<div class="section" style="padding-top:0"><div class="card"><h3>' + t('todos') + '</h3><div class="todo-list">' +
      S.todos.map((x) => '<div class="todo-item ' + esc(x.status) + '"><span>' + (x.status === 'done' ? '✔' : x.status === 'in_progress' ? '▶' : '○') + '</span><span>' + esc(x.text) + '</span></div>').join('') +
      '</div></div></div>';
  }
  return html;
}

function emptyHTML() {
  const suggestions = S.lang === 'ar'
    ? ['اقرأ ملفات المشروع وقوللي إيه ناقص', 'اعمل ملف README للمشروع ده', 'شغّل npm test وقوللي النتيجة']
    : ['Read the project files and tell me what is missing', 'Create a README for this project', 'Run npm test and tell me the result'];
  let html = '<div class="empty">';
  if (!S.engineReady) {
    html += '<div class="banner"><div><b>' + t('needKey.title') + '</b><br>' + t('needKey.body') + '</div></div>' +
      '<button class="btn btn-primary btn-block" data-act="go-settings">' + t('needKey.btn') + '</button>';
  }
  html += '<h2>' + t('empty.title') + '</h2><p>' + t('empty.sub') + '</p>';
  html += '<div class="suggestions">' + suggestions.map((s) => '<button class="suggestion" data-suggest="' + esc(s) + '">' + esc(s) + '</button>').join('') + '</div>';
  html += '</div>';
  return html;
}

function composerHTML() {
  const modes = [['ask', 'mode.ask', 'mode.ask.hint'], ['plan', 'mode.plan', 'mode.plan.hint'], ['code', 'mode.code', 'mode.code.hint']];
  return '<div class="composer">' +
    '<div class="mode-row">' + modes.map(([id, k, h]) =>
      '<button class="mode-chip ' + (S.mode_ === id ? 'is-active' : '') + '" data-mode="' + id + '">' + t(k) + ' · ' + t(h) + '</button>').join('') +
    '</div>' +
    '<div class="composer-row">' +
    '<textarea id="input" rows="1" placeholder="' + esc(t('placeholder')) + '" ' + (S.busy ? 'disabled' : '') + '></textarea>' +
    '<button class="send-btn" id="send" ' + (S.busy ? 'data-stop="1"' : '') + ' aria-label="' + esc(S.busy ? t('stop') : t('send')) + '">' + (S.busy ? '■' : '➤') + '</button>' +
    '</div></div>';
}

function renderChat() {
  view().innerHTML = chatHTML() + composerHTML();
  const input = $('#input');
  if (input) {
    input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 120) + 'px'; });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); }
    });
  }
  $('#send').addEventListener('click', () => { if (S.busy) { stop(); } else doSend(); });
  document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { S.mode_ = b.dataset.mode; render(); }));
  document.querySelectorAll('[data-suggest]').forEach((b) => b.addEventListener('click', () => { $('#input').value = b.dataset.suggest; $('#input').focus(); }));
  document.querySelectorAll('[data-act="go-settings"]').forEach((b) => b.addEventListener('click', () => setTab('settings')));
  document.querySelectorAll('[data-act="retry"]').forEach((b) => b.addEventListener('click', () => {
    const txt = S.lastText;
    S.error = null;
    renderChat();
    if (txt) { const el = $('#input'); if (el) { el.value = txt; doSend(); } }
  }));
  scrollBottom();
}

/* ---------------- files / features / settings ---------------- */
function renderFiles() {
  let html = '<div class="section"><div class="card"><h3>' + t('files.title') + '</h3>';
  if (S.mode === 'web') html += '<p>' + t('files.localonly') + '</p>';
  else if (!S.session || !S.session.project_id) html += '<p>' + t('files.noproject') + '</p>';
  else html += '<pre style="direction:ltr;text-align:left;font-size:12px;white-space:pre-wrap">' + esc(S.files || t('files.empty')) + '</pre>';
  html += '</div>';
  if (S.mode === 'local' && S.checkpoints.length) {
    html += '<div class="card"><h3>Checkpoints</h3>' + S.checkpoints.map((c) => '<div class="session-row"><span>' + esc(c.label) + '</span><code>' + esc(String(c.commit_sha || '').slice(0, 8)) + '</code></div>').join('') + '</div>';
  }
  html += '</div>';
  view().innerHTML = html;
}

function statusChip(status) {
  const map = { works: 'chip-ok', partial: 'chip-warn', not_wired: 'chip-danger', local_only: 'chip-accent', needs_key: 'chip-warn' };
  return '<span class="chip ' + (map[status] || 'chip-muted') + '">' + t('status.' + status) + '</span>';
}

function renderFeatures() {
  const rows = FEATURES.map((f) => {
    const title = S.lang === 'ar' ? f.ar : f.en;
    const why = S.lang === 'ar' ? f.ar_why : f.en_why;
    return '<div class="feature">' + statusChip(f.status) + '<div class="ftext"><b>' + esc(title) + '</b><small>' + esc(why) + '</small></div></div>';
  }).join('');
  const up = UPSTREAM.map((u) => {
    const chip = u.status === 'live' ? 'chip-ok' : u.status === 'dead' ? 'chip-danger' : 'chip-warn';
    const label = S.lang === 'ar' ? u.status_ar : u.status_en;
    const note = S.lang === 'ar' ? u.ar : u.en;
    return '<div class="feature"><span class="chip ' + chip + '">' + esc(label) + '</span><div class="ftext"><b>' + esc(u.name) + ' · ' + esc(u.licence) + '</b><small>' + esc(note) + '</small></div></div>';
  }).join('');
  view().innerHTML = '<div class="section"><div class="card"><h3>' + t('features.title') + '</h3><p>' + t('features.sub') + '</p>' + rows + '</div>' +
    '<div class="card"><h3>' + t('features.upstream') + '</h3><p>' + t('features.upstream.sub') + '</p>' + up + '</div></div>';
}

function renderSettings() {
  const catalog = S.catalog.length ? S.catalog : FALLBACK_CATALOG;
  const cards = catalog.map((c) => {
    const p = S.providers[c.id] || {};
    const name = S.lang === 'ar' ? (c.name_ar || c.name) : c.name;
    const note = S.lang === 'ar' ? (c.free_note_ar || c.free_note) : c.free_note;
    return '<div class="card" data-provider="' + esc(c.id) + '">' +
      '<h3>' + esc(name) + ' ' + (p.enabled ? '<span class="chip chip-ok">' + t('settings.enabled') + '</span>' : '') + (p.preferred ? '<span class="chip chip-accent">' + t('settings.active') + '</span>' : '') + '</h3>' +
      '<p>' + esc(note) + (c.key_url ? ' · <a href="' + esc(c.key_url) + '" target="_blank" rel="noreferrer" style="color:var(--accent)">' + t('settings.getkey') + '</a>' : '') + '</p>' +
      '<label class="field">' + t('settings.base') + '<input data-f="base_url" value="' + esc(p.base_url || c.base_url || '') + '" placeholder="https://…/v1"></label>' +
      '<label class="field">' + t('settings.key') + '<input data-f="api_key" type="password" value="' + (p.api_key ? 'saved' : '') + '" placeholder="' + (c.needs_key ? 'sk-…' : '—') + '" autocomplete="off"></label>' +
      '<label class="field">' + t('settings.model') +
      (p.models && p.models.length
        ? '<select data-f="model">' + p.models.slice(0, 60).map((m) => '<option value="' + esc(m) + '"' + (m === p.model ? ' selected' : '') + '>' + esc(m) + '</option>').join('') + '</select>'
        : '<input data-f="model" value="' + esc(p.model || '') + '" placeholder="model id">') + '</label>' +
      '<div class="row" style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button class="btn btn-primary" data-save="' + esc(c.id) + '">' + t('settings.save') + '</button>' +
      (S.mode === 'local' ? '<button class="btn" data-sync="' + esc(c.id) + '">' + t('settings.sync') + '</button>' : '') +
      '<button class="btn btn-ghost" data-test="' + esc(c.id) + '">' + t('settings.test') + '</button>' +
      '<button class="btn btn-ghost" data-enable="' + esc(c.id) + '">' + t('settings.enabled') + '</button>' +
      '</div>' +
      (p.models && p.models.length ? '<p class="hint" style="margin-top:8px;direction:ltr;text-align:left">' + p.models.slice(0, 12).map(esc).join(' · ') + '</p>' : '') +
      '</div>';
  }).join('');

  view().innerHTML = '<div class="section">' +
    (S.demo ? '<div class="banner">' + t('settings.demo') + '</div>' : '') +
    (S.mode === 'web' ? '<div class="banner info">' + t('web.note') + '</div>' : '') +
    '<div class="card"><h3>' + t('settings.title') + '</h3><p>' + t('settings.sub') + '</p>' +
    '<label class="field">' + t('settings.lang') + '<select data-lang><option value="ar"' + (S.lang === 'ar' ? ' selected' : '') + '>العربية</option><option value="en"' + (S.lang === 'en' ? ' selected' : '') + '>English</option></select></label>' +
    '<button class="btn btn-ghost btn-block" data-forget style="margin-top:8px">' + t('setup.forget') + '</button>' +
    '</div>' + cards +
    '<div class="card"><h3>' + t('sessions') + '</h3>' +
    '<button class="btn btn-block" data-act="new-session">＋ ' + t('new') + '</button>' +
    (S.sessions || []).slice(0, 12).map((x) => '<div class="session-row"><span data-open="' + esc(x.id) + '" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis">' + esc(String(x.title || '').slice(0, 40)) + '</span><span class="muted">' + esc(String(x.updated_at || '').slice(5, 16).replace('T', ' ')) + '</span><button class="copybtn" data-del="' + esc(x.id) + '">' + t('delete') + '</button></div>').join('') +
    '</div>' +
    '</div>';

  document.querySelectorAll('[data-save]').forEach((b) => b.addEventListener('click', () => saveProvider(b.dataset.save)));
  document.querySelectorAll('[data-sync]').forEach((b) => b.addEventListener('click', () => syncProvider(b.dataset.sync)));
  document.querySelectorAll('[data-test]').forEach((b) => b.addEventListener('click', () => testProvider(b.dataset.test)));
  document.querySelectorAll('[data-enable]').forEach((b) => b.addEventListener('click', () => toggleProvider(b.dataset.enable)));
  const langSel = document.querySelector('[data-lang]');
  if (langSel) langSel.addEventListener('change', () => { S.lang = langSel.value; applyLang(); render(); });
  document.querySelectorAll('[data-forget]').forEach((b) => b.addEventListener('click', () => forgetKey()));
  document.querySelectorAll('[data-open]').forEach((row) => row.addEventListener('click', async () => {
    try {
      const full = await S.api.getSession(row.dataset.open);
      S.session = full.session; S.messages = full.messages || []; S.todos = full.todos || [];
      if (S.mode === 'local' && S.session.project_id) await loadFiles();
      setTab('chat');
    } catch (e) { toast(e.message); }
  }));
  document.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async (e) => {
    e.stopPropagation();
    try {
      await S.api.deleteSession(b.dataset.del);
      S.sessions = S.sessions.filter((x) => x.id !== b.dataset.del);
      if (S.session && S.session.id === b.dataset.del) { S.session = null; S.messages = []; S.todos = []; }
      toast(t('delete'));
      render();
    } catch (err) { toast(err.message); }
  }));
  const ns = document.querySelector('[data-act="new-session"]');
  if (ns) ns.addEventListener('click', async () => { await newSession(); setTab('chat'); });
}

async function saveProvider(id) {
  const card = document.querySelector('[data-provider="' + id + '"]');
  const val = (f) => card.querySelector('[data-f="' + f + '"]').value.trim();
  const patch = { base_url: val('base_url'), model: val('model') };
  const key = val('api_key');
  if (key && key !== 'saved') patch.api_key = key;
  patch.enabled = true;
  patch.preferred = true;
  try {
    await S.api.saveProviders({ [id]: patch });
    if (S.api.mode === 'local') {
      const st = await S.api.state();
      S.providers = st.providers; S.engineReady = st.engine_ready; S.demo = !!st.demo;
    } else {
      S.providers = { ...S.providers, [id]: { ...(S.providers[id] || {}), ...patch, api_key: patch.api_key || S.providers[id]?.api_key } };
      S.engineReady = true;
    }
    if (patch.model) { S.model = patch.model; S.provider = id; }
    toast(t('settings.saved'));
    render();
  } catch (e) { toast(e.message); }
}

async function syncProvider(id) {
  try {
    const r = await S.api.syncModels(id);
    toast(r.count + ' models');
    const st = await S.api.state();
    S.providers = st.providers;
    render();
  } catch (e) { toast(t('error') + ': ' + e.message, 4000); }
}

async function testProvider(id) {
  const btn = document.querySelector('[data-test="' + id + '"]');
  if (btn) { btn.disabled = true; btn.textContent = '…'; }
  try {
    const r = await S.api.testProvider(id);
    toast(t('settings.testok') + ' · ' + r.count + ' ' + t('settings.models'), 3500);
  } catch (e) {
    toast(t('settings.testfail') + ': ' + e.message, 6000);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = t('settings.test'); }
  }
}

async function toggleProvider(id) {
  const cur = S.providers[id] || {};
  await S.api.saveProviders({ [id]: { enabled: !cur.enabled } });
  if (S.api.mode === 'local') { const st = await S.api.state(); S.providers = st.providers; S.engineReady = st.engine_ready; }
  render();
}

function forgetKey() {
  forgetProviderKeys();
  if (S.mode === 'web') {
    S.providers = {};
    S.engineReady = false;
    S.model = '';
    S.provider = '';
  }
  S.setup.key = ''; S.setup.ok = false; S.setup.models = []; S.setup.msg = '';
  toast(t('setup.forgotten'), 3000);
  render();
}

/* ---------------- sending ---------------- */
async function newSession() {
  const res = await S.api.createSession({ title: 'New session', mode: 'code', create_project: S.mode === 'local' ? 'مشروع ' + new Date().toLocaleDateString('ar-EG') : undefined });
  S.session = res.session;
  S.sessions = [res.session, ...(S.sessions || [])];
  S.messages = [];
  S.todos = [];
  S.error = null;
  if (res.project) S.session.project_id = res.project.id;
  return S.session;
}

function pickProvider() {
  const enabled = Object.entries(S.providers).filter(([, p]) => p.enabled && (p.api_key || !p.needs_key));
  if (!enabled.length) return { provider: '', model: '' };
  const chosen = enabled.find(([, p]) => p.preferred) || enabled[0];
  const [id, p] = chosen;
  return { provider: id, model: p.model || S.model || '' };
}

let abortCtl = null;
function stop() { if (abortCtl) { try { abortCtl.abort(); } catch {} } S.busy = false; S.stopped = true; renderChat(); }

async function doSend() {
  const input = $('#input');
  const text = (input && input.value || '').trim();
  if (!text || S.busy) return;
  S.lastText = text;
  if (!S.engineReady) { toast(t('noengine.body'), 3500); setTab('settings'); return; }
  input.value = '';
  S.error = null;
  if (!S.session) await newSession();

  const userMsg = { role: 'user', content: text };
  S.messages.push(userMsg);
  await S.api.addMessage(S.session.id, userMsg);
  if (S.session.title === 'New session') S.session.title = text.slice(0, 60);

  S.busy = true;
  renderChat();
  const list = $('#chat-list') || (() => { view().insertAdjacentHTML('afterbegin', '<div class="chat" id="chat-list"></div>'); return $('#chat-list'); })();
  const liveWrap = document.createElement('div');
  liveWrap.className = 'msg assistant';
  liveWrap.innerHTML = '<div class="bubble streaming"></div>';
  list.appendChild(liveWrap);
  const live = liveWrap.querySelector('.bubble');
  scrollBottom();

  const { provider, model } = pickProvider();
  abortCtl = new AbortController();
  S.stopped = false;
  let assistantText = '';
  const history = S.messages.map((m) => ({ role: m.role, content: m.content, ...(m.tool_calls ? { tool_calls: m.tool_calls } : {}), ...(m.tool_call_id ? { tool_call_id: m.tool_call_id, name: m.name } : {}) }));

  try {
  await runTurn({
    api: S.api, session: { ...S.session, project_name: S.session.title }, history, mode: S.mode_, model, provider, policy: S.mode_ === 'code' ? 'ask' : 'readonly',
    signal: abortCtl.signal,
    callbacks: {
      onText: (d) => { assistantText += d; live.textContent = assistantText; scrollBottom(); },
      onAssistant: async (m) => {
        liveWrap.classList.remove('streaming');
        live.classList.remove('streaming');
        S.messages.push(m);
        await S.api.addMessage(S.session.id, m);
      },
      onToolStart: (call, args, summary) => {
        const card = document.createElement('div');
        card.className = 'toolcard';
        card.dataset.tool = call.id;
        card.innerHTML = '<h4><span>🛠 ' + esc(call.name) + '</span><span class="chip chip-muted">' + t('tool.running') + '</span></h4><pre>' + esc(summary) + '</pre>';
        list.appendChild(card);
        scrollBottom();
      },
      onToolResult: async (call, out) => {
        const card = list.querySelector('[data-tool="' + call.id + '"]');
        if (card) {
          const chip = card.querySelector('.chip');
          chip.className = 'chip ' + (out.ok ? 'chip-ok' : out.blocked ? 'chip-warn' : 'chip-danger');
          chip.textContent = t('tool.' + (out.ok ? 'ok' : out.blocked ? 'blocked' : 'fail'));
          const pre = document.createElement('pre');
          pre.textContent = String(out.output || '').slice(0, 4000);
          card.appendChild(pre);
        }
        const toolMsg = { role: 'tool', tool_call_id: call.id, name: call.name, content: String(out.output || '') };
        S.messages.push(toolMsg);
        await S.api.addMessage(S.session.id, toolMsg);
        scrollBottom();
      },
      onTodos: async (items) => { S.todos = items; await S.api.setTodos(S.session.id, items); },
      onUsage: (u) => { S.usage.prompt += u.prompt_tokens || 0; S.usage.completion += u.completion_tokens || 0; S.usage.calls++; },
      onDone: () => { liveWrap.classList.remove('streaming'); },
      onError: (msg) => { S.error = { ...describeError(parseStatusFromMessage(msg), msg), raw: msg }; },
      approve: (approval, call, args) => approvalCard(list, approval, call, args)
    }
  });
  } catch (e) {
    if (!/abort/i.test((e && e.message) || '')) S.error = { ...describeError(0, (e && e.message) || ''), raw: String(e) };
  }
  S.busy = false;
  renderChat();
  if (S.tab === 'files' && S.session && S.session.project_id) loadFiles();
}

function approvalCard(list, approval, call, args) {
  return new Promise((resolve) => {
    const card = document.createElement('div');
    card.className = 'toolcard';
    card.style.borderColor = '#4d3f14';
    const risk = approval.risk || riskLabel(call.name, args);
    let preview = '';
    if (call.name === 'write_file' || call.name === 'edit_file') {
      const before = (approval.preview && typeof approval.preview.before === 'string') ? approval.preview.before : '';
      const parts = call.name === 'write_file'
        ? lineDiff(before, args.content || '')
        : lineDiff(String(args.find || ''), String(args.replace || ''));
      const st = diffStats(parts);
      preview = '<pre class="diff">' + parts.slice(0, 40).map((p) => '<span class="' + (p.t === 'add' ? 'add' : p.t === 'del' ? 'del' : '') + '">' + (p.t === 'add' ? '+ ' : p.t === 'del' ? '- ' : '  ') + esc(p.s) + '</span>').join('\n') + '</pre>' +
        '<div class="hint" style="direction:ltr;text-align:left">+' + st.add + ' / -' + st.del + '</div>';
    }
    card.innerHTML = '<h4><span>⚠ ' + t('approve.title') + '</span><span class="chip chip-warn">' + t('risk.' + risk) + '</span></h4>' +
      '<pre>' + esc(summarizeCall(call.name, args)) + '</pre>' + preview +
      (approval.why ? '<div class="hint">' + esc(localizeWhy(approval.why)) + '</div>' : '') +
      '<div class="row"><button class="btn btn-primary" data-a="yes">' + t('approve.run') + '</button><button class="btn btn-danger" data-a="no">' + t('approve.skip') + '</button></div>';
    card.querySelector('[data-a="yes"]').addEventListener('click', () => { card.remove(); resolve('approved'); });
    card.querySelector('[data-a="no"]').addEventListener('click', () => { card.remove(); resolve('discarded'); });
    list.appendChild(card);
    scrollBottom();
  });
}

async function loadFiles() {
  try {
    const r = await S.api.projectFiles(S.session.project_id);
    S.files = r.listing;
    const c = await S.api.checkpoints(S.session.project_id);
    S.checkpoints = c.checkpoints || [];
  } catch (e) { S.files = ''; }
}

/* ---------------- boot ---------------- */
document.addEventListener('click', (e) => {
  const btn = e.target.closest && e.target.closest('[data-copy]');
  if (!btn) return;
  navigator.clipboard && navigator.clipboard.writeText(btn.dataset.copy).then(() => toast(t('copied'))).catch(() => {});
});

function render() {
  chipForEngine();
  if (S.tab === 'chat') { if (!S.engineReady) renderSetup(); else renderChat(); }
  else if (S.tab === 'files') { if (S.mode === 'local' && S.session && S.session.project_id && !S.files) loadFiles().then(render); renderFiles(); }
  else if (S.tab === 'features') renderFeatures();
  else renderSettings();
}

async function boot() {
  S.api = await detectApi();
  S.mode = S.api.mode;
  const cfg = readJSON(LSUI, { lang: 'ar', mode: 'code' });
  S.lang = cfg.lang || 'ar';
  S.mode_ = cfg.mode || 'code';
  applyLang();
  try {
    const st = await S.api.state();
    S.providers = st.providers || {};
    S.catalog = st.catalog || [];
    S.engineReady = !!st.engine_ready;
    S.demo = !!st.demo;
    S.usage = st.usage || S.usage;
    S.sessions = st.sessions || [];
    const recent = S.sessions[0];
    if (recent && recent.id) {
      const full = await S.api.getSession(recent.id);
      S.session = full.session;
      S.messages = full.messages || [];
      S.todos = full.todos || [];
      if (S.session.model) S.model = S.session.model;
      if (S.mode === 'local' && S.session.project_id) await loadFiles();
    }
  } catch (e) { S.error = e.message; }
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $('#lang-btn').addEventListener('click', () => {
    S.lang = S.lang === 'ar' ? 'en' : 'ar';
    writeJSON(LSUI, { ...readJSON(LSUI, {}), lang: S.lang, mode: S.mode_ });
    applyLang();
    render();
  });
  $('#menu-btn').addEventListener('click', () => setTab('settings'));
  render();
}
boot();
