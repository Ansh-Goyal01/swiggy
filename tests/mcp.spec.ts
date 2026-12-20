import { test, expect } from "@playwright/test";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
test("Batch MCP speaks HTTP and redeems only once", async ({ baseURL }) => {
  const client = new Client({ name: "batch-test", version: "1.0.0" });
  const url = new URL("/api/mcp", baseURL);
  const token =
    process.env.TEST_MCP_TOKEN ?? "test-suite-only-batch-mcp-token-local-test";
  const transport = new StreamableHTTPClientTransport(url, {
    requestInit: {
      headers: {
        authorization: "Bearer " + token,
        "x-batch-session": crypto.randomUUID(),
      },
    },
  });
  await client.connect(transport);
  try {
    expect((await client.listTools()).tools.map((t) => t.name).sort()).toEqual([
      "batch_status",
      "decide_batch",
      "join_batch",
      "list_batches",
      "verify_pickup",
    ]);
    const invoke = (
      name: string,
      args: object,
    ): Promise<{
      structuredContent?: Record<string, unknown>;
      isError?: boolean;
    }> =>
      client.callTool({ name, arguments: { ...args } }) as Promise<{
        structuredContent?: Record<string, unknown>;
        isError?: boolean;
      }>;
    const list = await invoke("list_batches", { gateId: "gate-2" });
    const [offer] = list.structuredContent!.batches as {
      batchId: string;
      dishes: { id: string }[];
    }[];
    const batchId = offer.batchId;
    const joined = await invoke("join_batch", {
      batchId,
      dishId: offer.dishes[0].id,
      studentId: "inspector",
    });
    expect(joined.structuredContent).toMatchObject({ position: 12 });
    expect(
      (await invoke("batch_status", { batchId })).structuredContent?.count,
    ).toBe(12);
    const decision = await invoke("decide_batch", { batchId });
    const { qrToken } = (
      decision.structuredContent!.bags as { qrToken?: string }[]
    ).find((b) => b.qrToken)!;
    expect(
      (await invoke("verify_pickup", { batchId, qrToken })).structuredContent
        ?.bag,
    ).toBeDefined();
    expect((await invoke("verify_pickup", { batchId, qrToken })).isError).toBe(
      true,
    );
  } finally {
    await client.close();
  }
});
