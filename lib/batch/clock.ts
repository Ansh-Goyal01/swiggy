export const cutoff = 120,
  drop = 210,
  desk = 225,
  end = 255;
export function clock(minute: number) {
  const h = 17 + Math.floor(minute / 60);
  return (h % 12 || 12) + ":" + String(minute % 60).padStart(2, "0") + " pm";
}
export const iso = (minute: number) =>
  "2026-12-20T" +
  String(17 + Math.floor(minute / 60)).padStart(2, "0") +
  ":" +
  String(minute % 60).padStart(2, "0") +
  ":00+05:30";
