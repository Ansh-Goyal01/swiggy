import Welcome from "@/components/Welcome";
import { dev } from "@/lib/session";
export const dynamic = "force-dynamic";
export default function Gate() {
  return (
    <Welcome
      locked={!dev}
      liveEnabled={!dev && !!process.env.SWIGGY_REDIRECT_URI}
      defaultLive={process.env.APP_MODE === "live"}
    />
  );
}
