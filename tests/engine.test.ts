import { describe, expect, it } from "vitest";
import { defaults, contribution, threshold, money } from "../lib/economics";
import { Batch } from "../lib/batch/engine";
import { crowd, scenarios } from "../lib/batch/simulator";
import { execute } from "../lib/batch/tools";
import { canPlace, checkCart, menuDishes, safeArea } from "../lib/swiggy/scrub";
describe("drop economics", () => {
  it("preserves paise on bills, savings and discounts", () => {
    expect(money(119)).toBe("₹119");
    expect(money(149.5 - 119)).toBe("₹30.50");
    expect(money(-0.75)).toBe("−₹0.75");
    expect(money(-0.0000001)).toBe("₹0");
  });
  it("computes break-even and the buffered targets", () => {
    expect(threshold({ ...defaults, buffer: 0 })).toBe(15);
    expect(threshold()).toBe(20);
    expect(threshold({ ...defaults, variable: 104 })).toBe(25);
    expect(threshold({ ...defaults, variable: 119 })).toBe(Infinity);
    expect([15, 20, 25, 30].map((n) => contribution(n))).toEqual([
      0, 100, 200, 300,
    ]);
  });
});
describe("evening", () => {
  it("charges once, rejects late holds and scans a single time", () => {
    const b = new Batch();
    expect(b.join("student", "whopper").position).toBe(12);
    expect(() => b.join("student", "whopper")).toThrow();
    b.advance(100);
    expect(b.count).toBe(20);
    expect(b.state).toBe("open");
    b.advance(120);
    expect(b.state).toBe("confirmed");
    expect(b.holds.every((h) => h.paid)).toBe(true);
    expect(() => b.join("late", "whopper")).toThrow();
    const token = b.view().qrToken!;
    expect(() => b.verify(token)).toThrow();
    b.advance(210);
    expect(() => b.verify("invalid")).toThrow();
    expect(b.verify(token).bag).toBe(14);
    expect(() => b.verify(token)).toThrow();
    b.advance(216);
    expect(b.state).toBe("delivered");
    expect(b.view().onTime).toBe(20);
  });
  it("releases every hold if short", () => {
    const b = new Batch("Just short");
    b.join("student", "double-patty");
    b.advance(120);
    expect(b.state).toBe("released");
    expect(b.count).toBe(17);
    expect(b.holds.every((h) => !h.paid && !h.qrToken)).toBe(true);
    expect(() => b.join("late", "double-patty")).toThrow();
    expect(b.view().contribution).toBe(0);
  });
  it("handles late arrivals and a desk cutoff", () => {
    const b = new Batch();
    b.join("student", "whopper");
    b.advance(225);
    expect(b.view().bags[11].status).toBe("Held at desk");
    b.advance(255);
    expect(() => b.verify(b.view().qrToken!)).toThrow();
  });
  it("replays the seeded rush and never exceeds capacity", () => {
    expect(crowd(90, scenarios[2]) + 1).toBe(14);
    expect(crowd(118, scenarios[2]) + 1).toBe(21);
    for (const scenario of scenarios) {
      const b = new Batch(scenario);
      b.join("student", "double-patty");
      for (let m = 0; m <= 120; m++) {
        b.advance(m);
        expect(b.count).toBe(crowd(m, scenario) + 1);
      }
    }
  });
  it("supports the same five steps through tools", () => {
    const b = new Batch(),
      batchId = b.id;
    expect(execute(b, "list_batches", { gateId: b.gateId })).toMatchObject({
      batches: [{ count: 11 }],
    });
    execute(b, "join_batch", {
      batchId,
      dishId: "whopper",
      studentId: "student",
    });
    expect(execute(b, "batch_status", { batchId })).toMatchObject({
      count: 12,
    });
    execute(b, "decide_batch", { batchId }, true);
    expect(
      execute(b, "verify_pickup", { batchId, qrToken: b.view().qrToken }, true),
    ).toHaveProperty("bag", 14);
  });
});
describe("Food boundaries", () => {
  const cart = {
    restaurant: { id: "r" },
    items: [{ menu_item_id: "d", quantity: 1 }],
    pricing: {
      item_total: 129,
      delivery_charge: 10,
      taxes_and_charges: 10,
      to_pay: 149,
    },
  };
  it("requires exactly the reviewed meal, price and confirmation", () => {
    const c = checkCart(cart, "d", "r"),
      a = { dishId: "d", total: 149, code: "PLACE" };
    expect(canPlace(c, a)).toBe(true);
    expect(canPlace(c, { ...a, code: "place" })).toBe(false);
    expect(canPlace(c, { ...a, total: 148 })).toBe(false);
    expect(canPlace({ ...c, total: 1000 }, { ...a, total: 1000 })).toBe(false);
    expect(() =>
      checkCart({ ...cart, items: cart.items.concat(cart.items) }, "d", "r"),
    ).toThrow();
    expect(() => checkCart(cart, "other", "r")).toThrow();
  });
  it("keeps only area and public menu fields", () => {
    expect(safeArea("Room 99, Sector 62, gate")).toBe("Sector 62");
    expect(safeArea("Room 99")).toBe("Saved area");
    const m = menuDishes([
      {
        items: [
          {
            id: "1",
            name: "Rice",
            price: 15,
            isVeg: true,
            phone: "private",
            imageUrl: "https://example.com/test",
          },
        ],
      },
    ]);
    expect(m[0]).not.toHaveProperty("phone");
    expect(m[0].imageUrl).toBeUndefined();
  });
});
