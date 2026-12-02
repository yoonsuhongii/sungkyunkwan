import OpenAI from 'openai';

// AI 제공자: ANTHROPIC_API_KEY 가 있으면 Claude, 없으면 OpenAI
const USE_CLAUDE = !!process.env.ANTHROPIC_API_KEY;
export const MODEL = USE_CLAUDE ? (process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5') : (process.env.OPENAI_MODEL || 'gpt-6-luna');

let client = null;
export function getClient() {
  if (!process.env.OPENAI_API_KEY) throw new Error('ANTHROPIC_API_KEY 또는 OPENAI_API_KEY 환경변수가 없습니다');
  if (!client) client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}

/** 공통 호출: messages = [{role:'system'|'user'|'assistant', content}] → 답변 문자열 */
export async function chat(messages, opts = {}) {
  return USE_CLAUDE ? claudeChat(messages, opts) : openaiChat(messages, opts);
}

async function claudeChat(messages, { maxTokens = 500, json = false } = {}) {
  let system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  if (json) system += '\n\n반드시 JSON 객체 하나만 출력하세요. 설명이나 코드블록 없이 { 로 시작해 } 로 끝나야 합니다.';
  // Claude는 user/assistant가 번갈아 와야 하고 user로 시작해야 함 → 같은 역할은 합침
  const msgs = [];
  for (const m of messages) {
    if (m.role === 'system') continue;
    const role = m.role === 'assistant' ? 'assistant' : 'user';
    if (msgs.length && msgs[msgs.length - 1].role === role) msgs[msgs.length - 1].content += '\n' + m.content;
    else msgs.push({ role, content: String(m.content) });
  }
  if (!msgs.length || msgs[0].role !== 'user') msgs.unshift({ role: 'user', content: '(시작)' });
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTokens + 1200, system, messages: msgs }), // 한글은 토큰을 많이 써서 넉넉히 (잘리면 JSON이 깨짐) // 최신 Claude 모델은 temperature를 받지 않음
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${r.status} ${data?.error?.message || 'Claude API 오류'}`);
  let text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  if (json) {
    const m = text.match(/\{[\s\S]*\}/);
    if (m) text = m[0];
    else console.warn('Claude JSON 응답이 비었거나 잘림', data.stop_reason, text.slice(0, 200));
  }
  return text;
}

/** OpenAI: 모델 종류에 맞춰 파라미터를 바꿔 호출 (구형 gpt-4o 계열 / 추론형 신형 모델 모두 지원) */
async function openaiChat(messages, { maxTokens = 500, temperature = 0.9, json = false } = {}) {
  const legacy = /^gpt-4/.test(MODEL);
  const params = { model: MODEL, messages };
  if (legacy) { params.max_tokens = maxTokens; params.temperature = temperature; }
  else { params.max_completion_tokens = maxTokens + 1500; params.reasoning_effort = 'low'; }
  if (json) params.response_format = { type: 'json_object' };
  try {
    const c = await getClient().chat.completions.create(params);
    return (c.choices[0].message.content || '').trim();
  } catch (e) {
    if (e?.status === 400) {
      const c = await getClient().chat.completions.create({ model: MODEL, messages, ...(json ? { response_format: { type: 'json_object' } } : {}) });
      return (c.choices[0].message.content || '').trim();
    }
    throw e;
  }
}

// 아주 단순한 IP별 호출 제한 (비용 폭주 방지)
const hits = new Map();
export function rateLimited(req, limit = 40, windowMs = 60_000) {
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > limit;
}

export function readBody(req) {
  const b = req.body;
  if (!b) return {};
  if (typeof b === 'string') {
    if (b.length > 12000) throw new Error('body too large');
    return JSON.parse(b);
  }
  return b;
}

// VIVERSE 등 다른 도메인에서 부를 수 있게 CORS 허용 (true면 OPTIONS 요청 처리 완료)
export function cors(req, res) {
  // VIVERSE 호스팅 도메인이 바뀌어도 되도록 모든 출처 허용 (IP별 호출 제한은 그대로)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.status(204).end(); return true; }
  return false;
}
