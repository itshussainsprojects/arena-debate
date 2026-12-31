import { db } from "@/db";
import { sql } from "drizzle-orm";
import { demo, live, probe, serviceNames } from "@/lib/providers";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const providers = serviceNames.map((name, i) => ({
    name,
    configured: live[i],
  }));
  const mode = demo ? "demo" : "live";
  // /api/health?probe=1 sends one tiny message to every provider.
  // Works on your own computer (npm run dev). On a public site it works only
  // while you set ARENA_PROBE=1, so remove that variable after testing.
  const wantsProbe =
    new URL(req.url).searchParams.has("probe") &&
    (process.env.NODE_ENV !== "production" || process.env.ARENA_PROBE === "1");
  const tested = wantsProbe ? { probe: await probe() } : {};
  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true, mode, providers, ...tested });
  } catch {
    return Response.json(
      { ok: false, mode, providers, ...tested },
      { status: 500 },
    );
  }
}
