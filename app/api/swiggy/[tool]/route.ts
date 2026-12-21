import { localCheckout } from "@/lib/swiggy/checkout";
import { menuFile } from "@/lib/swiggy/menu-file";
import { z } from "zod";
import { session, configured } from "@/lib/session";
import { room } from "@/lib/batch/store";
import type { Food, FoodTool } from "@/lib/swiggy/types";
import { demoTools, isDemo, replay, record } from "@/lib/swiggy/replay";
import { callSwiggy } from "@/lib/swiggy/client";
import {
  safeArea,
  menuDishes,
  checkCart,
  canPlace,
  inspectBurgerCart,
} from "@/lib/swiggy/scrub";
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
  existing: z.boolean().optional(),
  restaurant: z.enum(["Burger King", "biryani"]).optional(),
  quote: z.string().uuid().optional(),
  reviewed: z.boolean().optional(),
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
      if (tool === "get_restaurant_menu") {
        if (r.locked) return Response.json(response);
        if (r.mutating) return reject("Another request is processing.", 409);
        r.menu = response.data as Food["get_restaurant_menu"];
        r.restaurant = undefined;
        r.choice = r.clearFor = r.quote = undefined;
        r.cart = undefined;
      }
      return Response.json(response);
    } catch {
      return reject("This dish has no recorded cart. Select a different meal.");
    }
  }
  if (!configured() || !s.access || !s.expires || s.expires < Date.now())
    return reject("Live sign-in required.", 403);
  if (
    !isDemo(tool) &&
    (!localCheckout(req.headers.get("host")) ||
      req.headers.get("origin") !== "http://" + req.headers.get("host"))
  )
    return reject("Orders are disabled.", 403);
  if (r.mutating) return reject("Another request is processing.", 409);
  if (r.locked && isDemo(tool))
    return reject(
      "Checkout already attempted. Check Swiggy before continuing.",
      409,
    );
  r.mutating = true;
  let problem = "Live call failed. Check your Swiggy cart.";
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
    if (!addressId || x.addressId !== addressId) throw Error();
    return checkCart(x.data ?? x, r.choice!, restaurantId!);
  };
  let cashMethod: string | undefined;
  const payment = async () => {
    if (
      !addressId ||
      r.ambiguousAddress ||
      !r.cart ||
      !r.quote ||
      !r.quoteUntil ||
      r.quoteUntil <= Date.now() ||
      r.locked ||
      s.attempted ||
      a.quote !== r.quote
    ) {
      problem = r.ambiguousAddress
        ? "Several addresses look alike. Please use Swiggy directly for checkout."
        : "Your bill expired or changed. Select the dish again.";
      throw Error();
    }
    const x = await call("get_payment_options", { addressId });
    if (x.addressId && x.addressId !== addressId) throw Error();
    if (x.cod?.available === true && /^(cash|cod)$/i.test(x.cod?.id ?? ""))
      cashMethod = x.cod.id;
    return {
      cash: !!cashMethod,
      upi: !!(x.platforms?.desktop?.methods ?? x.allMethods)?.some(
        (m: { kind?: string; enabled?: boolean }) =>
          m.kind === "qr" && m.enabled !== false,
      ),
    };
  };
  function clearSelection() {
    r.cart = undefined;
    r.choice = r.clearFor = r.quote = undefined;
    r.quoteUntil = undefined;
  }
  async function run(): Promise<Food[FoodTool]> {
    switch (tool) {
      case "get_addresses": {
        clearSelection();
        r.addresses = undefined;
        r.duplicateAreas = undefined;
        r.capture = undefined;
        const list = z
          .array(z.object({ id: z.string(), addressLine: z.string() }))
          .min(1)
          .parse((await call(tool)).addresses);
        r.addresses = list.map((x) => x.id);
        r.address = undefined;
        r.cart = undefined;
        r.menu = undefined;
        r.restaurant = undefined;
        const areas = list.map((x) => safeArea(x.addressLine));
        r.duplicateAreas = areas.map(
          (area) => areas.filter((a) => a === area).length > 1,
        );
        return { areas };
      }
      case "search_restaurants": {
        if (a.index === undefined) throw Error();
        const id = r.addresses?.[a.index];
        if (!id) throw Error();
        clearSelection();
        r.restaurant = r.menu = undefined;
        r.address = id;
        r.ambiguousAddress = r.duplicateAreas?.[a.index];
        const query = a.restaurant ?? "Burger King";
        const data = await call(tool, { addressId: id, query });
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
          .find(
            (v) =>
              v.id &&
              v.availabilityStatus === "OPEN" &&
              (query !== "Burger King" || /^burger king$/i.test(v.name.trim())),
          );
        if (!result?.id) throw Error();
        return (r.restaurant = {
          name: result.name,
          id: result.id,
          rating: result.avgRating,
        });
      }
      case "get_restaurant_menu": {
        if (!r.restaurant || !addressId) throw Error();
        clearSelection();
        const data = await call(tool, { restaurantId, addressId, pageSize: 8 });
        return (r.menu = {
          restaurant: r.restaurant,
          dishes: menuDishes(data.categories),
        });
      }
      case "search_menu": {
        clearSelection();
        const d = r.menu?.dishes.find((d) => d.id === a.dishId);
        if (!d || !addressId || !restaurantId) throw Error();
        const result = await call(tool, {
          addressId,
          query: d.name,
          restaurantIdOfAddedItem: restaurantId,
        });
        const match = result.items?.find(
          (i: { menu_item_id: string; restaurant_id?: string }) =>
            i.menu_item_id === d.id &&
            (!i.restaurant_id || i.restaurant_id === restaurantId),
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
        r.clearFor = r.quote = undefined;
        r.cart = undefined;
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
        r.cart = undefined;
        r.quote = undefined;
        if (a.existing) {
          clearSelection();
          problem =
            "Use one of the three Burger King dishes, quantity one, without extra add-ons. Check your selected address and cart in Swiggy.";
          if (a.index === undefined) throw Error();
          const selected = r.addresses?.[a.index];
          if (!selected) throw Error();
          const raw = await call(tool, { addressId: selected });
          if (raw.addressId !== selected) throw Error();
          const { restaurant, bill } = inspectBurgerCart(raw.data ?? raw);
          if (restaurant.name) {
            if (!/^burger king$/i.test(restaurant.name.trim())) throw Error();
          } else {
            const matches = await call("search_restaurants", {
              addressId: selected,
              query: "Burger King",
            });
            if (
              !matches.restaurants?.some(
                (v: { id: string; name: string }) =>
                  v.id === restaurant.id &&
                  /^burger king$/i.test(v.name.trim()),
              )
            )
              throw Error();
          }
          if (
            r.capture &&
            (r.capture.address !== selected ||
              r.capture.restaurant !== restaurant.id)
          ) {
            problem =
              "Use the same Burger King outlet and saved address for all three bills. Restart to change either.";
            throw Error();
          }
          r.capture = { address: selected, restaurant: restaurant.id };
          return bill;
        }
        if (!r.choice || a.dishId !== r.choice || !addressId || !restaurantId)
          throw Error();
        r.cart = await readCart();
        r.quote = crypto.randomUUID();
        r.quoteUntil = Date.now() + 5 * 60_000;
        return { ...r.cart, quote: r.quote };
      }
      case "get_payment_options":
        return payment();
      case "place_food_order": {
        if (
          !a.reviewed ||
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
        if (!options[a.method]) throw Error();
        const latest = await readCart();
        if (
          !canPlace(latest, a) ||
          !r.quoteUntil ||
          Date.now() >= r.quoteUntil ||
          latest.delivery !== r.cart.delivery ||
          latest.item !== r.cart.item ||
          latest.taxes !== r.cart.taxes
        ) {
          r.quote = undefined;
          problem =
            "Your bill changed or expired. Review a fresh bill before ordering.";
          throw Error();
        }
        r.locked = true;
        s.attempted = true;
        await s.save();
        const order = await call(tool, {
          addressId,
          ...(a.method === "cash"
            ? { paymentMethod: cashMethod }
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
        if (
          order.addressId !== addressId ||
          !r.orderId ||
          (order.totalAmount != null && Number(order.totalAmount) !== a.total)
        )
          throw Error();
        r.checkInterval = Math.max(
          1000,
          Number(order.pollingIntervalInMs) || 5000,
        );
        r.nextCheck = Date.now() + r.checkInterval;
        r.checkUntil =
          Date.now() + (Number(order.maxTimeToPollForInMs) || 300000);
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
        if (
          !r.paas ||
          !r.checkUntil ||
          !r.nextCheck ||
          !r.checkInterval ||
          Date.now() >= r.checkUntil
        ) {
          problem = "The payment window closed. Check the order in Swiggy.";
          throw Error();
        }
        if (Date.now() < r.nextCheck) {
          problem = "Please wait a few seconds before checking again.";
          throw Error();
        }
        r.nextCheck = Date.now() + r.checkInterval;
        const x = await call(tool, { ...r.paymentContext, paasId: r.paas });
        if (
          x.paasId !== r.paas ||
          (x.orderId && x.orderId !== r.orderId) ||
          (x.addressId && x.addressId !== addressId)
        )
          throw Error();
        const terminal =
          x.terminal === true ||
          x.isTerminalFailure === true ||
          x.isTerminalSuccess === true;
        if (terminal) r.checkUntil = undefined;
        r.confirmable =
          x.isTerminalSuccess === true && !x.isTerminalFailure && !x.confirmed;
        return {
          status: String(x.status),
          success: x.isTerminalSuccess === true && !x.isTerminalFailure,
          terminal,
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
      !a.existing &&
      a.record &&
      process.env.NODE_ENV === "development" &&
      req.headers.get("host")?.startsWith("localhost:")
    ) {
      const safe = tool === "get_food_cart" ? r.cart : data;
      await record(tool, safe as Food[typeof tool], a.dishId);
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
    return Response.json({ checks, error: problem }, { status: 400 });
  } finally {
    r.mutating = false;
  }
}
