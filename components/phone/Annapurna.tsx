import { useState } from "react";
import { ChevronRight, Moon, Sun, Utensils } from "lucide-react";
import { menuWeek, mealTimes, tonight } from "@/lib/campus";

export function MessCard({
  onOpen,
  released = false,
}: {
  onOpen: () => void;
  released?: boolean;
}) {
  return (
    <button
      type="button"
      className="mess card notice"
      onClick={onOpen}
      aria-haspopup="dialog"
    >
      <span className="row">
        <span className="inline">
          <Utensils />
          {released ? "Dinner starts in 30 min" : "Mess tonight"}
        </span>
        <span className="inline more">
          Menu <ChevronRight />
        </span>
      </span>
      <span className="mains">
        {tonight.dinner.split(", ").slice(0, 2).join(" · ")}
      </span>
      <small>Annapurna · {mealTimes.dinner} · Prepaid</small>
    </button>
  );
}

export function MessMenu() {
  const [selected, select] = useState(tonight);
  return (
    <div className="annapurna">
      <div className="eyebrow">JIIT · Sector 62, Noida</div>
      <h2>Annapurna</h2>
      <p>Hostel mess · 14–20 December 2026</p>
      <div className="week" role="group" aria-label="Menu day">
        {menuWeek.map((entry) => (
          <button
            key={entry.date}
            type="button"
            aria-label={entry.day + " " + entry.date + " December"}
            aria-pressed={selected === entry}
            onClick={() => select(entry)}
          >
            <span>{entry.day.slice(0, 3)}</span>
            {entry.date}
          </button>
        ))}
      </div>
      <section aria-live="polite" aria-atomic="true">
        <h3>
          {selected.day}, {selected.date} Dec
        </h3>
        <div className="meal dinner">
          <div className="row">
            <strong className="inline">
              <Moon />
              Dinner
            </strong>
            <time>{mealTimes.dinner}</time>
          </div>
          <p>{selected.dinner}.</p>
        </div>
        <div className="meal">
          <div className="row">
            <strong className="inline">
              <Sun />
              Lunch
            </strong>
            <time>{mealTimes.lunch}</time>
          </div>
          <p>{selected.lunch}.</p>
        </div>
      </section>
      <small>
        From the Annapurna notice board. Meals are included in the hostel fee.
        The menu may change.
      </small>
    </div>
  );
}
