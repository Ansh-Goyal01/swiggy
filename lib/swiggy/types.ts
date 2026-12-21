import type { Menu } from "../batch/engine";
export type Cart = {
  dish: string;
  quote?: string;
  selection?: string;
  total: number;
  item: number;
  delivery: number;
  taxes: number;
  discount: number;
};
export type Food = {
  get_addresses: { areas: string[] };
  search_restaurants: Menu["restaurant"];
  get_restaurant_menu: Menu;
  search_menu: { id: string; name: string };
  flush_food_cart: { cleared: boolean };
  update_food_cart: { updated: boolean };
  get_food_cart: Cart;
  get_payment_options: { cash: boolean; upi: boolean };
  place_food_order: { status: string; qr?: string };
  check_payment_status: {
    status: string;
    terminal: boolean;
    confirmed: boolean;
    success: boolean;
  };
  confirm_order: { status: string };
  track_food_order: { status: string };
  get_food_orders: { status: string };
};
export type FoodTool = keyof Food;
export type Source =
  "Live" | "Swiggy app" | "Imported" | "Replay" | "Simulated";
export type Result<T> = { data: T; source: Source; recorded?: string };
