import { oauth } from "@/lib/swiggy/oauth-provider";
export function GET(req: Request) {
  return oauth(req, true);
}
