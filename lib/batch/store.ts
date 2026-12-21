import type { Batch, Menu } from "./engine";
type Room = {
  batch?: Batch;
  menu?: Menu;
  address?: string;
  ambiguousAddress?: boolean;
  duplicateAreas?: boolean[];
  quote?: string;
  quoteUntil?: number;
  capture?: { restaurant: string; address: string };
  nextCheck?: number;
  checkUntil?: number;
  checkInterval?: number;
  addresses?: string[];
  clearFor?: string;
  confirmable?: boolean;
  confirmedAttempt?: boolean;
  restaurant?: Menu["restaurant"];
  choice?: string;
  orderId?: string;
  paas?: string;
  paymentContext?: {
    lat?: number;
    lng?: number;
    cartId?: string;
    orderId: string;
    addressId: string;
  };
  locked?: boolean;
  mutating?: boolean;
  cart?: import("../swiggy/types").Cart;
  updated: number;
};
const g = globalThis as typeof globalThis & { batchRooms?: Map<string, Room> };
const rooms = (g.batchRooms ??= new Map<string, Room>());
export function room(id: string) {
  const now = Date.now();
  for (const [k, v] of rooms)
    if (now - v.updated > 8 * 3600 * 1000) rooms.delete(k);
  const r = rooms.get(id) ?? { updated: now };
  r.updated = now;
  rooms.set(id, r);
  return r;
}
