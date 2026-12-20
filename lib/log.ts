import type { Source } from "./swiggy/types";
import { create } from "zustand";
export type Entry = {
  id: number;
  tool: string;
  minute: number;
  server: "Batch" | "Swiggy Food";
  source: Source;
  summary: string;
  response?: unknown;
  elapsed?: number;
  error?: boolean;
};
export const useLog = create<{ entries: Entry[]; clear: () => void }>(
  (set) => ({ entries: [], clear: () => set({ entries: [] }) }),
);
let index = 0;
export async function call<T>(
  path: string,
  tool: string,
  minute: number,
  args: object,
  summary: string,
  source: Source,
) {
  const id = ++index,
    start = performance.now(),
    batch = path === "/api/batch";
  const log: Entry = {
    id,
    tool,
    minute,
    summary,
    source,
    server: batch ? "Batch" : "Swiggy Food",
  };
  useLog.setState(({ entries }) => ({
    entries: [log, ...entries].slice(0, 150),
  }));
  function finish(data: unknown, error = false) {
    useLog.setState(({ entries }) => ({
      entries: entries.map((x) =>
        x.id === id
          ? {
              ...log,
              response: data,
              error,
              elapsed: Math.round(performance.now() - start),
            }
          : x,
      ),
    }));
  }
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-batch-demo": "1" },
      body: JSON.stringify(args),
    });
    if (response.status === 401) {
      location.replace("/gate");
      throw Error("Session expired.");
    }
    const result = await response.json();
    if (result.checks?.length) {
      const checks: Entry[] = result.checks.map(
        (item: { tool: string; elapsed: number; error: boolean }) => ({
          ...log,
          ...item,
          id: ++index,
          summary: "Order check",
          response: { status: item.error ? "Failed" : "Read" },
        }),
      );
      useLog.setState(({ entries }) => ({
        entries: entries.flatMap((entry) =>
          entry.id === id ? [entry, ...checks.reverse()] : [entry],
        ),
      }));
    }
    if (!response.ok) throw Error(result.error || "Request failed.");
    if (result.source) log.source = result.source;
    // Only display public menu and operational data. No QR codes, address data or payment payloads.
    const safe = JSON.parse(
      JSON.stringify(result, (k, v) =>
        /qr|address|areas|token|phone|orderId|paas|imageUrl|bags/i.test(k)
          ? "[private]"
          : v,
      ),
    );
    finish(safe);
    return result as T;
  } catch (e) {
    finish({ error: "Call failed" }, true);
    throw e;
  }
}
