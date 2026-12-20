"use client";
import { offline, replayStart } from "@/lib/platform";
import { useState, useRef } from "react";
import Image from "next/image";
import {
  ArrowRight,
  Sunset,
  MapPin,
  UsersRound,
  ChevronDown,
  RotateCcw,
  Radio,
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  Clock3,
  ShoppingBag,
} from "lucide-react";
export function Brand() {
  return (
    <div className="brand flex items-center">
      <svg
        width="46"
        height="46"
        viewBox="0 0 48 48"
        fill="currentColor"
        aria-hidden
      >
        <path d="M4 24a20 20 0 0 1 40 0zM3 28h42a22 22 0 0 1-42 0Z" />
        <path
          d="M1 20h46M1 14h46M1 34h46"
          stroke="var(--night)"
          strokeWidth="2.5"
        />
      </svg>
      <div>
        <span>Batch</span>
        <small>by Swiggy · concept prototype</small>
      </div>
    </div>
  );
}
export default function Welcome({
  locked = false,
  authenticated = false,
  liveEnabled,
  defaultLive,
  error,
}: {
  locked?: boolean;
  authenticated?: boolean;
  liveEnabled: boolean;
  defaultLive?: boolean;
  error?: boolean;
}) {
  const [live, mode] = useState(defaultLive && liveEnabled && !error),
    [show, reveal] = useState(false),
    [busy, wait] = useState(false),
    [message, say] = useState(
      error ? "Sign-in didn’t finish. Try again or use Replay." : "",
    );
  const menu = useRef<HTMLDetailsElement>(null);
  return (
    <main className="welcome">
      <header className="flex items-center justify-between">
        <Brand />
        <details
          className="mode"
          ref={menu}
          onKeyDown={(e) => {
            if (e.key === "Escape") e.currentTarget.open = false;
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget))
              e.currentTarget.open = false;
          }}
        >
          <summary>
            {live ? <Radio /> : <RotateCcw />}
            {live ? "Live" : "Replay"} mode <ChevronDown />
          </summary>
          <div>
            {["Replay", "Live"].map((x, i) => (
              <button
                key={x}
                onClick={() => {
                  mode(!!i);
                  menu.current!.open = false;
                  say("");
                }}
                disabled={!!i && !liveEnabled}
              >
                <span>
                  {x}
                  <small>
                    {!i
                      ? "Explore without signing in"
                      : liveEnabled
                        ? "Sign in with Swiggy"
                        : offline
                          ? "Unavailable offline"
                          : "Requires OAuth setup"}
                  </small>
                </span>
                {!!i === !!live && <Check />}
              </button>
            ))}
          </div>
        </details>
      </header>
      <section className="hero">
        <div className="intro">
          <div className="eyebrow flex items-center gap-2">
            <MapPin size={16} /> JIIT NOIDA <b /> GATE 2
          </div>
          <h1>
            Order solo.
            <br />
            <em>Pay the group price.</em>
          </h1>
          <p>
            Join tonight’s dinner drop at your hostel gate.{" "}
            <br className="wide" />
            Order separately and compare your price.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const code = new FormData(e.currentTarget).get("code");
              wait(true);
              say("");
              try {
                if (!authenticated) {
                  const res = await fetch("/api/gate", {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                      "x-batch-demo": "1",
                    },
                    body: JSON.stringify({ code }),
                  });
                  if (!res.ok) {
                    say((await res.json()).error);
                    wait(false);
                    return;
                  }
                }
                location.assign(live ? "/api/auth/swiggy/start" : replayStart);
              } catch {
                say("Connection lost. Please try again.");
                wait(false);
              }
            }}
          >
            {locked && (
              <label className="password">
                <LockKeyhole />
                <input
                  required
                  placeholder="Enter demo passcode"
                  aria-label="Demo passcode"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  name="code"
                />
                <button
                  type="button"
                  aria-label={show ? "Hide passcode" : "Show passcode"}
                  onClick={() => reveal(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </button>
              </label>
            )}
            {message && <span role="alert">{message}</span>}
            <button className="primary" disabled={busy}>
              {busy
                ? "Opening…"
                : live
                  ? "Sign in with Swiggy"
                  : "Start the evening"}
              <ArrowRight />
            </button>
          </form>
          {!locked && (
            <small className="runtime">
              <Clock3 size={15} />
              {offline
                ? "Offline demo · Swiggy item prices"
                : "3-minute interactive demo"}
            </small>
          )}
        </div>
        <Image
          fetchPriority="high"
          loading="eager"
          sizes="(max-width: 767px) 64vw, 48vw"
          width={1254}
          height={1254}
          alt="A steaming paneer bowl in front of campus at sunset"
          src="/evening.webp"
          className="art"
        />
      </section>
      <footer>
        {[
          [Sunset, "5:00 pm", "Reservations open"],
          [UsersRound, "7:00 pm", "Batch decision"],
          [ShoppingBag, "8:30 pm", "Pickup at Gate 2"],
        ].map(([Icon, time, title], i) => {
          const Symbol = Icon as typeof Sunset;
          return (
            <div key={i}>
              <Symbol />
              <span>
                <strong>{String(time)}</strong>
                <small>{String(title)}</small>
              </span>
            </div>
          );
        })}
      </footer>
    </main>
  );
}
