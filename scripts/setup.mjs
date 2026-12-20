import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
const secret = () => randomBytes(32).toString("hex");
const code = randomBytes(9).toString("base64url");
writeFileSync(
  ".env.local",
  [
    "APP_MODE=replay",
    "DEMO_PASSCODE=" + code,
    "SESSION_SECRET=" + secret(),
    "BATCH_MCP_TOKEN=" + secret(),
    "SWIGGY_REDIRECT_URI=http://localhost:3000/api/auth/swiggy/callback",
    "ALLOW_REAL_ORDERS=false",
    "",
  ].join("\n"),
  { flag: "wx", mode: 0o600 },
);
console.log("Your private demo passcode is " + code + ". Saved in .env.local.");
