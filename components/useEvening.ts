"use client";
import { useEffect, useRef, useState } from "react";
import type { MenuFile } from "@/lib/swiggy/menu-file";
import { toast } from "sonner";
import { call, useLog } from "@/lib/log";
import type { Scenario } from "@/lib/batch/simulator";
import type { Tool } from "@/lib/batch/tools";
import type { Dish, Menu, View } from "@/lib/batch/engine";
import type { Food, FoodTool, Result, Cart, Source } from "@/lib/swiggy/types";
import { cutoff, drop, end } from "@/lib/batch/clock";
export type Screen =
  "tonight" | "dish" | "waiting" | "decision" | "ticket" | "summary" | "solo";
export type Sheet =
  | "reserve"
  | "upi"
  | "scan"
  | "demo"
  | "cart"
  | "solo"
  | "live"
  | "mess"
  | null;
export type Props = { live: boolean; ordering: boolean; recording: boolean };
export type Evening = ReturnType<typeof useEvening>;
export const tabs = [
  "MCP log",
  "Economics",
  "Scenarios",
  "Real order",
] as const;
export function useEvening(props: Props) {
  const [screen, page] = useState<Screen>("tonight"),
    [sheet, open] = useState<Sheet>(null),
    [scenario, choose] = useState<Scenario>("Fills"),
    [captain, switchRole] = useState(false),
    [tab, selectTab] = useState<(typeof tabs)[number]>("MCP log");
  const [busy, setBusy] = useState(false),
    [view, setView] = useState<View>(),
    [dish, pick] = useState<Dish>(),
    [menu, setMenu] = useState<Menu>(),
    [area, setArea] = useState(""),
    [areas, setAreas] = useState<string[]>([]),
    [cart, setCart] = useState<Cart>();
  const [source, label] = useState<Source>(props.live ? "Live" : "Swiggy app"),
    [recorded, date] = useState(""),
    [record, setRecord] = useState(false),
    [live, setLive] = useState(props.live),
    [paused, pause] = useState(false),
    [issue, warn] = useState("");
  const initialized = useRef(false),
    pending = useRef(false),
    minute = view?.minute ?? 0;
  const imported = useRef<MenuFile | undefined>(undefined);
  const [bills, setBills] = useState<Record<string, Cart>>({});
  const needsAddress = areas.length > 0 && !area && !issue;
  function failure(e: unknown) {
    const msg = e instanceof Error ? e.message : "Connection lost.";
    warn(msg);
    toast.error(msg);
  }
  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    warn("");
    try {
      await action();
    } catch (e) {
      failure(e);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function food<T extends FoodTool>(
    tool: T,
    args: Record<string, unknown> = {},
    useLive = live,
  ) {
    const res = await call<Result<Food[T]>>(
      "/api/swiggy/" + tool,
      tool,
      minute,
      {
        ...args,
        live: useLive,
        record,
        imported: useLive ? undefined : imported.current,
      },
      args.dishId
        ? "1 meal"
        : tool === "get_addresses"
          ? "Saved areas"
          : args.existing
            ? "Single-item bill"
            : useLive
              ? "Swiggy"
              : "Gate 2",
      useLive ? "Live" : "Replay",
    );
    if (res.recorded) date(res.recorded);
    return res;
  }
  async function batch(
    tool: Tool,
    time = minute,
    mode = scenario,
    dishId = dish?.id,
  ) {
    const v = await call<View>(
      "/api/batch",
      tool,
      time,
      {
        scenario: mode,
        minute: time,
        tool,
        dishId,
        qrToken: tool === "verify_pickup" ? view?.qrToken : undefined,
      },
      tool === "join_batch" ? "1 UPI hold" : "Gate 2",
      "Simulated",
    );
    setView(v);
    return v;
  }
  async function load(
    mode: Scenario,
    isLive: boolean,
    index?: number,
    restaurant?: string,
  ) {
    try {
      if (index === undefined) {
        const { data } = await food("get_addresses", {}, isLive);
        if (isLive) {
          setAreas(data.areas);
          return;
        }
        setArea(data.areas[0]);
      } else setArea(areas[index]);
      if (!isLive) await food("flush_food_cart", {}, false);
      await food(
        "search_restaurants",
        { index: index ?? 0, restaurant },
        isLive,
      );
      const m = await food("get_restaurant_menu", {}, isLive);
      label(m.source);
      setMenu(m.data);
      await batch("list_batches", 0, mode);
    } catch (e) {
      if (!isLive) throw e;
      if (index !== undefined) {
        setArea("");
        toast.error(
          "No eligible menu found here. Try another area or restaurant.",
        );
        return;
      }
      await fallback(mode);
    }
  }
  async function fallback(mode: Scenario) {
    toast("Live data unavailable. Check your Swiggy cart. Showing Replay.");
    setLive(false);
    setCart(undefined);
    setMenu(undefined);
    setAreas([]);
    setArea("");
    page("tonight");
    open(null);
    await load(mode, false);
  }
  function restart(mode: Scenario = scenario) {
    return run(async () => {
      useLog.getState().clear();
      choose(mode);
      open(null);
      page("tonight");
      switchRole(false);
      pause(false);
      setMenu(undefined);
      setArea("");
      setAreas([]);
      setView(undefined);
      setCart(undefined);
      setBills({});
      pick(undefined);
      setLive(props.live);
      await load(mode, props.live);
    });
  }
  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      void restart();
    }
  }, []);
  function go(to: number) {
    return run(async () => {
      const next = await batch(
        to >= cutoff && minute < cutoff ? "decide_batch" : "batch_status",
        to,
      );
      if (next.state === "released" || (to >= cutoff && to < drop))
        page("decision");
      else if (to >= drop) page("ticket");
      if (to === cutoff || to === drop) {
        open(null);
        switchRole(false);
      }
    });
  }
  useEffect(() => {
    if (
      paused ||
      busy ||
      issue ||
      !view ||
      sheet === "scan" ||
      !(
        screen === "waiting" ||
        (screen === "ticket" && !view.collected && minute < end) ||
        (screen === "decision" && view.state === "confirmed")
      )
    )
      return;
    const timer = setTimeout(() => void go(minute + 1), 1000);
    return () => clearTimeout(timer);
  }, [screen, minute, paused, busy, view, issue, sheet]);
  function select(d: Dish, consent = false) {
    setCart(undefined);
    pick(d);
    if (live && !consent) {
      open("live");
      return;
    }
    return run(async () => {
      open(null);
      setCart(undefined);
      page("dish");
      try {
        const args = { dishId: d.id, consent };
        await food("search_menu", args);
        if (!live && source === "Swiggy app") return;
        if (live) await food("flush_food_cart", args);
        await food("update_food_cart", args);
        const res = await food("get_food_cart", args);
        setCart(res.data);
        if (live && res.source === "Live")
          setBills((prev) => ({ ...prev, [d.id]: res.data }));
      } catch (e) {
        if (live) {
          page("tonight");
          toast.error(
            "Couldn’t verify that meal. Check your Swiggy cart before continuing.",
          );
        } else throw e;
      }
    });
  }
  function join() {
    return run(async () => {
      await new Promise((r) => setTimeout(r, 1200));
      await batch("join_batch");
      open(null);
      page("waiting");
    });
  }
  function scan() {
    return run(async () => {
      await new Promise((r) => setTimeout(r, 1000));
      await batch("verify_pickup");
      navigator.vibrate?.(12);
      open(null);
      toast.success("Bag collected at Gate 2.");
    });
  }
  function summarize() {
    return run(async () => {
      await batch("batch_status", Math.max(minute, 225));
      switchRole(false);
      page("summary");
    });
  }
  function realOrder() {
    selectTab("Real order");
    open(matchMedia("(max-width: 767px)").matches ? "demo" : null);
  }
  const step =
    screen === "summary" || captain || view?.collected
      ? 4
      : screen === "ticket"
        ? 3
        : screen === "decision"
          ? 2
          : screen === "waiting" || sheet === "reserve" || sheet === "upi"
            ? 1
            : 0;
  return {
    props,
    itemOnly: !live && source === "Swiggy app",
    bills,
    imported: imported.current,
    changeMenu: (file?: MenuFile) => {
      if (pending.current || props.live) return;
      imported.current = file;
      return restart();
    },
    view,
    screen,
    page,
    sheet,
    open,
    scenario,
    choose,
    captain,
    switchRole,
    tab,
    selectTab,
    busy,
    menu,
    dish,
    area,
    areas,
    needsAddress,
    cart,
    source,
    recorded,
    record,
    setRecord,
    live,
    paused,
    pause,
    issue,
    minute,
    step,
    restart,
    go,
    select,
    join,
    scan,
    food,
    summarize,
    realOrder,
    selectAddress: (i: number, restaurant: string) =>
      run(() => load(scenario, true, i, restaurant)),
  };
}
