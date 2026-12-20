import { NextRequest, NextResponse } from "next/server";
import { matches, readSession, dev, configured } from "./lib/session";
export async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const deny = () =>
    NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  if (path === "/api/mcp")
    return matches(
      req.headers.get("authorization") || "",
      process.env.BATCH_MCP_TOKEN
        ? "Bearer " + process.env.BATCH_MCP_TOKEN
        : undefined,
    )
      ? NextResponse.next()
      : deny();
  if (req.method === "POST" && req.headers.get("x-batch-demo") !== "1")
    return deny();
  if (path === "/gate" || path === "/api/gate") return NextResponse.next();
  if (
    (configured() || dev) &&
    (await readSession(req.cookies.get("batch_session")?.value || "")).id
  )
    return NextResponse.next();
  if (path.startsWith("/api/")) return deny();
  return NextResponse.redirect(new URL("/gate", req.url));
}
export const config = { matcher: ["/", "/gate", "/api/:path*"] };
