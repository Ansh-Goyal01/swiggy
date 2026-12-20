import {
  demoTools,
  simulatedFood,
  type DemoTool,
  type MenuFile,
} from "./menu-file";
export { demoTools } from "./menu-file";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import type { FoodTool, Food, Result } from "./types";
const folder = path.join(process.cwd(), "fixtures", "local");
export function isDemo(tool: FoodTool): tool is DemoTool {
  return (demoTools as readonly string[]).includes(tool);
}
function file(tool: DemoTool, dish?: string) {
  const suffix =
    dish && ["get_food_cart", "search_menu", "update_food_cart"].includes(tool)
      ? "-" + encodeURIComponent(dish)
      : "";
  return path.join(folder, tool + suffix + ".json");
}
export async function record(
  tool: DemoTool,
  data: Food[DemoTool],
  dish?: string,
) {
  await mkdir(folder, { recursive: true });
  await writeFile(
    file(tool, dish),
    JSON.stringify(
      {
        source: "Replay",
        data,
        recorded: new Date().toISOString().slice(0, 10),
      },
      null,
      2,
    ),
  );
}
export async function replay(
  tool: DemoTool,
  dish?: string,
  imported?: MenuFile,
): Promise<Result<Food[DemoTool]>> {
  await new Promise((r) => setTimeout(r, 300 + Math.random() * 400));
  if (imported) return simulatedFood(tool, dish, imported);
  try {
    return JSON.parse(await readFile(file(tool, dish), "utf-8"));
  } catch {}
  return simulatedFood(tool, dish);
}
