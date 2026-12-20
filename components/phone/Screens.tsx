import { offline } from "@/lib/platform";
import { MessCard, MessMenu } from "./Annapurna";
import { useState } from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import { m as motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  MapPin,
  Star,
  LockKeyhole,
  ShieldCheck,
  Sun,
  ScanLine,
  UsersRound,
  MessageCircle,
  Info,
  Wallet,
  CheckCircle2,
  ShoppingBag,
} from "lucide-react";
import type { Evening } from "../useEvening";
import type { Dish } from "@/lib/batch/engine";
import { defaults, money } from "@/lib/economics";
import { desk, drop, end, clock } from "@/lib/batch/clock";
const QR = dynamic(() => import("qrcode.react").then((lib) => lib.QRCodeSVG), {
  ssr: false,
});
type P = { e: Evening };
const price = money(defaults.price);
export function Tag({ e }: { e?: Evening }) {
  return (
    <span className={"tag " + (e?.live ? "green" : "")}>
      {e
        ? e.live
          ? "Live · Swiggy MCP"
          : e.source === "Replay"
            ? "Replay · " + e.recorded
            : e.source === "Imported"
              ? "Imported · " + e.recorded
              : "Replay · Swiggy app"
        : "Simulated"}
    </span>
  );
}
function Marker({ veg }: { veg: boolean }) {
  const color = veg ? "#1f7a50" : "#a93713";
  return (
    <svg
      role="img"
      aria-label={veg ? "Vegetarian" : "Non-vegetarian"}
      width={15}
      height={15}
      viewBox="0 0 15 15"
    >
      <rect
        x="1"
        y="1"
        width="13"
        height="13"
        rx="2"
        stroke={color}
        fill="none"
      />
      <circle cx="7.5" cy="7.5" r="3.5" fill={color} />
    </svg>
  );
}
function Tile({ d }: { d: Dish }) {
  return d.imageUrl ? (
    <Image width={180} height={180} className="tile" src={d.imageUrl} alt="" />
  ) : (
    <span className="tile serif">{d.name[0]}</span>
  );
}
function Ring({
  e,
  small = false,
  empty = false,
}: P & { small?: boolean; empty?: boolean }) {
  const { count, threshold } = e.view!,
    need = Math.max(0, threshold - count),
    reduce = useReducedMotion();
  const size = small ? 42 : 200;
  return (
    <div
      className={"ring " + (small ? "mini" : "")}
      role="img"
      aria-label={
        count + " of " + threshold + " joined, " + need + " more needed"
      }
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        strokeWidth={small ? 7 : 3}
      >
        <circle cx="50" cy="50" r="45" stroke="#e9e2d9" />
        <motion.circle
          cx="50"
          cy="50"
          r="45"
          stroke="var(--accent)"
          strokeLinecap="round"
          initial={{ pathLength: empty ? count / threshold : 0 }}
          animate={{ pathLength: empty ? 0 : Math.min(1, count / threshold) }}
          transition={{ duration: reduce ? 0.12 : empty ? 0.6 : 0.45 }}
        />
      </svg>
      {!small && (
        <div>
          <motion.strong
            className="serif"
            key={count}
            initial={{ opacity: 0, y: reduce ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {count}
          </motion.strong>
          <small>
            of {threshold} ·{" "}
            {empty ? "joined" : need ? need + " more needed" : "target reached"}
          </small>
        </div>
      )}
    </div>
  );
}
function Tonight({ e }: P) {
  const m = e.menu,
    v = e.view;
  if (e.needsAddress)
    return (
      <>
        <Tag e={e} />
        <h2>Choose your area</h2>
        <p>Confirm the saved Swiggy address to use for this dinner.</p>
        {e.areas.map((area, i) => (
          <button
            key={i}
            disabled={e.busy}
            className="card row"
            onClick={() => e.selectAddress(i)}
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
        <span className="inline location">
          <MapPin />
          {e.area || "JIIT, Sector 62"} · Gate 2
        </span>
        {m && v ? (
          <Tag e={e} />
        ) : (
          <span className="tag">{e.live ? "Live" : "Replay"}</span>
        )}
      </div>
      <h2>Tonight at Gate 2</h2>
      <MessCard onOpen={() => e.open("mess")} />
      <div className="row sectionTitle">
        <h3>Tonight’s Batch</h3>
        <span className="inline">
          <Clock3 />
          8:30 pm
        </span>
      </div>
      {!m || !v ? (
        <div className="loading" role="status">
          <span>Finding tonight’s dinner…</span>
          <div />
        </div>
      ) : (
        <>
          <div className="card restaurant">
            <div className="row">
              <strong>{m.restaurant.name}</strong>
              {m.restaurant.rating && (
                <span className="rating inline">
                  <Star fill="currentColor" />
                  {m.restaurant.rating}
                </span>
              )}
            </div>
            {m.dishes.map((d) => (
              <button
                disabled={e.busy}
                key={d.id}
                className="dish"
                onClick={() => e.select(d)}
              >
                <Tile d={d} />
                <span>
                  <Marker veg={d.veg} />
                  {d.name}
                  <small>{money(d.price)} before fees</small>
                </span>
                <ChevronRight />
              </button>
            ))}
          </div>
          <div className="row">
            <div className="inline">
              <Ring e={e} small />
              <div>
                <strong>
                  {v.count} of {v.threshold} joined
                </strong>
                <small>Closes at 7:00 pm</small>
              </div>
            </div>
            <Tag />
          </div>
        </>
      )}
    </>
  );
}
function Choice({
  e,
  solo,
  setSolo,
}: P & { solo: boolean; setSolo: (v: boolean) => void }) {
  const d = e.dish!,
    cart = e.cart,
    saving =
      (e.itemOnly ? d.price : (cart?.total ?? defaults.price)) - defaults.price;
  return (
    <>
      <div className="row">
        <button
          aria-label="Back to menu"
          className="circle"
          disabled={e.busy}
          onClick={() => e.page("tonight")}
        >
          <ArrowLeft />
        </button>
        <Tag e={e} />
      </div>
      <motion.div className="detail" layoutId="meal">
        <Tile d={d} />
        <div>
          <Marker veg={d.veg} />
          <h3>{d.name}</h3>
        </div>
      </motion.div>
      <p>{d.description}</p>
      <div className="row sectionTitle">
        <h3>Choose your dinner</h3>
        <button
          className="text"
          disabled={!cart && !e.itemOnly}
          onClick={() => e.open("cart")}
        >
          {e.itemOnly ? "Price details" : "View bill"}
        </button>
      </div>
      <button
        className="option"
        aria-pressed={solo}
        onClick={() => setSolo(true)}
      >
        <span className="row">
          <b>{e.itemOnly ? "Order solo" : "Order now"}</b>
          <strong>
            {e.itemOnly ? money(d.price) : cart ? money(cart.total) : "…"}
          </strong>
        </span>
        <small>
          {e.itemOnly
            ? "Swiggy item price · Fees excluded"
            : "Arrives in about 35 min · Fees included"}
        </small>
        {e.itemOnly && saving < 0 && (
          <span className="save">
            Solo is {money(-saving)} less before fees
          </span>
        )}
      </button>
      <button
        className="option"
        aria-pressed={!solo}
        onClick={() => setSolo(false)}
      >
        <span className="row">
          <b>Join the 8:30 pm Batch</b>
          <strong>{price}</strong>
        </span>
        <small>Pay only if {e.view?.threshold} join by 7:00 pm.</small>
        <span className="row">
          {saving > 0 && (
            <span className="save">
              {e.itemOnly
                ? money(saving) + " below item price"
                : "Save " + money(saving) + " tonight"}
            </span>
          )}
          <Tag />
        </span>
      </button>
      <div className="note">
        <Info />
        Pickup at Gate 2, 8:30–8:45 pm. Late bags stay at the desk until 9:15
        pm.
      </div>
    </>
  );
}
function Waiting({ e }: P) {
  const v = e.view!;
  return (
    <>
      <div className="row">
        <span className="eyebrow">Reservation</span>
        <Tag />
      </div>
      <motion.div layoutId="meal" className="stub card">
        <CheckCircle2 />
        <div>
          <h3>
            You’re in. #{v.position} of {v.threshold}
          </h3>
          <small>
            {e.dish?.name} · {price} held
          </small>
        </div>
      </motion.div>
      <Ring e={e} />
      <div className="centered">
        <strong className="mono" role="timer">
          {v.minutesToCutoff} min to 7:00 pm
        </strong>
        <div className="avatars">
          {v.bags.slice(0, 4).map((b, i) => (
            <span key={i}>{b.initials}</span>
          ))}
          <span>+{v.count - 4}</span>
        </div>
        <a
          className="inline text"
          target="_blank"
          rel="noreferrer"
          href={
            "https://wa.me/?text=" +
            encodeURIComponent(
              "Join the 8:30 pm Batch at Gate 2 for " +
                price +
                " by 7 pm. " +
                (offline || typeof window === "undefined"
                  ? ""
                  : location.origin),
            )
          }
        >
          <MessageCircle />
          Invite on WhatsApp
        </a>
      </div>
      <div className="timeline">
        <div>
          <time>7:00 pm</time> Charge or release
        </div>
        <div>
          <time>8:30 pm</time> Pickup at Gate 2
        </div>
      </div>
    </>
  );
}
function Decision({ e }: P) {
  const v = e.view!,
    ok = v.state !== "released";
  return (
    <>
      <div className="row">
        <span className="inline">
          <Clock3 />
          7:00 pm decision
        </span>
        <Tag />
      </div>
      {ok ? (
        <div className="pass">
          <motion.div
            className="seal"
            initial={{ scale: 1.15, opacity: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.26 }}
          >
            <Check />
            Confirmed
          </motion.div>
          <h2>Dinner is on.</h2>
          <p>
            {v.count} people joined. Your {price} hold has been charged.
          </p>
          <hr />
          <h3>{e.dish?.name}</h3>
          <p>{e.menu?.restaurant.name}</p>
          <div className="timeline">
            <div>
              <MapPin />
              Gate 2
            </div>
            <div>
              <Clock3 />
              8:30–8:45 pm
            </div>
          </div>
        </div>
      ) : (
        <>
          <Ring e={e} empty />
          <h2>Batch didn’t fill.</h2>
          <p>Nothing charged. Your {price} is released.</p>
          <MessCard released onOpen={() => e.open("mess")} />
          <p>
            You can still order separately. You choose whether to pay the
            regular price.
          </p>
        </>
      )}
    </>
  );
}
function Ticket({ e }: P) {
  const v = e.view!,
    late = e.minute >= desk,
    closed = e.minute >= end;
  return (
    <>
      <div className="row">
        <span className="eyebrow">Pickup ticket</span>
        <Tag />
      </div>
      <div className="pass ticket">
        <div className="row">
          <strong className="serif">#{v.bag}</strong>
          <span>
            Gate 2<br />
            <time>8:30–8:45 pm</time>
          </span>
        </div>
        <p>{e.dish?.name}</p>
        <hr />
        <div className="qr">
          {v.collected ? (
            <div className="seal">
              <Check />
              Collected
            </div>
          ) : closed ? (
            <h3>Pickup closed</h3>
          ) : (
            <QR
              value={v.qrToken!}
              size={188}
              title={"Pickup code for bag " + v.bag}
              level="M"
            />
          )}
        </div>
        {!v.collected && !closed && (
          <>
            <strong className="mono">
              {late ? "Held at desk · " : ""}
              {(late ? end : desk) - e.minute} min left
            </strong>
            <small>Show this code to the Batch Captain.</small>
          </>
        )}
      </div>
      {!v.collected && !closed && (
        <div className="note">
          <Sun />
          Turn up brightness for a faster scan.
        </div>
      )}
    </>
  );
}
function Summary({ e }: P) {
  const v = e.view!;
  return (
    <>
      <div className="row">
        <span className="eyebrow">After the drop</span>
        <Tag />
      </div>
      <div className="summaryArt">
        <Image src="/evening.webp" width={225} height={225} alt="" />
      </div>
      <h2>One trip. {v.count} dinners.</h2>
      <div className="bill">
        {[
          ["Meals delivered to Gate 2", v.count],
          ["On-time handovers", v.onTime + " of " + v.count],
          ["Mess plates saved", v.count],
          ["Drop contribution", money(v.contribution)],
        ].map(([k, x]) => (
          <div className="row" key={k}>
            {k}
            <strong>{x}</strong>
          </div>
        ))}
      </div>
      <small>
        Simulated totals assume every reservation replaces one mess dinner.
      </small>
    </>
  );
}
export function Student({ e, companion }: P & { companion: boolean }) {
  const [solo, setSolo] = useState(false);
  const { screen, view: v } = e;
  const actions: Record<string, [string, () => void]> = {
    tonight: [
      e.live ? "Choose first meal" : "Compare dinner options",
      () => {
        setSolo(false);
        e.select(e.menu!.dishes[0]);
      },
    ],
    dish: [
      e.itemOnly
        ? solo
          ? "Preview solo order"
          : "Join the Batch · " + price
        : !e.cart
          ? "Getting total…"
          : solo
            ? "Order now · " + money(e.cart.total)
            : "Join the Batch · " + price,
      () =>
        solo ? (e.live ? e.realOrder() : e.open("solo")) : e.open("reserve"),
    ],
    waiting: ["Skip to 7:00 pm", () => e.go(120)],
    decision:
      v?.state === "released"
        ? [
            e.itemOnly
              ? "Preview solo order"
              : "Order now at " + money(e.cart?.total ?? 0) + " instead",
            () => (e.live ? e.realOrder() : e.open("solo")),
          ]
        : ["Skip to 8:30 pm", () => e.go(drop)],
    ticket:
      v?.collected || e.minute >= end
        ? ["View summary", () => e.summarize()]
        : ["Switch to Captain", () => e.switchRole(true)],
    summary: ["Restart evening", () => e.restart()],
    solo: ["Back to menu", () => e.restart()],
  };
  const [title, act] = actions[screen];
  return (
    <>
      <motion.section
        key={screen}
        initial={screen === "tonight" ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.22 }}
        className="scroll"
      >
        {e.issue ? (
          <>
            <h2>Let’s try again.</h2>
            <p>{e.issue}</p>
          </>
        ) : screen === "tonight" ? (
          <Tonight e={e} />
        ) : screen === "dish" ? (
          <Choice e={e} solo={solo} setSolo={setSolo} />
        ) : screen === "waiting" ? (
          <Waiting e={e} />
        ) : screen === "decision" ? (
          <Decision e={e} />
        ) : screen === "ticket" ? (
          <Ticket e={e} />
        ) : screen === "summary" ? (
          <Summary e={e} />
        ) : (
          <>
            <Tag />
            <h2>Solo dinner</h2>
            <p>This is a preview. No order was placed.</p>
          </>
        )}
      </motion.section>
      {!companion && !e.needsAddress && (
        <div className="actions">
          {screen === "decision" && v?.state === "released" && !e.issue && (
            <button className="text" onClick={() => e.restart()}>
              Restart evening
            </button>
          )}
          <button
            className={
              screen === "decision" && v?.state === "released"
                ? "secondary"
                : "primary"
            }
            disabled={e.busy || (!v && !e.issue)}
            onClick={e.issue ? () => e.restart() : act}
          >
            {e.issue ? "Restart evening" : title}
            <ArrowRight />
          </button>
        </div>
      )}
    </>
  );
}
export function Captain({ e }: P) {
  const v = e.view,
    ready = e.screen === "ticket" && v,
    closed = e.minute >= end;
  const count = v?.bags.filter((b) => b.status === "Collected").length ?? 0;
  return (
    <>
      <section className="scroll">
        <div className="row">
          <span className="eyebrow">Batch Captain</span>
          <Tag />
        </div>
        <h2>Gate 2</h2>
        <p>Batch 8:30 pm · {e.menu?.restaurant.name}</p>
        {!ready ? (
          <div className="card empty">
            <ShoppingBag />
            <h3>
              {v?.state === "released"
                ? "No drop tonight"
                : e.screen === "summary"
                  ? "Drop complete"
                  : "No bags yet"}
            </h3>
            <p>Confirmed bags appear here at 8:30 pm.</p>
          </div>
        ) : (
          <>
            <div className="row">
              <h3>
                {count} of {v.count} collected
              </h3>
              <time>{clock(e.minute)}</time>
            </div>
            <div className="baglist">
              {[...v.bags]
                .sort(
                  (a, b) =>
                    Number(b.initials === "You") - Number(a.initials === "You"),
                )
                .map((b) => (
                  <div
                    key={b.number}
                    className={
                      "row " +
                      (b.initials === "You" ? "you " : "") +
                      (b.status === "Collected" ? "checked" : "")
                    }
                  >
                    <span className="inline">
                      <strong>#{b.number}</strong>
                      {b.initials}
                    </span>
                    <span className="inline">
                      {b.status === "Collected" && <Check />}
                      {closed && !b.time ? "Unclaimed" : b.status}
                    </span>
                  </div>
                ))}
            </div>
          </>
        )}
      </section>
      <div className="actions">
        <button
          className="primary"
          disabled={e.busy}
          onClick={() => {
            if (!ready) e.switchRole(false);
            else if (v.collected || closed) {
              e.switchRole(false);
              e.summarize();
            } else e.open("scan");
          }}
        >
          {!ready ? (
            "Back to student"
          ) : closed || v.collected ? (
            "View summary"
          ) : (
            <>
              <ScanLine />
              Scan pickup code
            </>
          )}
        </button>
      </div>
    </>
  );
}
export function Bill({ e }: P) {
  if (e.itemOnly && e.dish)
    return (
      <>
        <div className="bill">
          <div className="row">
            {e.dish.name} × 1 <strong>{money(e.dish.price)}</strong>
          </div>
          <div className="row">
            Delivery, taxes & fees<span>Unknown</span>
          </div>
        </div>
        <p>
          Item price shown in the Swiggy app on 20 December 2026. The cart held
          four items, so the price of delivery for this item alone is unknown.
        </p>
        <small>
          The {price} Batch price is simulated. Offers may change at checkout.
        </small>
      </>
    );
  const c = e.cart!;
  return (
    <div className="bill">
      <div className="row">
        {e.dish?.name} × 1 <strong>{money(c.item)}</strong>
      </div>
      <div className="row">
        Delivery<span>{money(c.delivery)}</span>
      </div>
      <div className="row">
        Taxes & charges<span>{money(c.taxes)}</span>
      </div>
      {!!c.discount && (
        <div className="row">
          Adjustments<span>{money(-c.discount)}</span>
        </div>
      )}
      <div className="row">
        Total<strong>{money(c.total)}</strong>
      </div>
    </div>
  );
}
export function SheetContent({ e }: P) {
  const { sheet } = e;
  if (!sheet) return null;
  if (sheet === "mess") return <MessMenu />;
  if (sheet === "scan")
    return (
      <>
        <Tag />
        <h2>Scan bag #{e.view?.bag}</h2>
        <div className="scanner">
          <QR value={e.view!.qrToken!} size={180} marginSize={2} />
          <motion.div
            animate={{ y: [-90, 90, -90] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
        </div>
        <p>Match the student’s one-time pickup code.</p>
        <button className="primary" disabled={e.busy} onClick={() => e.scan()}>
          <ScanLine />
          {e.busy ? "Verifying…" : "Simulate scan"}
        </button>
      </>
    );
  if (sheet === "live")
    return (
      <>
        <Tag e={e} />
        <h2>Check the live price?</h2>
        <p>
          This clears your current Swiggy cart and adds one {e.dish?.name}. No
          order will be placed.
        </p>
        <button className="primary" onClick={() => e.select(e.dish!, true)}>
          Replace my Swiggy cart
        </button>
      </>
    );
  if (sheet === "cart" || sheet === "solo")
    return (
      <>
        <Tag e={e} />
        <h2>
          {sheet === "cart"
            ? e.itemOnly
              ? "Price details"
              : "Your bill"
            : "Order preview"}
        </h2>
        <Bill e={e} />
        {sheet === "solo" && (
          <p>Replay can’t place a real order. Nothing will be charged.</p>
        )}
        <button className="primary" onClick={() => e.open(null)}>
          Back
        </button>
      </>
    );
  return (
    <>
      <Tag />
      <h2>{sheet === "reserve" ? "Reserve " + price : "UPI approval"}</h2>
      {sheet === "reserve" ? (
        <div className="terms">
          <div>
            <Wallet />
            {price} is blocked, not paid.
          </div>
          <div>
            <UsersRound />
            Charged only if {e.view?.threshold} join by 7:00 pm.
          </div>
          <div>
            <ShieldCheck />
            Released automatically at 7:00 pm if the Batch doesn’t fill.
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="row">
            <span className="inline">
              <LockKeyhole />
              One-time hold
            </span>
            <strong>{price}</strong>
          </div>
          <p>This simulation won’t move any money.</p>
        </div>
      )}
      <button
        disabled={e.busy}
        className="primary"
        onClick={() => (sheet === "reserve" ? e.open("upi") : e.join())}
      >
        {sheet === "reserve"
          ? "Reserve with UPI"
          : e.busy
            ? "Approving…"
            : "Approve hold · " + price}
      </button>
    </>
  );
}
