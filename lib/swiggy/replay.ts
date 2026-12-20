import sample from "../../fixtures/sample.json";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import type { FoodTool, Food, Result } from "./types";
const folder = path.join(process.cwd(), "fixtures", "local");
export const demoTools = [
  "get_addresses",
  "search_restaurants",
  "get_restaurant_menu",
  "search_menu",
  "flush_food_cart",
  "update_food_cart",
  "get_food_cart",
] as const;
export type DemoTool = (typeof demoTools)[number];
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
): Promise<Result<Food[DemoTool]>> {
  await new Promise((r) => setTimeout(r, 300 + Math.random() * 400));
  try {
    return JSON.parse(await readFile(file(tool, dish), "utf-8"));
  } catch {}
  const d = sample.dishes.find((d) => d.id === dish) ?? sample.dishes[0];
  if (dish && d.id !== dish) throw Error("No matching recording.");
  const replies = {
    get_addresses: { areas: [sample.area] },
    search_restaurants: sample.restaurant,
    get_restaurant_menu: {
      restaurant: sample.restaurant,
      dishes: sample.dishes,
    },
    search_menu: { id: d.id, name: d.name },
    flush_food_cart: { cleared: true },
    update_food_cart: { updated: true },
    get_food_cart: {
      dish: d.id,
      total: d.total,
      item: d.price,
      delivery: 10,
      taxes: d.total - d.price - 10,
      discount: 0,
    },
  };
  return { data: replies[tool], source: "Sample" };
}
