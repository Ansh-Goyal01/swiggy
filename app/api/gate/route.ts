import { configured, dev, matches, session } from "@/lib/session";
const attempts = new Map<string, number[]>();
export async function POST(req: Request) {
  const key = req.headers.get("x-forwarded-for")?.split(",").at(-1) ?? "local";
  const now = Date.now(),
    recent = (attempts.get(key) || []).filter((t) => now - t < 60000);
  if (recent.length >= 8)
    return Response.json(
      { error: "Too many tries. Wait a minute." },
      { status: 429 },
    );
  const body = await req.json().catch(() => null);
  if (
    !dev &&
    (!configured() ||
      typeof body?.code !== "string" ||
      !matches(body.code, process.env.DEMO_PASSCODE))
  ) {
    if (attempts.size > 5000) attempts.clear();
    attempts.set(key, [...recent, now]);
    return Response.json(
      {
        error: configured()
          ? "Check your passcode and try again."
          : "Configure the demo with pnpm run setup first.",
      },
      { status: 401 },
    );
  }
  attempts.delete(key);
  const s = await session();
  s.id ??= crypto.randomUUID();
  await s.save();
  return Response.json({ ok: true });
}
