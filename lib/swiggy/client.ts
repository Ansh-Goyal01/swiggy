import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import type { FoodTool } from "./types";
export async function callSwiggy(
  access: string,
  name: FoodTool,
  args: Record<string, unknown>,
) {
  const url = new URL(
    process.env.SWIGGY_MCP_FOOD_URL || "https://mcp.swiggy.com/food",
  );
  if (url.origin !== "https://mcp.swiggy.com")
    throw Error("Unexpected Food endpoint.");
  const client = new Client({ name: "batch", version: "1.0.0" });
  const deadline = AbortSignal.timeout(
    name === "check_payment_status" ? 25000 : 8000,
  );
  const transport = new StreamableHTTPClientTransport(url, {
    requestInit: {
      headers: { Authorization: "Bearer " + access },
      redirect: "error",
    },
    fetch: (url, init) =>
      fetch(url, {
        ...init,
        signal: deadline,
        cache: "no-store",
        redirect: "error",
      }),
  });
  try {
    await client.connect(transport, { signal: deadline });
    const r = await client.callTool(
      { name, arguments: args },
      { signal: deadline },
    );
    if (r.isError) throw Error("Tool failed.");
    const content = r.content[0];
    const value =
      r.structuredContent && Object.keys(r.structuredContent).length
        ? r.structuredContent
        : content?.type === "text"
          ? JSON.parse(content.text)
          : null;
    if (!value || value.success === false) throw Error("No tool data.");
    return value.success === true && value.data ? value.data : value;
  } finally {
    await client.close().catch(() => {});
  }
}
