// Tiny, safe markdown: fenced code blocks, inline code, bold. Everything is
// escaped first, so no raw HTML from a model ever reaches the DOM.
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function mdToHtml(src) {
  const text = String(src == null ? '' : src);
  const parts = text.split(/```/);
  let html = '';
  parts.forEach((part, i) => {
    if (i % 2 === 1) {
      const nl = part.indexOf('\n');
      const lang = nl > 0 ? part.slice(0, nl).trim() : '';
      const code = nl > 0 ? part.slice(nl + 1) : part;
      html += '<div class="codeblock"><div class="codehead"><span>' + esc(lang || 'code') + '</span><button class="copybtn" data-copy="' + esc(code.slice(0, 20000)) + '">copy</button></div><pre>' + esc(code.replace(/\n$/, '')) + '</pre></div>';
    } else {
      let t = esc(part);
      t = t.replace(/`([^`\n]+)`/g, '<code>$1</code>');
      t = t.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
      html += t;
    }
  });
  return html;
}
