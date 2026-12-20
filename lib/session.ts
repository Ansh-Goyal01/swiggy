import { getIronSession, unsealData } from "iron-session";
import { cookies } from "next/headers";
import { timingSafeEqual } from "node:crypto";
export type Session = {
  id?: string;
  oauth?: { state: string; verifier: string; client: string };
  access?: string;
  expires?: number;
  attempted?: boolean;
};
export function matches(a: string, b?: string) {
  if (!b || !a) return false;
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export const dev =
  process.env.NODE_ENV === "development" && !process.env.DEMO_PASSCODE;
export const configured = () =>
  Boolean(
    process.env.DEMO_PASSCODE &&
    (process.env.SESSION_SECRET?.length ?? 0) >= 32,
  );
export function sessionFrom(
  jar: Awaited<ReturnType<typeof cookies>>,
  secure: boolean,
) {
  return getIronSession<Session>(jar, {
    cookieName: "batch_session",
    password:
      process.env.SESSION_SECRET ||
      (dev ? "development-only-local-demo-password-no-swiggy" : ""),
    ttl: 60 * 60 * 8,
    cookieOptions: { httpOnly: true, sameSite: "lax", secure, path: "/" },
  });
}
export async function session() {
  const { headers } = await import("next/headers");
  const h = await headers();
  return sessionFrom(await cookies(), h.get("x-forwarded-proto") === "https");
}
export async function readSession(cookie: string) {
  return unsealData<Session>(cookie, {
    password:
      process.env.SESSION_SECRET ||
      (dev ? "development-only-local-demo-password-no-swiggy" : ""),
    ttl: 60 * 60 * 8,
  });
}
