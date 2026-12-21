import { useState } from "react";
import { Check, ChevronRight, FileDown } from "lucide-react";
import menu from "@/fixtures/swiggy-app.json";
import { money } from "@/lib/economics";
import { downloadMenu } from "../panel/MenuTransfer";
import type { Evening } from "../useEvening";
import type { Cart } from "@/lib/swiggy/types";

export function LiveBills({ e }: { e: Evening }) {
  const [path, choose] = useState("read");
  const [index, select] = useState<number>();
  const [bills, save] = useState<Record<string, Cart>>({});
  const [error, fail] = useState("");
  const [reading, wait] = useState(false);
  const count = Object.keys(bills).length;
  async function read() {
    if (index === undefined || reading) return;
    wait(true);
    fail("");
    try {
      const { data } = await e.food("get_food_cart", { existing: true, index });
      save((prev) => ({ ...prev, [data.dish]: data }));
    } catch (err) {
      fail(
        err instanceof Error
          ? err.message
          : "Check your cart in Swiggy and try again.",
      );
    } finally {
      wait(false);
    }
  }
  if (index === undefined)
    return (
      <>
        <h2>Choose your area</h2>
        <label className="liveChoice">
          What would you like to do?
          <select
            value={path}
            onChange={(ev) => choose(ev.target.value)}
            disabled={e.busy}
          >
            <option value="read">Read my cart · Burger King</option>
            <option value="Burger King">Browse Burger King</option>
            <option value="biryani">Browse nearby biryani</option>
          </select>
        </label>
        <p>
          {path === "read"
            ? "Check the three individual delivery fees without changing your Swiggy cart."
            : "Find a nearby open restaurant and choose a meal. You’ll be asked before your cart changes."}
        </p>
        <small>
          Choose the saved Swiggy address you want to use. Only the area is
          shown.
        </small>
        {e.areas.map((area, i) => (
          <button
            key={i}
            disabled={e.busy}
            className="card row"
            onClick={() =>
              path === "read" ? select(i) : e.selectAddress(i, path)
            }
          >
            Address {i + 1} · {area}
            <ChevronRight />
          </button>
        ))}
      </>
    );
  return (
    <>
      <div className="row">
        <strong>Burger King</strong>
        <small>{e.areas[index]}</small>
      </div>
      <h2>One meal at a time</h2>
      <p>
        In Swiggy, put just one of these dishes in your cart. Use quantity one,
        no extras and the same outlet each time. Then return here to read the
        bill.
      </p>
      <div className="card feeList">
        {menu.dishes.map((d) => {
          const c = bills[d.id];
          return (
            <div key={d.id}>
              <div className="row">
                <strong>{d.name}</strong>
                {c && <Check aria-label="Bill collected" />}
              </div>
              <small>
                {c?.selection || (!c ? d.description : "Quantity 1")}
              </small>
              {c && (
                <>
                  <small>
                    Item {money(c.item)} · Delivery {money(c.delivery)}
                  </small>
                  <small>
                    Taxes &amp; charges {money(c.taxes)}
                    {c.discount !== 0 && " · Adjustment " + money(-c.discount)}
                  </small>
                  <strong>Total {money(c.total)}</strong>
                </>
              )}
            </div>
          );
        })}
      </div>
      {error && <p role="alert">{error}</p>}
      {count === 3 && (
        <button
          className="primary"
          onClick={() => {
            try {
              downloadMenu(
                {
                  ...menu,
                  dishes: menu.dishes.map((d) => ({
                    ...d,
                    price: bills[d.id].item,
                    name:
                      d.name +
                      (bills[d.id].selection
                        ? " · " + bills[d.id].selection
                        : ""),
                  })),
                },
                bills,
              );
            } catch {
              fail("Check the three bills for complete, matching totals.");
            }
          }}
        >
          <FileDown />
          Export three bills
        </button>
      )}
      <button
        className={count === 3 ? "secondary" : "primary"}
        disabled={reading || e.busy}
        onClick={read}
      >
        {reading ? "Checking Swiggy…" : "Read my cart · " + count + "/3"}
      </button>
      <small>
        {count === 3
          ? "To replay these prices, open Replay → Scenarios → Import menu JSON."
          : "Read-only. No order or payment. A repeated dish replaces its earlier quote."}
      </small>
      <button
        className="text"
        disabled={reading}
        onClick={() => {
          if (!count) {
            select(undefined);
            fail("");
          } else void e.restart();
        }}
      >
        {count ? "Discard bills and start over" : "Back to addresses"}
      </button>
    </>
  );
}
