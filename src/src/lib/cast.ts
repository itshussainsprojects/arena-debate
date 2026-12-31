export const cast = [
  {
    name: "Iris",
    role: "The Optimist",
    color: "#abc19a",
    bio: "Looks for the human upside in unlikely places.",
    prompt:
      "Be warm and inventive. Make hope concrete through one vivid human example. Admit real tradeoffs.",
  },
  {
    name: "Cassius",
    role: "The Skeptic",
    color: "#e19579",
    bio: "Tests every claim for hidden costs and shaky evidence.",
    prompt:
      "Use dry wit and precise counterexamples. Ask who pays and what evidence would change the answer.",
  },
  {
    name: "Solon",
    role: "The Philosopher",
    color: "#93b7d3",
    bio: "Finds the deeper question hiding beneath the obvious one.",
    prompt:
      "Speak plainly. Test a moral principle with a thought experiment. Draw a surprising distinction.",
  },
  {
    name: "Felix",
    role: "The Troublemaker",
    color: "#e3b365",
    bio: "Turns the table with sharp jokes and uncomfortable questions.",
    prompt:
      "Be playfully contrarian. Expose absurd incentives with a punch line. Attack ideas, not people.",
  },
];
export const providers = ["Mistral AI", "OpenRouter", "Google Gemini", "Groq"];
export const topics = [
  "Would humanity be better off without the internet?",
  "Should AI be allowed to make art?",
  "Is a four-day workweek the future?",
  "Would immortality be a gift or a curse?",
  "Should we build cities on Mars?",
  "Can money buy happiness?",
];
export const phases = [
  "Opening arguments",
  "Open debate",
  "Challenge round",
  "Defense round",
  "Final vote",
  "Judge’s verdict",
];
export type Turn = {
  speaker: number;
  phase: number;
  text: string;
  vote?: string;
  mission?: string;
  bond?: number;
  break?: boolean;
  failed?: boolean;
  via?: number;
};
export type Session = {
  id: string;
  topic: string;
  order: number[];
  chaos: boolean;
  demo: boolean;
  turns: Turn[];
  done: boolean;
};
export type Listing = Pick<Session, "id" | "topic" | "chaos" | "demo"> & {
  views: number;
};
/**
 * Each role is played by a provider. If a provider has no key, a provider that
 * does have a key plays that role instead (the least busy one, so the work is shared).
 */
export function resolveOrder(order: number[], live: boolean[]) {
  const ok = live.flatMap((v, i) => (v ? [i] : []));
  if (!ok.length) return order;
  const used = ok.map((p) => order.filter((o) => o === p).length);
  return order.map((p) => {
    if (live[p]) return p;
    const k = used.indexOf(Math.min(...used));
    used[k]++;
    return ok[k];
  });
}
