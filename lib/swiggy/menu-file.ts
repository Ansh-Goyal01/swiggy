import { z } from "zod";
import appMenu from "../../fixtures/swiggy-app.json";
import type { Menu } from "../batch/engine";
import type { Cart, Food, Result } from "./types";

const amount = z
  .number()
  .min(0)
  .max(100000)
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 0.00001);
const label = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .refine((s) => !/@|https?:|\d{8,}/i.test(s));
const meal = z
  .strictObject({
    name: label,
    veg: z.boolean(),
    price: amount,
    item: amount,
    delivery: amount,
    taxes: amount,
    discount: amount,
    total: amount,
  })
  .refine(
    (m) =>
      m.price > 0 &&
      m.item > 0 &&
      m.total > 0 &&
      Math.abs(m.item + m.delivery + m.taxes - m.discount - m.total) < 0.005,
    "Check the bill total.",
  );
// This portable format never needs order, account, address or transaction identifiers.
export const menuFile = z
  .strictObject({
    source: z.enum(["Swiggy app", "Swiggy Food MCP"]),
    date: z.iso.date(),
    restaurant: label,
    rating: z.number().min(0).max(5).optional(),
    dishes: z.array(meal).length(3),
  })
  .refine(
    (m) => new Set(m.dishes.map((d) => d.name.toLowerCase())).size === 3,
    "Use three different dishes.",
  );
export type MenuFile = z.infer<typeof menuFile>;
export function exportLiveMenu(menu: Menu, carts: Record<string, Cart>) {
  return menuFile.parse({
    source: "Swiggy Food MCP",
    date: new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" }),
    restaurant: menu.restaurant.name,
    rating: menu.restaurant.rating,
    dishes: menu.dishes.map((d) => {
      const cart = carts[d.id];
      if (!cart || cart.dish !== d.id) throw Error("Missing dish.");
      const { item, delivery, taxes, total } = cart;
      return {
        name: d.name,
        veg: d.veg,
        price: d.price,
        item,
        delivery,
        taxes,
        discount: Math.round(cart.discount * 100) / 100,
        total,
      };
    }),
  });
}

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
export function simulatedFood(
  tool: DemoTool,
  dish?: string,
  imported?: MenuFile,
): Result<Food[DemoTool]> {
  const restaurant = imported
    ? { id: "imported", name: imported.restaurant, rating: imported.rating }
    : appMenu.restaurant;
  const dishes = imported
    ? imported.dishes.map((d, i) => ({
        id: "import-" + i,
        name: d.name,
        veg: d.veg,
        price: d.price,
        description: "One regular serving.",
        total: d.total,
      }))
    : appMenu.dishes;
  const index = dish ? dishes.findIndex((d) => d.id === dish) : 0;
  const d = dishes[index];
  if (!d) throw Error("No matching dish.");
  const bill = imported?.dishes[index];
  // A multi-item cart cannot establish a single-serving bill.
  if (tool === "get_food_cart") {
    if (!bill || !imported) throw Error("Individual fees are unavailable.");
    const { item, delivery, taxes, discount, total } = bill;
    return {
      data: { dish: d.id, item, delivery, taxes, discount, total },
      source: "Imported",
      recorded: imported.date,
    };
  }
  const responses = {
    get_addresses: { areas: [appMenu.area] },
    search_restaurants: restaurant,
    get_restaurant_menu: { restaurant, dishes },
    search_menu: { id: d.id, name: d.name },
    flush_food_cart: { cleared: true },
    update_food_cart: { updated: true },
  };
  return {
    data: responses[tool],
    source: imported
      ? "Imported"
      : tool === "get_addresses" || tool === "flush_food_cart"
        ? "Simulated"
        : "Swiggy app",
    recorded: imported?.date ?? appMenu.date,
  };
}
