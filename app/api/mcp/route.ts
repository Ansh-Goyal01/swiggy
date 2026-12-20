import { createMcpHandler } from "mcp-handler";
import { schemas, execute, type Tool } from "@/lib/batch/tools";
import { Batch } from "@/lib/batch/engine";
import { matches } from "@/lib/session";
const batches = new Map<string, Batch>();
const descriptions = {
  list_batches: "List dinner offers at gate-2.",
  join_batch: "Reserve one simulated dinner per student.",
  batch_status: "Read the simulated count and minutes left.",
  decide_batch: "Advance to the cutoff and settle holds.",
  verify_pickup: "Advance to pickup and redeem a single-use bag code.",
};
async function handle(req: Request) {
  if (
    !matches(
      req.headers.get("authorization") || "",
      process.env.BATCH_MCP_TOKEN
        ? "Bearer " + process.env.BATCH_MCP_TOKEN
        : undefined,
    )
  )
    return new Response(null, { status: 401 });
  const key = req.headers.get("x-batch-session")?.slice(0, 100) || "default";
  if (!batches.has(key)) {
    if (batches.size >= 500) batches.delete(batches.keys().next().value!);
    batches.set(key, new Batch());
  }
  const b = batches.get(key)!;
  return createMcpHandler(
    (server) => {
      for (const name of Object.keys(schemas) as Tool[]) {
        server.registerTool(
          name,
          { description: descriptions[name], inputSchema: schemas[name] },
          async (args: unknown) => {
            try {
              const result = execute(b, name, args, true);
              return {
                content: [
                  { type: "text" as const, text: JSON.stringify(result) },
                ],
                structuredContent: result,
              };
            } catch (e) {
              return {
                isError: true,
                content: [
                  {
                    type: "text" as const,
                    text: e instanceof Error ? e.message : "Invalid request",
                  },
                ],
              };
            }
          },
        );
      }
    },
    { serverInfo: { name: "batch", version: "1.0.0" } },
  )(req);
}
export { handle as GET, handle as POST, handle as DELETE };
