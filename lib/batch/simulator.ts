export const scenarios = ["Fills", "Just short", "Slow, then rush"] as const;
export type Scenario = (typeof scenarios)[number];
// One place is reserved for the demo student. Jitter stays within each interval.
function arrivals(start: number, stop: number, n: number) {
  let seed = 42;
  return Array.from({ length: n }, (_, i) => {
    seed = (seed * 16807) % 2147483647;
    return i === n - 1
      ? stop
      : Math.round(
          start +
            ((stop - start) * (i + 0.25 + (0.65 * seed) / 2147483647)) / n,
        );
  });
}
const times = {
  Fills: arrivals(1, 100, 8),
  "Just short": arrivals(14, 108, 5),
  "Slow, then rush": [...arrivals(18, 90, 2), ...arrivals(92, 118, 7)],
};
export const crowd = (minute: number, scenario: Scenario) =>
  11 + times[scenario].filter((t) => t <= minute).length;
export const capacity = (scenario: Scenario) => crowd(120, scenario) + 1;
