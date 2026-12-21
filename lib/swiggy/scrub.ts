import appMenu from "../../fixtures/swiggy-app.json";
import { z } from "zod";
import type { Cart } from "./types";
const text = z.string().min(1).max(300);
const dish = z.object({
  id: text,
  name: text,
  price: z.number().positive(),
  description: z.string().optional(),
  inStock: z.number().optional(),
  isVeg: z.boolean(),
  imageUrl: z.string().optional(),
  hasVariants: z.boolean().optional(),
});
const category = z.object({
  items: z.array(z.unknown()).optional(),
  subcategories: z.array(z.object({ items: z.array(z.unknown()) })).optional(),
});
export function menuDishes(raw: unknown) {
  const rows = z
    .array(category)
    .parse(raw)
    .flatMap((c) => [
      ...(c.items ?? []),
      ...(c.subcategories ?? []).flatMap((s) => s.items),
    ]);
  const dishes = rows.flatMap((row) => {
    const result = dish.safeParse(row);
    if (!result.success || result.data.inStock === 0 || result.data.hasVariants)
      return [];
    const d = result.data;
    const imageUrl = d.imageUrl?.match(
      /^https:\/\/([\w-]+\.)+swiggy\.com\/[\w./-]+/,
    )?.[0];
    return [
      {
        id: d.id,
        name: d.name,
        description: d.description || "One regular serving.",
        price: d.price,
        veg: d.isVeg,
        imageUrl,
      },
    ];
  });
  const unique = Array.from(new Map(dishes.map((d) => [d.id, d])).values());
  const preferred = unique.filter((d) =>
    /biryani|bowl|rice|chawal|roll|meal/i.test(d.name),
  );
  const pool = preferred.length >= 3 ? preferred : unique;
  const veg = pool.find((d) => d.veg);
  const selected = veg ? [veg, ...pool.filter((d) => d !== veg)] : pool;
  if (!selected.length) throw Error("No simple meals.");
  return selected.slice(0, 3);
}
export function checkCart(
  raw: unknown,
  dishId: string,
  restaurantId: string,
  readOnly = false,
): Cart {
  const c = z
    .object({
      restaurant: z.object({ id: z.literal(restaurantId) }),
      items: z
        .array(
          z.object({
            menu_item_id: z.literal(dishId),
            quantity: z.literal(1),
            in_stock: z.boolean().optional(),
            addons: z.array(z.unknown()).max(0).optional(),
            variants: z
              .array(z.object({ name: text }))
              .max(readOnly ? 8 : 0)
              .optional(),
          }),
        )
        .length(1),
      pricing: z.object({
        item_total: z.number().positive(),
        delivery_charge: z.number().nonnegative(),
        taxes_and_charges: z.number().nonnegative(),
        to_pay: z.number().positive(),
      }),
    })
    .parse(raw);
  if (c.items[0].in_stock === false) throw Error("Item unavailable.");
  const {
    item_total: item,
    delivery_charge: delivery,
    taxes_and_charges: taxes,
    to_pay: total,
  } = c.pricing;
  return {
    dish: dishId,
    item,
    delivery,
    taxes,
    total,
    discount: Math.round((item + delivery + taxes - total) * 100) / 100,
    selection: c.items[0].variants?.map((v) => v.name).join(" · ") || undefined,
  };
}
export function safeArea(line: string) {
  return line.match(/\bSector[- ]?\d{1,3}[a-z]?\b/i)?.[0] ?? "Saved area";
}
export function canPlace(
  cart: Cart,
  request: { code?: string; total?: number; dishId?: string },
) {
  return (
    request.code === "PLACE" &&
    request.total === cart.total &&
    request.dishId === cart.dish &&
    cart.total > 0 &&
    cart.total < 1000
  );
}

// Inspect a cart assembled in Swiggy. Never convert this read into an order authorization.
export function inspectBurgerCart(raw: unknown) {
  const cart = z
    .object({
      restaurant: z.object({ id: text, name: text.optional() }),
      items: z
        .array(
          z.object({
            name: text,
            menu_item_id: text,
            is_veg: z.union([z.boolean(), z.string(), z.number()]).optional(),
          }),
        )
        .length(1),
    })
    .parse(raw);
  const item = cart.items[0];
  if (
    item.is_veg !== undefined &&
    !["true", "1", "veg"].includes(String(item.is_veg).toLowerCase())
  )
    throw Error();
  const key = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const target = appMenu.dishes.find((d) => key(d.name) === key(item.name));
  if (!target) throw Error();
  const bill = checkCart(raw, item.menu_item_id, cart.restaurant.id, true);
  return { restaurant: cart.restaurant, bill: { ...bill, dish: target.id } };
}
