import { randomBytes, createHash } from "node:crypto";
import { matches, session, configured } from "../session";
import { NextResponse } from "next/server";
const issuer = "https://mcp.swiggy.com/auth";
async function post(path: string, data: object) {
  const response = await fetch(issuer + path, {
    method: "POST",
    body: JSON.stringify(data),
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) throw Error("OAuth unavailable");
  return response.json();
}
// Use Swiggy's documented JSON token exchange and public-client registration.
export async function oauth(req: Request, callback = false) {
  const uri = process.env.SWIGGY_REDIRECT_URI;
  const url = new URL(req.url);
  const failed = () => NextResponse.redirect(new URL("/?error=oauth", url));
  if (!uri || !configured()) return failed();
  const redirect = new URL(uri);
  if (
    redirect.host !== req.headers.get("host") ||
    !(redirect.protocol === "https:" || redirect.hostname === "localhost")
  )
    return failed();
  const s = await session();
  if (!s.id) return failed();
  try {
    if (!callback) {
      const verifier = randomBytes(40).toString("base64url"),
        state = randomBytes(32).toString("base64url");
      const { client_id: client } = await post("/register", {
        client_name: "Batch campus prototype",
        redirect_uris: [uri],
        grant_types: ["authorization_code"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
        scope: "mcp:tools",
      });
      if (!client) return failed();
      s.oauth = { verifier, state, client };
      await s.save();
      const params = new URLSearchParams({
        client_id: client,
        redirect_uri: uri,
        response_type: "code",
        scope: "mcp:tools",
        state,
        code_challenge_method: "S256",
        code_challenge: createHash("sha256")
          .update(verifier)
          .digest("base64url"),
      });
      return NextResponse.redirect(issuer + "/authorize?" + params);
    }
    const code = url.searchParams.get("code"),
      flow = s.oauth;
    if (
      !flow ||
      !code ||
      !matches(url.searchParams.get("state") || "", flow.state)
    )
      return failed();
    delete s.oauth;
    const token = await post("/token", {
      grant_type: "authorization_code",
      client_id: flow.client,
      code,
      redirect_uri: uri,
      code_verifier: flow.verifier,
    });
    if (!token.access_token) return failed();
    // Never reuse the previous account's address, cart or checkout approval.
    s.id = randomBytes(32).toString("base64url");
    s.access = token.access_token;
    s.expires =
      Date.now() + Math.min(token.expires_in ?? 432000, 432000) * 1000;
    await s.save();
    return NextResponse.redirect(new URL("/?mode=live", redirect));
  } catch {
    return failed();
  }
}
