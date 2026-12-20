// Only the standalone HTML build uses this module. No API requests or cookies.
import { Batch, type Menu } from "@/lib/batch/engine";
import { execute, type Tool } from "@/lib/batch/tools";
import type { Scenario } from "@/lib/batch/simulator";
import {
  demoTools,
  simulatedFood,
  type DemoTool,
  type MenuFile,
} from "@/lib/swiggy/menu-file";
export const offline = true;
export const home = "#home";
export const replayStart = "#evening";
let batch: Batch, menu: Menu | undefined;
type Args = {
  tool: Tool;
  minute: number;
  scenario: Scenario;
  dishId?: string;
  qrToken?: string;
  imported?: MenuFile;
};
export async function send(path: string, args: Args) {
  if (path === "/api/batch") {
    if (args.tool === "list_batches") batch = new Batch(args.scenario, menu);
    batch.advance(args.minute);
    execute(batch, args.tool, {
      gateId: batch.gateId,
      batchId: batch.id,
      studentId: "student",
      dishId: args.dishId,
      qrToken: args.qrToken,
    });
    return Response.json(batch.view());
  }
  const tool = path.split("/").pop() as DemoTool;
  if (!demoTools.includes(tool))
    throw Error("Live ordering is disabled in the offline demo.");
  await new Promise((resolve) => setTimeout(resolve, 220));
  const result = simulatedFood(tool, args.dishId, args.imported);
  if (tool === "get_restaurant_menu") menu = result.data as Menu;
  return Response.json(result);
}
