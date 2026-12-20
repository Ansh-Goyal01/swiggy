import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "../app/api/swiggy/[tool]/route";
import { room } from "../lib/batch/store";
import { callSwiggy } from "../lib/swiggy/client";
import { session } from "../lib/session";

vi.mock("../lib/session", () => ({ session: vi.fn(), configured: () => true }));
vi.mock("../lib/swiggy/client", () => ({ callSwiggy: vi.fn() }));
const food = vi.mocked(callSwiggy);
const approval = { dishId: "meal", total: 149, code: "PLACE", method: "cash" };
const data = {
  restaurant: { id: "restaurant" },
  items: [{ menu_item_id: "meal", quantity: 1 }],
  pricing: {
    item_total: 129,
    delivery_charge: 10,
    taxes_and_charges: 10,
    to_pay: 149,
  },
};
const run = (tool: string, args: object = {}) =>
  POST(
    new Request("http://localhost/api/swiggy/" + tool, {
      method: "POST",
      body: JSON.stringify({ live: true, ...args }),
    }),
    { params: Promise.resolve({ tool }) },
  );
beforeEach(() => {
  vi.stubEnv("ALLOW_REAL_ORDERS", "true");
  const id = crypto.randomUUID();
  vi.mocked(session).mockResolvedValue({
    id,
    access: "test-only",
    expires: Date.now() + 60000,
    save: vi.fn(),
    destroy: vi.fn(),
    updateConfig: vi.fn(),
  });
  Object.assign(room(id), {
    choice: "meal",
    address: "private-address",
    restaurant: { id: "restaurant", name: "Kitchen" },
    cart: { dish: "meal", total: 149 },
  });
  food.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

it("exposes an area but no address ID, room or phone number", async () => {
  food.mockResolvedValueOnce({
    addresses: [
      {
        id: "private",
        addressLine: "Room 17, Sector 62",
        phoneNumber: "private-number",
      },
    ],
  });
  const result = await (await run("get_addresses")).json();
  expect(result.data).toEqual({ areas: ["Sector 62"] });
});
it("never clears a live cart without consent", async () => {
  expect((await run("flush_food_cart", { dishId: "meal" })).status).toBe(400);
  expect(food).not.toHaveBeenCalled();
});
it("rejects a changed total before attempting placement", async () => {
  food
    .mockResolvedValueOnce({ cod: { available: true } })
    .mockResolvedValueOnce({
      data: { ...data, pricing: { ...data.pricing, to_pay: 150 } },
    });
  expect((await run("place_food_order", approval)).status).toBe(400);
  expect(food.mock.calls.map((c) => c[1])).toEqual([
    "get_payment_options",
    "get_food_cart",
  ]);
});
it("reads order history after an uncertain response and never resubmits", async () => {
  food
    .mockResolvedValueOnce({ cod: { available: true } })
    .mockResolvedValueOnce({ data })
    .mockRejectedValueOnce(Error("timeout"))
    .mockResolvedValue({ orders: [] });
  expect((await run("place_food_order", approval)).status).toBe(409);
  expect(food.mock.calls.map((c) => c[1])).toEqual([
    "get_payment_options",
    "get_food_cart",
    "place_food_order",
    "get_food_orders",
  ]);
  await run("place_food_order", approval);
  expect(
    food.mock.calls.filter((c) => c[1] === "place_food_order"),
  ).toHaveLength(1);
});
it("keeps reconciliation references off the browser and confirms UPI only once", async () => {
  food
    .mockResolvedValueOnce({
      platforms: { desktop: { methods: [{ kind: "qr", enabled: true }] } },
    })
    .mockResolvedValueOnce({ data })
    .mockResolvedValueOnce({
      normalizedStatus: "pending",
      orderId: "private-order",
      paasId: "private-reference",
      bridgeUrl: "https://www.swiggy.com/payment",
      lat: 12,
      lng: 77,
      cartId: "private-cart",
    })
    .mockResolvedValueOnce({ isTerminalSuccess: true, status: "success" })
    .mockResolvedValueOnce({ result: "success" });
  const placed = await run("place_food_order", { ...approval, method: "upi" });
  expect(placed.status).toBe(200);
  expect(await placed.text()).not.toContain("private");
  expect((await run("confirm_order")).ok).toBe(false);
  expect((await run("check_payment_status")).ok).toBe(true);
  expect(food.mock.calls[3][2]).toMatchObject({
    orderId: "private-order",
    paasId: "private-reference",
    lat: 12,
    lng: 77,
  });
  expect((await run("confirm_order")).ok).toBe(true);
  await run("confirm_order");
  expect(food.mock.calls.filter((c) => c[1] === "confirm_order")).toHaveLength(
    1,
  );
});
