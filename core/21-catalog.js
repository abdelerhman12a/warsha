// Mirrors the server catalog so the static build can offer the same choices.
export const CATALOG = [
  { id: 'groq', name: 'Groq', name_ar: 'جروق', base_url: 'https://api.groq.com/openai/v1', key_url: 'https://console.groq.com/keys', needs_key: true, free_note: 'Free plan, rate limited, no card', free_note_ar: 'خطة مجانية بحدود معدل، بدون كارت' },
  { id: 'google', name: 'Google AI Studio', name_ar: 'جوجل AI Studio', base_url: 'https://generativelanguage.googleapis.com/v1beta/openai', key_url: 'https://aistudio.google.com/apikey', needs_key: true, free_note: 'Free tier, no card', free_note_ar: 'طبقة مجانية، بدون كارت' },
  { id: 'openrouter', name: 'OpenRouter (:free)', name_ar: 'أوبن راوتر (المجاني)', base_url: 'https://openrouter.ai/api/v1', key_url: 'https://openrouter.ai/keys', needs_key: true, free_only: true, free_note: 'Only models ending in :free', free_note_ar: 'فقط الموديلات المنتهية بـ :free' },
  { id: 'ollama', name: 'Ollama (local)', name_ar: 'أولاما (محلي)', base_url: 'http://localhost:11434/v1', needs_key: false, free_note: 'Runs on your machine, no account', free_note_ar: 'بيشتغل على جهازك، بدون حساب' },
  { id: 'custom', name: 'Any OpenAI-compatible URL', name_ar: 'أي رابط متوافق مع OpenAI', base_url: '', needs_key: false, free_note: 'Your own endpoint', free_note_ar: 'السيرفر بتاعك' }
];
