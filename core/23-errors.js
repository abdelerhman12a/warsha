// One place that turns a provider failure into a sentence a person can act on.
export function describeError(status, message = '') {
  const m = String(message || '');
  if (status === 401 || status === 403 || /invalid.?api.?key|unauthor|forbidden|authentication/i.test(m)) {
    return { code: 'bad_key', ar: 'المفتاح مرفوض من المزوّد. ', ar_do: 'المفتاح غالبًا غلط أو اتشال. افتح صفحة المفاتيح عند نفس المزوّد، اعمل مفتاح جديد، والصقه هنا تاني.', en: 'The provider rejected the key.', en_do: 'It is probably wrong or revoked. Create a new key on the provider page and paste it again.', action: 'settings' };
  }
  if (status === 429 || /rate.?limit|quota|too many requests|429/i.test(m)) {
    return { code: 'rate_limit', ar: 'وصلت لحد الاستخدام المجاني دلوقتي (429). ', ar_do: 'ده مش خطأ في المفتاح: الخطة المجانية بتحدد عدد الطلبات. استنى دقيقة وجرّب تاني، أو بدّل لموديل أصغر أو مزوّد تاني من الإعدادات.', en: 'You hit the free-tier limit (429).', en_do: 'Not a key problem: the free plan caps requests. Wait a minute, or switch to a smaller model or another provider.', action: 'retry' };
  }
  if (status === 404 || /model.*(not found|does not exist|unknown)|no such model/i.test(m)) {
    return { code: 'no_model', ar: 'الموديل مش موجود عند المزوّد. ', ar_do: 'اضغط "مزامنة الموديلات" في الإعدادات واختار اسم من القائمة بدل ما تكتبه بإيدك.', en: 'The provider does not have that model.', en_do: 'Use Sync models in settings and pick a name from the list.', action: 'settings' };
  }
  if (status === 400 || /invalid request|bad request/i.test(m)) {
    return { code: 'bad_request', ar: 'المزوّد رفض الطلب نفسه (400). ', ar_do: 'غالبًا اسم الموديل أو شكل الرسائل. جرّب موديل تاني من القائمة.', en: 'The provider rejected the request (400).', en_do: 'Usually the model name or the message shape. Try another model from the list.', action: 'settings' };
  }
  if (status >= 500) {
    return { code: 'server', ar: 'السيرفر بتاع المزوّد واقع دلوقتي. ', ar_do: 'مش حاجة عملتها انت. استنى شوية وجرّب تاني، أو بدّل لمزوّد تاني.', en: 'The provider is having an outage.', en_do: 'Not your fault. Wait a bit, or switch provider.', action: 'retry' };
  }
  if (/failed to fetch|networkerror|load failed|cors|ERR_/i.test(m) || status === 0) {
    return { code: 'network', ar: 'مش قادر أوصل للمزوّد من المتصفح. ', ar_do: 'اتأكد من النت، ولو فيه مانع إعلانات أو بروكسي بيقطع الطلبات اوقفه وجرّب تاني.', en: 'Cannot reach the provider from the browser.', en_do: 'Check the connection; an ad blocker or proxy may be cutting the request.', action: 'retry' };
  }
  if (status === 409) {
    return { code: 'no_provider', ar: 'لسه مفيش مزوّد متظبط. ', ar_do: 'افتح الإعدادات وحط مفتاح مجاني. من غير مفتاح مفيش رد.', en: 'No provider configured yet.', en_do: 'Add a free key in settings; without one there is no reply.', action: 'settings' };
  }
  return { code: 'unknown', ar: 'حصل خطأ في الطلب.', ar_do: (m || 'مفيش تفاصيل من المزوّد.') + ' — جرّب تاني أو بدّل المزوّد.', en: 'The request failed.', en_do: (m || 'No details from the provider.') + ' Try again or switch provider.', action: 'retry' };
}

export function parseStatusFromMessage(message) {
  const m = /HTTP\s+(\d{3})/.exec(String(message || ''));
  if (m) return Number(m[1]);
  if (/failed to fetch|networkerror|load failed/i.test(String(message || ''))) return 0;
  return null;
}
