import { home, offline } from "@/lib/platform";
import MenuTransfer from "./MenuTransfer";
import { useState } from "react";
import {
  Activity,
  Check,
  ChevronRight,
  FastForward,
  Terminal,
  RotateCcw,
  LockKeyhole,
} from "lucide-react";
import { tabs, type Evening } from "../useEvening";
import { useLog } from "@/lib/log";
import { clock } from "@/lib/batch/clock";
import { scenarios } from "@/lib/batch/simulator";
import { contribution, defaults, money, threshold } from "@/lib/economics";
import { Bill } from "../phone/Screens";
import { Tabs, Switch } from "radix-ui";
type P = { e: Evening };
function Calls({ e }: P) {
  const logs = useLog((s) => s.entries);
  return (
    <>
      <div className="row caption">
        <span className="inline">
          <Terminal />
          Tool calls
        </span>
        <span>{logs.length}</span>
      </div>
      {e.live && e.props.recording && (
        <div className="row">
          Record safe fields locally
          <Switch.Root
            aria-label="Record"
            className="toggle"
            checked={e.record}
            onCheckedChange={e.setRecord}
          >
            <Switch.Thumb />
          </Switch.Root>
        </div>
      )}
      {logs.length === 0 && <p>Waiting for the first call…</p>}
      {logs.map((l) => (
        <details key={l.id} className="log">
          <summary>
            <div className="row">
              <time>{clock(l.minute)}</time>
              <span>{l.server}</span>
              <span
                className={
                  l.error ? "error" : l.source === "Live" ? "live" : "sim"
                }
              >
                {l.error ? "Error" : l.source}
              </span>
            </div>
            <div className="row">
              <code>{l.tool}</code>
              <ChevronRight />
            </div>
            <div className="row">
              <span>{l.summary}</span>
              {l.elapsed === undefined ? "Running…" : l.elapsed + " ms"}
            </div>
          </summary>
          <pre>{JSON.stringify(l.response, null, 2)}</pre>
        </details>
      ))}
    </>
  );
}
function Economics() {
  const [costs, edit] = useState(defaults);
  const target = threshold(costs);
  return (
    <>
      <div className="row caption">
        Minimum reservations{" "}
        <strong className="serif">{isFinite(target) ? target : "—"}</strong>
      </div>
      <p>
        {isFinite(target)
          ? "Break-even at " +
            (target - costs.buffer) +
            " meals, plus " +
            costs.buffer +
            " for safety."
          : "Price must exceed variable cost."}
      </p>
      {(
        [
          ["price", "Price", 90, 180],
          ["variable", "Variable per meal", 65, 145],
          ["dropCost", "Drop cost", 100, 600],
          ["buffer", "Safety buffer", 0, 10],
        ] as const
      ).map(([key, label, min, max]) => (
        <label key={key}>
          <span className="row">
            {label}
            <b>{key === "buffer" ? costs[key] : money(costs[key])}</b>
          </span>
          <input
            type="range"
            min={min}
            max={max}
            step={key === "dropCost" ? 10 : 1}
            value={costs[key]}
            onChange={(event) =>
              edit({ ...costs, [key]: Number(event.target.value) })
            }
          />
        </label>
      ))}
      <table>
        <caption>Contribution</caption>
        <thead>
          <tr>
            <th>Meals</th>
            <th>Per meal</th>
            <th>Per drop</th>
          </tr>
        </thead>
        <tbody>
          {[15, 20, 25, 30].map((n) => (
            <tr key={n} className={n === target ? "live" : ""}>
              <td>{n}</td>
              <td>{money(contribution(n, costs) / n)}</td>
              <td>{money(contribution(n, costs))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <small>
        Illustrative costs. Changes here don’t affect tonight’s reservations.
      </small>
      <button className="secondary" onClick={() => edit(defaults)}>
        Reset assumptions
      </button>
    </>
  );
}
function Scenarios({ e }: P) {
  return (
    <>
      <div className="caption">Crowd scenarios</div>
      <p>Choose a scenario to replay the evening from 5:00 pm.</p>
      {scenarios.map((s, i) => (
        <button
          className="card row"
          key={s}
          aria-pressed={e.scenario === s}
          disabled={e.busy}
          onClick={() => e.restart(s)}
        >
          <span>
            {s}
            <small>
              {
                [
                  "20 by 6:40 pm",
                  "17 at cutoff · All holds released",
                  "14 at 6:30 pm, then 21 by 6:58 pm",
                ][i]
              }
            </small>
          </span>
          {e.scenario === s && <Check />}
        </button>
      ))}
      <div className="caption">Demo clock</div>
      <button
        className="secondary"
        disabled={e.busy || e.screen !== "waiting"}
        onClick={() => e.go(120)}
      >
        <FastForward />
        Skip to 7:00 pm
      </button>
      <button
        className="secondary"
        disabled={
          e.busy ||
          !["waiting", "decision"].includes(e.screen) ||
          e.view?.state === "released"
        }
        onClick={() => e.go(210)}
      >
        <FastForward />
        Skip to 8:30 pm
      </button>
      <small>
        Reserve a meal to enable time jumps. One second equals one demo minute.
      </small>
      <button
        className="secondary"
        disabled={e.busy}
        onClick={() => e.restart()}
      >
        <RotateCcw />
        Restart evening
      </button>
      <MenuTransfer e={e} />
    </>
  );
}
function RealOrder({ e }: P) {
  const [options, set] = useState<{ cash: boolean; upi: boolean }>(),
    [method, pay] = useState(""),
    [reviewed, review] = useState(false),
    [code, type] = useState(""),
    [busy, wait] = useState(false),
    [status, say] = useState(""),
    [attempt, lock] = useState(false),
    [qr, show] = useState("");
  async function run(fn: () => Promise<void>) {
    wait(true);
    try {
      await fn();
    } catch (err) {
      say(err instanceof Error ? err.message : "Check status in Swiggy.");
    } finally {
      wait(false);
    }
  }
  if (!e.live || !e.props.ordering || !e.cart?.quote || e.cart.total >= 1000)
    return (
      <div className="empty card">
        <LockKeyhole />
        <h3>Real order locked</h3>
        <p>
          {!e.live
            ? offline
              ? "This offline demo cannot place real orders."
              : "Replay can’t place orders. Sign in with Swiggy in Live mode to use a real cart."
            : !e.props.ordering
              ? "This session is for quotes only. Use the private checkout launcher for a real order."
              : "Select one live dish with a total below " + money(1000) + "."}
        </p>
        {!e.live && (
          <a className="secondary" href={home}>
            Back to start
          </a>
        )}
      </div>
    );
  return (
    <>
      <div className="caption">Live · Swiggy MCP</div>
      <strong>
        {e.menu?.restaurant.name} · {e.area}
      </strong>
      <Bill e={e} />
      {attempt ? (
        <>
          <p>{status}</p>
          {qr && (
            <a className="secondary" href={qr} target="_blank" rel="noreferrer">
              Open Swiggy payment
            </a>
          )}
          <button
            disabled={busy}
            className="secondary"
            onClick={() =>
              run(async () => {
                if (qr) {
                  const p = (await e.food("check_payment_status")).data;
                  if (p.success && !p.confirmed) {
                    say((await e.food("confirm_order")).data.status);
                    show("");
                  } else {
                    say(p.status);
                    if (p.confirmed || p.terminal) show("");
                  }
                } else say((await e.food("track_food_order")).data.status);
              })
            }
          >
            {qr ? "Check payment" : "Track order"}
          </button>
        </>
      ) : (
        <>
          {!options ? (
            <button
              className="secondary"
              disabled={busy}
              onClick={() =>
                run(async () =>
                  set(
                    (
                      await e.food("get_payment_options", {
                        quote: e.cart!.quote,
                      })
                    ).data,
                  ),
                )
              }
            >
              Load payment options
            </button>
          ) : (
            <>
              {options.cash && (
                <button
                  className="card"
                  aria-pressed={method === "cash"}
                  disabled={busy}
                  onClick={() => {
                    pay("cash");
                    type("");
                    review(false);
                  }}
                >
                  Pay on delivery
                </button>
              )}
              {options.upi && (
                <button
                  className="card"
                  aria-pressed={method === "upi"}
                  disabled={busy}
                  onClick={() => {
                    pay("upi");
                    type("");
                    review(false);
                  }}
                >
                  UPI via QR
                </button>
              )}
              {!options.cash && !options.upi ? (
                <p>No supported payment method available.</p>
              ) : (
                <>
                  <label className="reviewAddress">
                    <input
                      type="checkbox"
                      checked={reviewed}
                      disabled={busy || !method}
                      onChange={(ev) => review(ev.target.checked)}
                    />
                    I checked the saved address and bill in Swiggy. This is a
                    solo delivery to that address.
                  </label>
                  <label>
                    This places a real, final order. Type PLACE to confirm.
                    <input
                      type="text"
                      value={code}
                      disabled={!reviewed || busy}
                      onChange={(ev) => type(ev.target.value)}
                      autoComplete="off"
                    />
                  </label>
                  <button
                    className="primary"
                    disabled={busy || !method || !reviewed || code !== "PLACE"}
                    onClick={() =>
                      run(async () => {
                        lock(true);
                        say("Submitting once…");
                        const res = await e.food("place_food_order", {
                          method,
                          reviewed,
                          quote: e.cart!.quote,
                          code,
                          total: e.cart!.total,
                          dishId: e.cart!.dish,
                        });
                        say(res.data.status);
                        show(res.data.qr || "");
                      })
                    }
                  >
                    Place order · {money(e.cart.total)}
                  </button>
                </>
              )}
            </>
          )}
          {status && <p>{status}</p>}
        </>
      )}
    </>
  );
}
export default function Panel({ e }: P) {
  return (
    <section className="panel">
      <div className="row heading">
        <span className="inline">
          <Activity />
          Control panel
        </span>
        <span className="tag">{e.live ? "Live" : "Replay"}</span>
      </div>
      <Tabs.Root
        value={e.tab}
        onValueChange={(v) => e.selectTab(v as Evening["tab"])}
      >
        <Tabs.List aria-label="Control panel">
          {tabs.map((t) => (
            <Tabs.Trigger key={t} value={t}>
              {t}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {[
          <Calls key="log" e={e} />,
          <Economics key="econ" />,
          <Scenarios key="scenario" e={e} />,
          <RealOrder key={e.cart?.quote || "real"} e={e} />,
        ].map((item, i) => (
          <Tabs.Content forceMount key={i} value={tabs[i]}>
            {item}
          </Tabs.Content>
        ))}
      </Tabs.Root>
      <small className="footnote">
        Holds, crowd and pickup are simulated. Swiggy Food MCP blocks bulk
        orders of {money(1000)} or more.
      </small>
    </section>
  );
}
