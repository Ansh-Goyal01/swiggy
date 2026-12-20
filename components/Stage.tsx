"use client";
import { home } from "@/lib/platform";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { LazyMotion, MotionConfig, m as motion } from "motion/react";
import { Toaster } from "sonner";
import { Dialog } from "radix-ui";
import {
  ArrowLeft,
  Check,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  UserRound,
  ScanLine,
  X,
} from "lucide-react";
import { useEvening, type Props, type Evening } from "./useEvening";
import { Brand } from "./Welcome";
import { clock } from "@/lib/batch/clock";
import { Student, Captain, SheetContent } from "./phone/Screens";
import "./stage.css";
const loadMotion = () => import("./animations").then((m) => m.default);
const Panel = dynamic(() => import("./panel/Panel"), { ssr: false });
const steps = [
  ["Offer", "Compare dinner options."],
  ["Reserve", "Hold your spot with UPI."],
  ["Decide", "Settle all holds at 7:00 pm."],
  ["Pickup", "Get your one-time QR."],
  ["Handover", "Scan the bag at Gate 2."],
];
function Rail({ e }: { e: Evening }) {
  const running =
    ["waiting", "ticket", "decision"].includes(e.screen) &&
    !e.view?.collected &&
    e.view?.state !== "released" &&
    e.minute < 255;
  return (
    <aside className="rail">
      <a href={home} className="home">
        <Brand />
      </a>
      <div className="timebox">
        <div className="eyebrow">Demo clock</div>
        <div className="row">
          <time>{clock(e.minute)}</time>
          {running && (
            <button
              className="circle"
              aria-label={e.paused ? "Play clock" : "Pause clock"}
              onClick={() => e.pause(!e.paused)}
            >
              {e.paused ? <Play /> : <Pause />}
            </button>
          )}
        </div>
      </div>
      <ol>
        {steps.map(([title, copy], i) => (
          <li
            key={title}
            aria-current={i === e.step ? "step" : undefined}
            className={i < e.step ? "done" : ""}
          >
            <span>{i < e.step ? <Check /> : "0" + (i + 1)}</span>
            <div>
              {title}
              {i === e.step && (
                <small>
                  {e.view?.state === "released"
                    ? "Every hold was released."
                    : copy}
                </small>
              )}
            </div>
          </li>
        ))}
      </ol>
      <div className="railLinks">
        <button onClick={() => e.restart()} disabled={e.busy}>
          <RotateCcw />
          Restart evening
        </button>
        <a href={home}>
          <ArrowLeft />
          Back to start
        </a>
      </div>
    </aside>
  );
}
function Role({ e }: { e: Evening }) {
  return (
    <div className="roles">
      <button
        aria-pressed={!e.captain}
        onClick={() => {
          e.switchRole(false);
          e.open(null);
        }}
      >
        <UserRound />
        Student
      </button>
      <button
        aria-pressed={e.captain}
        onClick={() => {
          e.switchRole(true);
          e.open(null);
        }}
      >
        <ScanLine />
        Captain
      </button>
    </div>
  );
}
export default function Stage(props: Props) {
  const e = useEvening(props);
  const [portal, mount] = useState<HTMLDivElement | null>(null);
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const viewport = window.matchMedia("(min-width: 768px)");
    const update = () => setDesktop(viewport.matches);
    update();
    viewport.addEventListener("change", update);
    return () => viewport.removeEventListener("change", update);
  }, []);
  const dual = e.captain && e.screen === "ticket";
  const frames = dual ? [false, true] : [e.captain];
  return (
    <LazyMotion features={loadMotion}>
      <MotionConfig reducedMotion="user">
        <main className={"stage " + (dual ? "dual" : "")}>
          <Rail e={e} />
          <section className="center">
            <Role e={e} />
            <div className="phones">
              {frames.map((isCaptain) => (
                <div
                  key={String(isCaptain)}
                  className={
                    "frame " +
                    (isCaptain ? "dark" : "paper") +
                    (dual && !isCaptain ? " companion" : "")
                  }
                >
                  <div className="status">
                    <time>{clock(e.minute)}</time>
                    <span />
                    <svg
                      width="60"
                      height="14"
                      viewBox="0 0 60 14"
                      fill="currentColor"
                      aria-hidden
                    >
                      <path d="M0 12V9h3v3zm4 0V7h3v5zm4 0V5h3v7zm4 0V2h3v10zM20 5q8-7 16 0l-2 2q-6-5-12 0zm3 3q5-5 10 0l-2 2q-3-3-6 0zm3 3q2-2 4 0l-2 2z" />
                      <rect
                        x="40"
                        y="2"
                        width="18"
                        height="10"
                        rx="2"
                        fill="none"
                        stroke="currentColor"
                      />
                      <rect x="42" y="4" width="14" height="6" rx="1" />
                    </svg>
                  </div>
                  {isCaptain ? (
                    <Captain e={e} />
                  ) : (
                    <Student e={e} companion={dual} />
                  )}
                  <div className="handle" />
                  {isCaptain === e.captain && (
                    <div ref={mount} className="port" />
                  )}
                </div>
              ))}
            </div>
          </section>
          <div className="desktop-panel">{desktop && <Panel e={e} />}</div>
          <button className="demo" onClick={() => e.open("demo")}>
            <SlidersHorizontal />
            Demo
          </button>
          <Dialog.Root
            open={!!e.sheet}
            onOpenChange={(o) => {
              if (!o && (!e.busy || e.sheet === "mess")) e.open(null);
            }}
          >
            {portal && (
              <Dialog.Portal container={portal}>
                <Dialog.Overlay className="veil" />
                <Dialog.Content
                  aria-describedby={undefined}
                  className={
                    "sheet " +
                    (e.sheet === "demo" || e.sheet === "scan"
                      ? "dark"
                      : "paper")
                  }
                >
                  <motion.div
                    initial={{ y: 80, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 380, damping: 34 }}
                  >
                    <Dialog.Title className="sr-only">
                      {e.sheet === "mess"
                        ? "Annapurna weekly menu"
                        : e.sheet + " controls"}
                    </Dialog.Title>
                    <Dialog.Close
                      disabled={e.busy && e.sheet !== "mess"}
                      className="circle close"
                      aria-label="Close"
                    >
                      <X />
                    </Dialog.Close>
                    {e.sheet === "demo" ? (
                      <div className="mobile-panel">
                        <Role e={e} />
                        <Panel e={e} />
                        <Rail e={e} />
                      </div>
                    ) : (
                      <SheetContent e={e} />
                    )}
                  </motion.div>
                </Dialog.Content>
              </Dialog.Portal>
            )}
          </Dialog.Root>
          <Toaster position="top-center" theme="dark" richColors />
        </main>
      </MotionConfig>
    </LazyMotion>
  );
}
