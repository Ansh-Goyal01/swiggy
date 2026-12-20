import { it, expect } from "vitest";
import { menuWeek, tonight } from "../lib/campus";
import { iso, drop, cutoff } from "../lib/batch/clock";
import { Batch } from "../lib/batch/engine";
import {
  menuFile,
  exportLiveMenu,
  simulatedFood,
} from "../lib/swiggy/menu-file";
import sample from "../fixtures/sample.json";
import type { Cart } from "../lib/swiggy/types";
it("uses the Sunday meal for the demo date", () => {
  expect(iso(0).startsWith("2026-12-" + tonight.date + "T")).toBe(true);
  expect(menuWeek.map((m) => m.date)).toEqual([14, 15, 16, 17, 18, 19, 20]);
  expect(tonight.dinner).toContain("Aloo masala dry, urad sabut dal");
});
it("stops at the decision for a failed drop even when skipping to pickup", () => {
  const b = new Batch("Just short");
  b.join("student", "whopper");
  b.advance(drop);
  expect(b.minute).toBe(cutoff);
  expect(b.state).toBe("released");
});
const carts = Object.fromEntries(
  sample.dishes.map((d) => [
    d.id,
    {
      dish: d.id,
      item: d.price,
      delivery: 10,
      taxes: 10,
      discount: 0,
      total: d.total,
    },
  ]),
) as Record<string, Cart>;
it("keeps exports free of identifiers and matches the three carts after import", () => {
  const result = exportLiveMenu(sample, carts);
  expect(JSON.stringify(result)).not.toContain('"id":');
  expect(result.dishes).toHaveLength(3);
  expect(simulatedFood("get_food_cart", "import-2", result)).toMatchObject({
    source: "Imported",
    data: { total: 139 },
  });
  expect(() => simulatedFood("get_food_cart", "unknown", result)).toThrow();
});
it("rejects partial or inconsistent files and unexpected personal fields", () => {
  const valid = exportLiveMenu(sample, carts);
  for (const candidate of [
    { ...valid, phone: "private" },
    { ...valid, dishes: valid.dishes.slice(0, 2) },
    { ...valid, dishes: valid.dishes.map((d) => ({ ...d, total: 1 })) },
    {
      ...valid,
      dishes: valid.dishes.map((d) => ({ ...d, address: "private" })),
    },
  ]) {
    expect(menuFile.safeParse(candidate).success).toBe(false);
  }
});

it("keeps app item prices distinct from a delivered total", () => {
  const menu = simulatedFood("get_restaurant_menu");
  expect(menu).toMatchObject({
    source: "Swiggy app",
    recorded: "2026-12-20",
    data: {
      restaurant: { name: "Burger King" },
      dishes: [{ price: 199 }, { price: 179 }, { price: 79 }],
    },
  });
  expect(JSON.stringify(menu)).not.toContain('"total"');
  for (const dish of ["whopper", "tacos", "double-patty"]) {
    expect(() => simulatedFood("get_food_cart", dish)).toThrow(
      "Individual fees",
    );
  }
});
