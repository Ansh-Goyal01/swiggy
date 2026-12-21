import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const checkout = process.argv[2] === "--checkout";
const origin = "http://localhost:3000";
const next = fileURLToPath(
  new URL("../node_modules/next/dist/bin/next", import.meta.url),
);
const passcode = randomBytes(9).toString("base64url");
const env = {
  ...process.env,
  NEXT_TELEMETRY_DISABLED: "1",
  APP_MODE: "live",
  SWIGGY_REDIRECT_URI: origin + "/api/auth/swiggy/callback",
  SWIGGY_MCP_FOOD_URL: "https://mcp.swiggy.com/food",
  ALLOW_REAL_ORDERS: checkout ? "true" : "false",
  SESSION_SECRET: randomBytes(32).toString("hex"),
  DEMO_PASSCODE: passcode,
  BATCH_MCP_TOKEN: randomBytes(32).toString("hex"),
};
function run(...args) {
  const child = spawnSync(process.execPath, [next, ...args], {
    env,
    stdio: "inherit",
  });
  if (child.status !== 0) process.exit(child.status ?? 1);
}
// Production mode keeps authorization codes out of Next development request logs.
run("build");
console.log("\nOpen " + origin + " when ready. Keep this window open.");
console.log("Temporary passcode  " + passcode);
console.log(
  checkout
    ? "Real checkout enabled. Review the address, method and total before confirming."
    : "Quotes only. No payments or orders. Use Read my cart to leave your cart unchanged.",
);
run("start", "--hostname", "localhost", "--port", "3000");
