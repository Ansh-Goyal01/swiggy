import { menuFile } from "@/lib/swiggy/menu-file";
import { z } from "zod";
import { session, configured } from "@/lib/session";
import { room } from "@/lib/batch/store";
import type { Food, FoodTool } from "@/lib/swiggy/types";
import { demoTools, isDemo, replay, record } from "@/lib/swiggy/replay";
import { callSwiggy } from "@/lib/swiggy/client";
import { safeArea, menuDishes, checkCart, canPlace } from "@/lib/swiggy/scrub";
const tools = z.enum([
  ...demoTools,
  "get_payment_options",
  "place_food_order",
  "track_food_order",
  "get_food_orders",
  "check_payment_status",
  "confirm_order",
]);
const input = z.object({
  live: z.boolean(),
  index: z.int().min(0).max(9).optional(),
  dishId: z.string().max(100).optional(),
  consent: z.boolean().optional(),
  method: z.enum(["cash", "upi"]).optional(),
  code: z.string().optional(),
  total: z.number().optional(),
  record: z.boolean().optional(),
  imported: menuFile.optional(),
});
const reject = (
  error = "Swiggy is unavailable. Please check your cart in Swiggy.",
  status = 400,
) => Response.json({ error }, { status });
export async function POST(
  req: Request,
  { params }: { params: Promise<{ tool: string }> },
) {
  const s = await session();
  if (!s.id) return reject("Session expired.", 401);
  const key = tools.safeParse((await params).tool),
    body = input.safeParse(await req.json().catch(() => null));
  if (!key.success || !body.success) return reject();
  const tool = key.data,
    a = body.data,
    r = room(s.id);
  if (!a.live) {
    if (!isDemo(tool)) return reject("Replay cannot place orders.", 403);
    try {
      const response = await replay(tool, a.dishId, a.imported);
      if (tool === "get_restaurant_menu")
        r.menu = response.data as Food["get_restaurant_menu"];
      return Response.json(response);
    } catch {
      return reject("This dish has no recorded cart. Select a different meal.");
    }
  }
  if (!configured() || !s.access || !s.expires || s.expires < Date.now())
    return reject("Live sign-in required.", 403);
  if (!isDemo(tool) && process.env.ALLOW_REAL_ORDERS !== "true")
    return reject("Orders are disabled.", 403);
  if (r.mutating) return reject("Another request is processing.", 409);
  r.mutating = true;
  let submitted = false;
  const checks: { tool: FoodTool; elapsed: number; error?: boolean }[] = [];
  const call = async (name: FoodTool, args: Record<string, unknown> = {}) => {
    if (name === "place_food_order" || name === "confirm_order")
      submitted = true;
    const t = performance.now();
    let error = false;
    try {
      return await callSwiggy(s.access!, name, args);
    } catch (e) {
      error = true;
      throw e;
    } finally {
      if (name !== tool)
        checks.push({
          tool: name,
          elapsed: Math.round(performance.now() - t),
          error,
        });
    }
  };
  const addressId = r.address,
    restaurantId = r.restaurant?.id,
    restaurantName = r.restaurant?.name;
  const readCart = async () => {
    const x = await call("get_food_cart", { addressId, restaurantName });
    return checkCart(x.data ?? x, r.choice!, restaurantId!);
  };
  const payment = async () => {
    const x = await call("get_payment_options", { addressId });
    return {
      cash: x.cod?.available === true,
      upi: !!(x.platforms?.desktop?.methods ?? x.allMethods)?.some(
        (m: { kind?: string; enabled?: boolean }) =>
          m.kind === "qr" && m.enabled !== false,
      ),
    };
  };
  async function run(): Promise<Food[FoodTool]> {
    switch (tool) {
      case "get_addresses": {
        const list = z
          .array(z.object({ id: z.string(), addressLine: z.string() }))
          .min(1)
          .parse((await call(tool)).addresses);
        r.addresses = list.map((x) => x.id);
        r.address = undefined;
        r.cart = undefined;
        r.menu = undefined;
        r.restaurant = undefined;
        return { areas: list.map((x) => safeArea(x.addressLine)) };
      }
      case "search_restaurants": {
        const id = r.addresses?.[a.index ?? 0];
        if (!id) throw Error();
        r.address = id;
        const data = await call(tool, { addressId: id, query: "biryani" });
        const result = z
          .array(
            z.object({
              name: z.string(),
              id: z.string().optional(),
              availabilityStatus: z.string().optional(),
              avgRating: z.number().optional(),
            }),
          )
          .parse(data.restaurants)
          .find((v) => v.id && v.availabilityStatus === "OPEN");
        if (!result?.id) throw Error();
        return (r.restaurant = {
          name: result.name,
          id: result.id,
          rating: result.avgRating,
        });
      }
      case "get_restaurant_menu": {
        if (!r.restaurant || !addressId) throw Error();
        const data = await call(tool, { restaurantId, addressId });
        return (r.menu = {
          restaurant: r.restaurant,
          dishes: menuDishes(data.categories),
        });
      }
      case "search_menu": {
        const d = r.menu?.dishes.find((d) => d.id === a.dishId);
        if (!d || !addressId || !restaurantId) throw Error();
        const result = await call(tool, {
          addressId,
          query: d.name,
          restaurantIdOfAddedItem: restaurantId,
        });
        const match = result.items?.find(
          (i: { menu_item_id: string }) => i.menu_item_id === d.id,
        );
        if (
          !match ||
          match.inStock === 0 ||
          match.hasVariants ||
          match.addons?.some((i: { minAddons: number }) => i.minAddons > 0)
        )
          throw Error();
        r.choice = d.id;
        r.cart = undefined;
        r.clearFor = undefined;
        return { id: d.id, name: d.name };
      }
      case "flush_food_cart": {
        if (!a.consent || !r.choice || a.dishId !== r.choice || r.locked)
          throw Error();
        await call(tool);
        r.clearFor = r.choice;
        return { cleared: true };
      }
      case "update_food_cart": {
        if (
          !a.consent ||
          !r.choice ||
          r.clearFor !== a.dishId ||
          a.dishId !== r.choice ||
          r.locked
        )
          throw Error();
        r.clearFor = undefined;
        await call(tool, {
          addressId,
          restaurantId,
          restaurantName,
          cartItems: [{ menu_item_id: r.choice, quantity: 1 }],
        });
        return { updated: true };
      }
      case "get_food_cart": {
        if (!r.choice || !addressId || !restaurantId) throw Error();
        return (r.cart = await readCart());
      }
      case "get_payment_options":
        return payment();
      case "place_food_order": {
        if (
          s.attempted ||
          r.locked ||
          !r.cart ||
          !a.method ||
          !canPlace(r.cart, a) ||
          !addressId ||
          !restaurantId
        )
          throw Error();
        const options = await payment();
        if (!options[a.method] || !canPlace(await readCart(), a)) throw Error();
        r.locked = true;
        s.attempted = true;
        await s.save();
        const order = await call(tool, {
          addressId,
          ...(a.method === "cash"
            ? { paymentMethod: "Cash" }
            : { paymentMethod: "UPI", generateUPIQR: true }),
        });
        r.orderId = order.orderId;
        r.paas = order.paasId;
        r.paymentContext = {
          orderId: order.orderId,
          addressId: order.addressId ?? addressId,
          cartId: order.cartId ?? undefined,
          lat: order.lat,
          lng: order.lng,
        };
        const qr =
          typeof order.bridgeUrl === "string" &&
          /^https:\/\/([\w-]+\.)*swiggy\.com\//.test(order.bridgeUrl)
            ? order.bridgeUrl
            : undefined;
        if (order.normalizedStatus === "success")
          return {
            status:
              "Swiggy order placed successfully. Pay in the app before arrival or on delivery.",
          };
        if (order.normalizedStatus !== "pending" || !r.paas || !qr)
          throw Error();
        return { status: "Complete your payment with Swiggy.", qr };
      }
      case "track_food_order":
      case "get_food_orders": {
        if (!r.locked) throw Error();
        if (!r.orderId) {
          const list = await call("get_food_orders", {
            addressId,
            activeOnly: true,
          });
          return {
            status: list.orders?.length
              ? "Active orders found. Verify in Swiggy."
              : "No active orders found. Check Swiggy before ordering.",
          };
        }
        const data = await call("track_food_order", { orderId: r.orderId });
        return {
          status: String(
            data.orders?.[0]?.orderStatus || "Check Swiggy for updates.",
          ),
        };
      }
      case "check_payment_status": {
        if (!r.paas) throw Error();
        const x = await call(tool, { ...r.paymentContext, paasId: r.paas });
        r.confirmable = x.isTerminalSuccess === true && !x.confirmed;
        return {
          status: String(x.status),
          success: !!x.isTerminalSuccess,
          confirmed: !!x.confirmed,
        };
      }
      case "confirm_order": {
        if (!r.confirmable || r.confirmedAttempt || !r.orderId || !addressId)
          throw Error();
        r.confirmedAttempt = true;
        const x = await call(tool, { ...r.paymentContext });
        return { status: String(x.orderStatus || x.result) };
      }
    }
  }
  try {
    const data = await run();
    if (
      isDemo(tool) &&
      a.record &&
      process.env.NODE_ENV === "development" &&
      req.headers.get("host")?.startsWith("localhost:")
    ) {
      await record(tool, data as Food[typeof tool], a.dishId);
    }
    return Response.json({ data, source: "Live", checks });
  } catch {
    if (submitted) {
      const lookup = await call("get_food_orders", {
        addressId,
        activeOnly: true,
      }).catch(() => null);
      return Response.json(
        {
          checks,
          error: lookup?.orders?.length
            ? "An active order exists. Check Swiggy. No retry was made."
            : "Order status uncertain. Check Swiggy. No retry was made.",
        },
        { status: 409 },
      );
    }
    return Response.json(
      { checks, error: "Live call failed. Check your Swiggy cart." },
      { status: 400 },
    );
  } finally {
    r.mutating = false;
  }
}
