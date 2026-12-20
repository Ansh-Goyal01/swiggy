import { defaults, threshold, contribution } from "../economics";
import { clock, iso, cutoff, drop, desk, end } from "./clock";
import { crowd, capacity, type Scenario } from "./simulator";
import appMenu from "../../fixtures/swiggy-app.json";
export type Dish = {
  id: string;
  name: string;
  veg: boolean;
  description: string;
  price: number;
  total?: number;
  imageUrl?: string;
};
export type Menu = {
  restaurant: { id: string; name: string; rating?: number };
  dishes: Dish[];
};
type Hold = {
  studentId: string;
  dishId: string;
  at: string;
  bag?: number;
  qrToken?: string;
  collectedAt?: number;
  paid?: boolean;
};
export type BatchState = "open" | "confirmed" | "released" | "delivered";
const initials = [
  "AV",
  "MR",
  "SK",
  "PJ",
  "NG",
  "AS",
  "KV",
  "RD",
  "SJ",
  "AR",
  "VP",
  "KS",
  "NA",
  "AG",
  "RM",
  "TK",
  "AP",
  "SN",
  "JK",
  "MV",
  "LP",
];
export class Batch {
  id = "gate-2-dinner";
  gateId = "gate-2";
  minute = 0;
  state: BatchState = "open";
  holds: Hold[] = [];
  target = threshold();
  constructor(
    public scenario: Scenario = "Fills",
    public menu: Menu = appMenu,
  ) {
    this.advance(0);
  }
  get count() {
    return this.holds.length;
  }
  join(studentId: string, dishId: string) {
    if (this.state !== "open" || this.minute >= cutoff)
      throw Error("Reservations closed at 7:00 pm.");
    if (!this.menu.dishes.some((d) => d.id === dishId))
      throw Error("Choose a dish on the menu.");
    if (this.holds.some((h) => h.studentId === studentId))
      throw Error("Already reserved.");
    if (this.count >= capacity(this.scenario))
      throw Error("All bags reserved.");
    this.holds.push({ studentId, dishId, at: iso(this.minute) });
    return {
      position: this.count,
      held: defaults.price,
      threshold: this.target,
    };
  }
  advance(to: number) {
    if (this.state === "released") return;
    const time = Math.min(end, Math.max(to, this.minute));
    if (this.state === "open") {
      const guests = this.holds.filter((h) =>
        h.studentId.startsWith("guest:"),
      ).length;
      for (
        let i = guests;
        i < crowd(time, this.scenario) && this.count < capacity(this.scenario);
        i++
      ) {
        this.join(
          "guest:" + i,
          this.menu.dishes[i % this.menu.dishes.length].id,
        );
      }
    }
    this.minute = time;
    if (time >= cutoff && this.state === "open") {
      this.state = this.count >= this.target ? "confirmed" : "released";
      // Even a jump to pickup stops at the decision if service was cancelled.
      if (this.state === "released") this.minute = cutoff;
      this.holds.forEach((h, i) => {
        h.paid = this.state === "confirmed";
        if (h.paid) {
          // The kitchen numbers bags in packing order, independently of reservation position.
          h.bag = ((i + 2) % this.count) + 1;
          h.qrToken = Array.from(
            crypto.getRandomValues(new Uint8Array(16)),
            (n) => n.toString(16).padStart(2, "0"),
          ).join("");
        }
      });
    }
    if (time >= drop && this.state === "confirmed") {
      // Simulate earlier pickups and the remaining line, leaving the student's QR untouched.
      this.holds
        .filter((h) => h.studentId.startsWith("guest:"))
        .slice(0, 14 + Math.min(6, time - drop))
        .forEach((h) => {
          h.collectedAt ??= Math.min(time, desk - 1);
        });
      if (this.holds.every((h) => h.collectedAt !== undefined))
        this.state = "delivered";
    }
  }
  verify(token: string) {
    const h = this.holds.find((x) => x.qrToken === token);
    if (!h || !token) throw Error("Invalid pickup code.");
    if (h.collectedAt !== undefined) throw Error("Already collected.");
    if (this.minute < drop || this.minute >= end)
      throw Error("Pickup is closed.");
    h.collectedAt = this.minute;
    if (this.holds.every((x) => x.collectedAt !== undefined))
      this.state = "delivered";
    return { bag: h.bag, collectedAt: iso(this.minute) };
  }
  status() {
    return {
      batchId: this.id,
      threshold: this.target,
      count: this.count,
      minute: this.minute,
      minutesToCutoff: Math.max(0, cutoff - this.minute),
      state: this.state,
    };
  }
  list() {
    return {
      ...this.status(),
      gateId: this.gateId,
      restaurant: this.menu.restaurant,
      dishes: this.menu.dishes.map((d) => ({
        ...d,
        batchPrice: defaults.price,
      })),
      price: defaults.price,
      cutoff: iso(cutoff),
      dropAt: iso(drop),
    };
  }
  view() {
    const me = this.holds.find((h) => h.studentId === "student");
    return {
      ...this.status(),
      position: me ? this.holds.indexOf(me) + 1 : 0,
      qrToken: me?.qrToken,
      bag: me?.bag,
      collected: me?.collectedAt !== undefined,
      contribution: this.state === "released" ? 0 : contribution(this.count),
      bags: this.holds.map((h, i) => ({
        number: h.bag,
        initials: h === me ? "You" : initials[i % initials.length],
        status:
          h.collectedAt !== undefined
            ? "Collected"
            : this.minute >= desk
              ? "Held at desk"
              : "Waiting",
        time: h.collectedAt === undefined ? null : clock(h.collectedAt),
      })),
      onTime: this.holds.filter(
        (h) => h.collectedAt !== undefined && h.collectedAt < desk,
      ).length,
    };
  }
}
export type View = ReturnType<Batch["view"]>;
