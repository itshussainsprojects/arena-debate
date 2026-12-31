import { db } from "@/db";
import { debates as d, votes as v } from "@/db/schema";
import { and, eq, gt, desc, sql, count, lt } from "drizzle-orm";
import { demo, live } from "@/lib/providers";
import { direct, scripted } from "@/lib/debate";
import { topics, resolveOrder, type Session, type Turn } from "@/lib/cast";
import { createHash, randomUUID } from "node:crypto";
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
export const maxDuration = 30; // seconds; one turn needs up to about 10
const maxLivePerDay = Number(process.env.MAX_LIVE_PER_DAY) || 20;
const idOk = (id: string) => /^[\w-]{1,50}$/.test(id);
const fields = {
  id: d.id,
  topic: d.topic,
  order: d.order,
  chaos: d.chaos,
  demo: d.demo,
  turns: d.turns,
  done: d.done,
};
async function seed() {
  const rows = topics.map((topic, k) => {
    const s: Session = {
      id: `classic-${k}`,
      topic,
      order: [0, 1, 2, 3],
      chaos: k % 2 === 1,
      demo: true,
      done: true,
      turns: [],
    };
    while (s.turns.at(-1)?.phase !== 5) s.turns.push(scripted(s));
    return { ...s, visitor: "classic" };
  });
  await db.insert(d).values(rows).onConflictDoNothing();
}
async function totals(id: string) {
  const rows = await db
    .select({ choice: v.choice, n: count() })
    .from(v)
    .where(eq(v.id, id))
    .groupBy(v.choice);
  const result = [0, 0, 0, 0];
  for (const row of rows) result[row.choice] = row.n;
  return Response.json(result);
}
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams,
    id = params.get("id");
  if (id && idOk(id)) return totals(id);
  const list = () =>
    db
      .select({
        id: d.id,
        topic: d.topic,
        chaos: d.chaos,
        demo: d.demo,
        views: d.views,
      })
      .from(d)
      .where(eq(d.done, true))
      .orderBy(desc(d.views), desc(d.created), d.id)
      .limit(30);
  let data = await list();
  if (!data.length) {
    await seed();
    data = await list();
  }
  return Response.json(data);
}
function stream(turn: Turn) {
  const enc = new TextEncoder();
  return new Response(
    new ReadableStream({
      async start(c) {
        try {
          for (const chunk of turn.text.match(/(?:\S+\s*){1,3}/g) || []) {
            c.enqueue(enc.encode(`data: ${JSON.stringify({ chunk })}\n\n`));
            await new Promise((r) => setTimeout(r, 12));
          }
          c.enqueue(enc.encode(`data: ${JSON.stringify({ turn })}\n\n`));
          c.close();
        } catch {
          /* disconnected; turn is cached */
        }
      },
    }),
    {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    },
  );
}
export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail("Expected JSON");
  const payload = await req.json().catch(() => null);
  if (!payload) return fail("Invalid request");
  const { action, id, order, choice, voter, index } = payload;
  if (action === "start") {
    const topic =
      typeof payload.topic === "string"
        ? payload.topic.normalize("NFKC").replace(/\s+/g, " ").trim()
        : "";
    if (topic.length < 4 || topic.length > 180)
      return fail("Enter a debate question between 4 and 180 characters.");
    if (
      /\b(kill|murder|exterminate|rape|genocide|suicide|bombs?|explosives?|poison|ethnic cleansing|white supremacy|inferior race|terrorist attack|self.harm|racial superiority|mass shooting|hate (all|the)|how to (hurt|harm|attack))\b|(?:women|men|jews|muslims|immigrants|blacks|asians|gays|disabled people).{0,25}(?:inferior|vermin|subhuman|deserve to die|deported|evil)/i.test(
        topic,
      )
    )
      return fail(
        "This topic may promote hate or dangerous acts. Please rephrase it as a safe, respectful question.",
      );
    if (
      !Array.isArray(order) ||
      order.length !== 4 ||
      order.some((n) => !Number.isInteger(n) || n < 0 || n > 3)
    )
      return fail("Invalid panel");
    const ip =
      req.headers.get("x-nf-client-connection-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0] ||
      "local";
    const visitor = createHash("sha256").update(ip).digest("hex");
    const row = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${visitor}))`);
      const [recent] = await tx
        .select({ n: count() })
        .from(d)
        .where(
          and(
            eq(d.visitor, visitor),
            gt(d.created, new Date(Date.now() - 3600000)),
          ),
        );
      if (recent.n >= (demo ? 30 : 3)) return "visitor";
      if (!demo) {
        // Protects the free quotas of the AI providers from too many debates.
        const [today] = await tx
          .select({ n: count() })
          .from(d)
          .where(
            and(
              eq(d.demo, false),
              gt(d.created, new Date(Date.now() - 86400000)),
            ),
          );
        if (today.n >= maxLivePerDay) return "day";
      }
      return (
        await tx
          .insert(d)
          .values({
            id: randomUUID(),
            topic,
            order: resolveOrder(order, live),
            chaos: !!payload.chaos,
            demo,
            visitor,
          })
          .returning(fields)
      )[0];
    });
    if (row === "visitor")
      return fail(
        "Hourly debate limit reached. Watch a replay or try again later.",
        429,
      );
    if (row === "day")
      return fail(
        "Today's live debates are full. Watch a replay from the gallery, or try again tomorrow.",
        429,
      );
    return Response.json(row);
  }
  if (typeof id !== "string" || !idOk(id)) return fail("Invalid debate");
  if (action === "vote") {
    if (
      !Number.isInteger(choice) ||
      choice < 0 ||
      choice > 3 ||
      typeof voter !== "string" ||
      !idOk(voter)
    )
      return fail("Invalid vote");
    await db
      .insert(v)
      .values({ id, voter, choice })
      .onConflictDoUpdate({ target: [v.id, v.voter], set: { choice } });
    return totals(id);
  }
  if (action === "open") {
    const [row] = await db
      .update(d)
      .set({ views: sql`${d.views}+1` })
      .where(eq(d.id, id))
      .returning(fields);
    return row ? Response.json(row) : fail("Debate not found.", 404);
  }
  if (action !== "next" || !Number.isInteger(index) || index < 0)
    return fail("Invalid turn");
  const [row] = await db
    .update(d)
    .set({ busyUntil: sql`now()+interval '15 seconds'` })
    .where(
      and(
        eq(d.id, id),
        eq(d.done, false),
        lt(d.busyUntil, sql`now()`),
        sql`jsonb_array_length(${d.turns})=${index}`,
      ),
    )
    .returning(fields);
  if (!row) {
    const [cached] = await db
      .select({ turns: d.turns })
      .from(d)
      .where(eq(d.id, id));
    return cached?.turns[index]
      ? stream(cached.turns[index])
      : fail("Waiting for speaker", 409);
  }
  const turn = await direct(row);
  await db
    .update(d)
    .set({
      turns: [...row.turns, turn],
      done: turn.phase === 5,
      busyUntil: sql`now()`,
    })
    .where(and(eq(d.id, id), sql`jsonb_array_length(${d.turns})=${index}`));
  return stream(turn);
}
