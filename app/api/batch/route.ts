import { session } from "@/lib/session";
import { room } from "@/lib/batch/store";
import { Batch } from "@/lib/batch/engine";
import { scenarios } from "@/lib/batch/simulator";
import { schemas, execute } from "@/lib/batch/tools";
import { z } from "zod";
const request = z.object({
  tool: z.enum(Object.keys(schemas) as (keyof typeof schemas)[]),
  scenario: z.enum(scenarios),
  minute: z.int().min(0).max(255),
  dishId: z.string().optional(),
  qrToken: z.string().optional(),
});
export async function POST(req: Request) {
  const s = await session();
  if (!s.id) return new Response(null, { status: 401 });
  const r = room(s.id);
  const body = request.safeParse(await req.json().catch(() => null));
  if (!body.success)
    return Response.json({ error: "Invalid request." }, { status: 400 });
  const { tool, scenario, minute, dishId, qrToken } = body.data;
  if (tool === "list_batches") r.batch = new Batch(scenario, r.menu);
  const b = r.batch;
  if (!b || b.scenario !== scenario)
    return Response.json(
      { error: "This evening expired. Restart the demo." },
      { status: 409 },
    );
  try {
    b.advance(minute);
    execute(b, tool, {
      gateId: b.gateId,
      batchId: b.id,
      dishId,
      studentId: "student",
      qrToken,
    });
    return Response.json(b.view());
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Try again." },
      { status: 400 },
    );
  }
}
