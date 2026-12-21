import { headers } from "next/headers";
import { localCheckout } from "@/lib/swiggy/checkout";
import { session, dev } from "@/lib/session";
import Welcome from "@/components/Welcome";
import Stage from "@/components/Stage";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string }>;
}) {
  const p = await searchParams,
    s = await session();
  const live = p.mode === "live" && !!s.access && (s.expires ?? 0) > Date.now();
  if (p.mode === "replay" || live)
    return (
      <Stage
        live={live}
        ordering={live && localCheckout((await headers()).get("host"))}
        recording={
          process.env.NODE_ENV === "development" &&
          !!process.env.SWIGGY_REDIRECT_URI?.startsWith("http://localhost:")
        }
      />
    );
  return (
    <Welcome
      authenticated
      liveEnabled={!dev && !!process.env.SWIGGY_REDIRECT_URI}
      error={!!p.error || p.mode === "live"}
      defaultLive={process.env.APP_MODE === "live"}
    />
  );
}
