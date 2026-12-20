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
const wholeRupees = new Intl.NumberFormat("en-IN");
const fractionalRupees = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export function money(n: number) {
  const paise = Math.round(Math.abs(n) * 100);
  const formatter = paise % 100 ? fractionalRupees : wholeRupees;
  return (n < 0 && paise ? "−" : "") + "₹" + formatter.format(paise / 100);
}
