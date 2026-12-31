// The four free AI services. All of them speak the same "OpenAI style" chat API.
// Models can be changed without editing code: set MISTRAL_MODEL, OPENROUTER_MODEL,
// GEMINI_MODEL or GROQ_MODEL in your environment variables.
const env = (name: string) => process.env[name]?.trim() || "";

const services = [
  {
    name: "Mistral AI",
    base: "https://api.mistral.ai/v1",
    model: env("MISTRAL_MODEL") || "mistral-small-latest",
    key: env("MISTRAL_API_KEY"),
    max: 290,
    extra: {},
  },
  {
    name: "OpenRouter",
    base: "https://openrouter.ai/api/v1",
    model: env("OPENROUTER_MODEL") || "openrouter/free",
    key: env("OPENROUTER_API_KEY"),
    max: 290,
    extra: {},
  },
  {
    name: "Google Gemini",
    base: "https://generativelanguage.googleapis.com/v1beta/openai",
    model: env("GEMINI_MODEL") || "gemini-3.1-flash-lite",
    key: env("GEMINI_API_KEY"),
    max: 290,
    extra: { reasoning_effort: "minimal" },
  },
  {
    name: "Groq",
    base: "https://api.groq.com/openai/v1",
    model: env("GROQ_MODEL") || "openai/gpt-oss-20b",
    key: env("GROQ_API_KEY"),
    max: 500,
    extra: { reasoning_effort: "low" },
  },
];

/** Which providers have a key. Only true/false, never the key itself. */
export const live = services.map((s) => !!s.key);
const available = live.flatMap((ok, i) => (ok ? [i] : []));

/** Demo mode only when there is no key at all. One key is enough to go live. */
export const demo = available.length === 0;

/** Total time one turn may take. Keeps us inside the serverless time limit. */
const BUDGET_MS = 9500;
const FIRST_TRY_MS = 5500; // leaves time for a second provider if the first one hangs
const MIN_RETRY_MS = 2500;

// A provider that just failed (limit reached, timeout) rests for a short time,
// so the next turns go to a working provider right away.
const resting = new Map<number, number>();

async function call(index: number, system: string, history: string, ms: number) {
  const { base, model, key, max, extra } = services[index];
  const r = await fetch(base + "/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(ms),
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: max,
      ...extra,
      messages: [
        { role: "system", content: system },
        { role: "user", content: history },
      ],
    }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = await r.json();
  const raw = data?.choices?.[0]?.message?.content;
  const text = (typeof raw === "string" ? raw : "")
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim();
  if (!text) throw new Error("Empty answer");
  return text;
}

/**
 * Ask the preferred provider. If it fails, try another one that has a key.
 * Returns the text and the provider that really answered.
 */
export async function ask(preferred: number, system: string, history: string) {
  const start = Date.now();
  const now = start;
  const order = [
    preferred,
    ...available.filter((i) => i !== preferred),
  ].filter((i) => live[i]);
  const rested = order.filter((i) => (resting.get(i) ?? 0) <= now);
  const queue = (rested.length ? rested : order).slice(0, 3);
  let last = "No provider is configured";
  for (const index of queue) {
    const left = BUDGET_MS - (Date.now() - start);
    if (left < MIN_RETRY_MS && index !== queue[0]) break;
    try {
      const text = await call(index, system, history, Math.min(FIRST_TRY_MS, left));
      resting.delete(index);
      return { text, via: index };
    } catch (e) {
      last = (e as Error).message;
      const limited = last === "HTTP 429";
      resting.set(index, Date.now() + (limited ? 60000 : 20000));
      // Shows in your host's function log (Vercel, Netlify). Never includes the key.
      console.error(`[arena] ${services[index].name} failed: ${last}`);
    }
  }
  throw new Error(last);
}

/** The judge prefers Mistral, then any provider that has a key. */
export const judgeIndex = live[0] ? 0 : (available[0] ?? 0);

/** Health check: sends one tiny message to each provider that has a key. */
export async function probe() {
  return Promise.all(
    services.map(async (s, i) => {
      if (!live[i]) return { name: s.name, model: s.model, state: "no key" };
      const t = Date.now();
      try {
        await call(i, "Reply with the single word OK.", "ping", 8000);
        return { name: s.name, model: s.model, state: "works", ms: Date.now() - t };
      } catch (e) {
        return { name: s.name, model: s.model, state: "failed", error: (e as Error).message };
      }
    }),
  );
}

export const serviceNames = services.map((s) => s.name);
