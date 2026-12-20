export const defaults = { price: 119, variable: 99, dropCost: 300, buffer: 5 };
export type Costs = typeof defaults;
export function threshold({
  price,
  variable,
  dropCost,
  buffer,
}: Costs = defaults) {
  return price <= variable
    ? Infinity
    : Math.ceil(dropCost / (price - variable)) + buffer;
}
export function contribution(meals: number, c = defaults) {
  return meals * (c.price - c.variable) - c.dropCost;
}
export const money = (n: number) =>
  (n < 0 ? "−" : "") + "₹" + Math.abs(Math.round(n)).toLocaleString("en-IN");
