import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "../app/api/swiggy/[tool]/route";
import { room } from "../lib/batch/store";
import { callSwiggy } from "../lib/swiggy/client";
import { session } from "../lib/session";

vi.mock("../lib/session", () => ({ session: vi.fn(), configured: () => true }));
vi.mock("../lib/swiggy/client", () => ({ callSwiggy: vi.fn() }));
const food = vi.mocked(callSwiggy);
const quote = crypto.randomUUID();
const approval = {
  reviewed: true,
  quote,
  dishId: "meal",
  total: 149,
  code: "PLACE",
  method: "cash",
};
const addressId = "private-address";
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
      headers: { host: "localhost:3000", origin: "http://localhost:3000" },
      body: JSON.stringify({ live: true, ...args }),
    }),
    { params: Promise.resolve({ tool }) },
  );
beforeEach(() => {
  vi.stubEnv("ALLOW_REAL_ORDERS", "true");
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv(
    "SWIGGY_REDIRECT_URI",
    "http://localhost:3000/api/auth/swiggy/callback",
  );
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
    cart: {
      dish: "meal",
      total: 149,
      delivery: 10,
      taxes: 10,
      item: 129,
      discount: 0,
    },
    quote,
    quoteUntil: Date.now() + 60000,
    addresses: [addressId, "private-second"],
  });
  food.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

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
    .mockResolvedValueOnce({ cod: { available: true, id: "Cash" } })
    .mockResolvedValueOnce({
      addressId,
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
    .mockResolvedValueOnce({ cod: { available: true, id: "Cash" } })
    .mockResolvedValueOnce({ addressId, data })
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
  vi.useFakeTimers();
  food
    .mockResolvedValueOnce({
      platforms: { desktop: { methods: [{ kind: "qr", enabled: true }] } },
    })
    .mockResolvedValueOnce({ addressId, data })
    .mockResolvedValueOnce({
      addressId,
      normalizedStatus: "pending",
      orderId: "private-order",
      paasId: "private-reference",
      bridgeUrl: "https://www.swiggy.com/payment",
      lat: 12,
      lng: 77,
      cartId: "private-cart",
    })
    .mockResolvedValueOnce({
      paasId: "private-reference",
      isTerminalSuccess: true,
      status: "success",
    })
    .mockResolvedValueOnce({ result: "success" });
  const placed = await run("place_food_order", { ...approval, method: "upi" });
  expect(placed.status).toBe(200);
  expect(await placed.text()).not.toContain("private");
  expect((await run("confirm_order")).ok).toBe(false);
  expect((await run("check_payment_status")).ok).toBe(false);
  vi.advanceTimersByTime(5100);
  expect((await run("check_payment_status")).ok).toBe(true);
  expect((await run("check_payment_status")).ok).toBe(false);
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

it("blocks hosted checkout even if the environment flag was enabled", async () => {
  vi.stubEnv("VERCEL", "1");
  expect((await run("place_food_order", approval)).status).toBe(403);
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("ALLOW_REAL_ORDERS", "false");
  expect((await run("get_payment_options", { quote })).status).toBe(403);
  expect(food).not.toHaveBeenCalled();
});

it("requires an explicit address review, matching quote, typed confirmation and unambiguous address", async () => {
  for (const change of [
    { code: "" },
    { reviewed: false },
    { quote: crypto.randomUUID() },
  ]) {
    expect((await run("place_food_order", { ...approval, ...change })).ok).toBe(
      false,
    );
  }
  room((await session()).id!).ambiguousAddress = true;
  expect((await run("place_food_order", approval)).ok).toBe(false);
  expect(food).not.toHaveBeenCalled();
});
it("rejects an address switch or changed fee split even with the same total", async () => {
  for (const cart of [
    { addressId: "other", data },
    {
      addressId,
      data: {
        ...data,
        pricing: { ...data.pricing, delivery_charge: 9, taxes_and_charges: 11 },
      },
    },
  ]) {
    food
      .mockResolvedValueOnce({ cod: { available: true, id: "Cash" } })
      .mockResolvedValueOnce(cart);
    expect((await run("place_food_order", approval)).ok).toBe(false);
  }
  expect(food.mock.calls.some((c) => c[1] === "place_food_order")).toBe(false);
});
it("reads only individual Burger King bills at one outlet without authorizing checkout", async () => {
  const item = {
    name: "Original Whopper Veg",
    menu_item_id: "private-item",
    quantity: 1,
    variants: [{ name: "XL bun" }],
  };
  const restaurant = { id: "private-outlet", name: "Burger King" };
  const bill = { ...data, restaurant, items: [item] };
  const read = async (value: object) => {
    food.mockResolvedValueOnce({ addressId, data: value });
    return run("get_food_cart", { existing: true, index: 0 });
  };
  const result = await (await read(bill)).json();
  expect(result.data).toMatchObject({
    dish: "whopper",
    delivery: 10,
    taxes: 10,
    total: 149,
    selection: "XL bun",
  });
  expect(JSON.stringify(result)).not.toContain("private");
  expect((await run("place_food_order", approval)).ok).toBe(false);
  for (const change of [
    { items: [item, item] },
    { items: [{ ...item, quantity: 2 }] },
    { items: [{ ...item, name: "Other burger" }] },
    { restaurant: { ...restaurant, id: "other" } },
    { restaurant: { ...restaurant, name: "Other brand" } },
  ]) {
    expect((await read({ ...bill, ...change })).ok).toBe(false);
  }
  expect(food.mock.calls.every((c) => c[1] === "get_food_cart")).toBe(true);
});
it("browses an open matching outlet and invalidates an older bill", async () => {
  food.mockResolvedValueOnce({
    restaurants: [
      { id: "closed", name: "Burger King", availabilityStatus: "CLOSED" },
      { id: "wrong", name: "Burger", availabilityStatus: "OPEN" },
      { id: "open", name: "Burger King", availabilityStatus: "OPEN" },
    ],
  });
  const result = await (
    await run("search_restaurants", { index: 0, restaurant: "Burger King" })
  ).json();
  expect(result.data.id).toBe("open");
  expect((await run("place_food_order", approval)).ok).toBe(false);
  expect(food).toHaveBeenCalledTimes(1);
});
it("places a single reviewed cash order on a mocked server and locks further changes", async () => {
  food
    .mockResolvedValueOnce({ cod: { available: true, id: "Cash" } })
    .mockResolvedValueOnce({ addressId, data })
    .mockResolvedValueOnce({
      normalizedStatus: "success",
      orderId: "test-only",
    });
  expect((await run("place_food_order", approval)).ok).toBe(true);
  expect(food.mock.calls[2].slice(1)).toEqual([
    "place_food_order",
    { addressId, paymentMethod: "Cash" },
  ]);
  expect((await run("get_addresses")).status).toBe(409);
  expect((await run("place_food_order", approval)).ok).toBe(false);
  expect(food).toHaveBeenCalledTimes(3);
});
it("requires a new review after a quote expires", async () => {
  room((await session()).id!).quoteUntil = Date.now() - 1;
  expect((await run("place_food_order", approval)).ok).toBe(false);
  expect(food).not.toHaveBeenCalled();
});
