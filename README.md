# Batch by Swiggy

**Order solo. Pay the group price.** A campus dinner concept for Gate 2 at JIIT Noida. Students reserve independently, the kitchen gets one count at 7 pm, and a Captain hands over numbered bags at 8:30 pm.

[Download the offline demo](docs/Swiggy-Batch-Offline.zip?raw=true) · [Watch the 3:29 walkthrough](docs/Batch-walkthrough.mp4?raw=true) · [How the demo works](#run-an-evening) · [Batch MCP](#batch-mcp)

For the quickest demo, unzip the [offline version](docs/Swiggy-Batch-Offline.zip?raw=true), open `Swiggy-Batch-Offline.html` in a browser, and select **Start the evening**. No account, server or passcode is required.

![The Batch welcome screen showing the 5 pm opening, 7 pm decision and 8:30 pm pickup at Gate 2](docs/Batch-preview.png)

## Quick start

Use Node.js 22.13+ and pnpm 11.25.0. The application includes the fonts, original illustration and transcribed Swiggy item prices.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000). Development without credentials starts in Replay with no passcode. Live access is disabled in this configuration.

For a private demo, run `pnpm run setup` **once** before starting the server. This writes a new, ignored `.env.local` with random secrets and prints the passcode. It refuses to overwrite an existing file. For a production build, run `pnpm build` followed by `pnpm start`. Production requires a configured passcode and session secret. Never publish the passcode or commit environment files.

## Standalone demo

Run `pnpm build` and then `pnpm run offline`. Open `dist/Swiggy-Batch-Offline.html` in a browser. This single file runs the three simulations locally with the same Batch engine. Live sign-in, real orders, and the external MCP endpoint require the server. The optional WhatsApp link uses the internet.

## Run an evening

1. Choose **Replay mode** and start. Tap **Mess tonight** to browse the week at Annapurna. Select the Original Whopper Veg and open **Price details**. Its ₹199 item price is ₹80 above the simulated ₹119 Batch offer. The Crispy Veg Double Patty Burger costs ₹79 before fees, so its item price is lower than the offer.
2. Choose **Join the Batch**, reserve with UPI and approve the simulated hold. You are reservation 12. The clock advances by one demo minute per second after reservation.
3. Skip to 7 pm. A successful drop charges the simulated hold. Skip to 8:30 pm to see the ticket for bag 14.
4. Switch to **Captain**, scan the code, then view the drop summary. A code can only be redeemed once. The desk holds late bags until 9:15 pm.
5. Open **Scenarios** and choose **Just short** to watch 17 holds release at cutoff. **Slow, then rush** moves from 14 to 21 in the last half hour. Each scenario selection starts a fresh evening.

On narrow screens the **Demo** button opens the role selector, controls and log. On desktop, the rail shows the active step and clock. Expand any log entry to inspect its sanitized response. The **Economics** tab is an independent calculator, so adjusting costs never changes an existing reservation.

## Data and assumptions

| Area | Behavior |
| --- | --- |
| Campus meals | JIIT Sector 62, Annapurna. Lunch runs from noon to 2 pm. Dinner runs from 7:30 to 9:30 pm. The Sunday menu comes from the 14–20 December 2026 notice. A failed Batch releases the hold 30 minutes before dinner starts. |
| Imported bills | Load a validated three-dish menu from **Scenarios**. See the [restaurant data guide](docs/restaurant-data.md) for what to capture and how to export. |
| Swiggy app Replay | The three Burger King item prices were transcribed from a Swiggy cart on 20 December 2026. The cart had four items. Single-item delivery, taxes, fees and total are unknown. The proposed ₹119 Batch price is a simulation. |
| Recorded Replay | Local, sanitized recordings take precedence over the matching app data. Recorded results carry their capture date. |
| Live | Server-side Food MCP over Streamable HTTP, using Swiggy OAuth with PKCE. An initial address lookup failure switches to Replay. Other live errors leave you in control of your cart. A cart update requires explicit permission to replace the real cart. |
| Simulated | The crowd, holds, charges, release, bulk dispatch, Captain scan and drop summary are simulated. The web app verifies the QR code on the server. The offline demo verifies it in the browser. No device camera or bank access is required. |
| State | Sessions use encrypted HTTP-only cookies. Active evenings and live cart references use process memory. Use a single running Node process for the demo. Restarts and multiple workers can lose state. |

The default threshold is `ceil(300 / (119 − 99)) + 5 = 20`. At 20 meals the modeled contribution is ₹100. These are planning assumptions. No campus survey, restaurant quote, on-time rate or mess plate displacement has been measured by this app.

## Configuration

| Variable | Purpose |
| --- | --- |
| `DEMO_PASSCODE` | Private entry code |
| `SESSION_SECRET` | Random secret with at least 32 characters |
| `BATCH_MCP_TOKEN` | Independent random bearer token for the five Batch tools |
| `APP_MODE` | Initial mode, normally `replay` |
| `SWIGGY_REDIRECT_URI` | Exact allowed callback, locally `http://localhost:3000/api/auth/swiggy/callback` |
| `SWIGGY_MCP_FOOD_URL` | Defaults to `https://mcp.swiggy.com/food` |
| `ALLOW_REAL_ORDERS` | Defaults to `false`. Enforced off on Vercel. The private checkout launcher enables this for localhost only. |

### Windows and local Live sessions

Use Node.js 24 LTS. On Windows, open **Start Swiggy.cmd** in the extracted project. Option **1** starts Live with payments disabled. Option **2** enables the separately confirmed single-meal checkout. From a terminal with dependencies installed, use `pnpm live` or `pnpm live:checkout` respectively. The launcher runs a production build, binds only to localhost, and prints a fresh session passcode. Keep that terminal open, visit [localhost:3000](http://localhost:3000) and sign in on Swiggy’s own page. Keep OTPs private. Close the terminal when finished.

For fee verification, select **Read my cart · Burger King** and a saved area. Follow the [three-bill guide](docs/restaurant-data.md). For checkout, select **Browse Burger King** or **Browse nearby biryani**. If the current cart is important, leave it untouched. The browse flow explicitly asks before replacing it.

The hosted site must use a callback approved by Swiggy. After approval, set `SWIGGY_REDIRECT_URI` to `https://swiggy-eight-mu.vercel.app/api/auth/swiggy/callback` in Vercel Production and redeploy. Keep Replay as the default and leave real orders disabled. Registration alone cannot verify the redirect after OTP.

### Live data and recording

Run the configured app at the exact callback origin. Choose **Live** from the mode menu and complete sign-in on Swiggy. Confirm a saved area. The app searches for an open restaurant and simple meals without required variants. Check the area carefully. Only proceed with a live cart if you intend to replace its contents.

To capture a recording in localhost development, turn on **Record safe fields locally** under **MCP log**, then restart the evening with the switch enabled. Select the intended address and visit each dish whose bill should replay. The server stores projected menu, area and pricing fields in ignored `fixtures/local/` files. Review the files before using them on another system. A recorded dish needs its own matching cart recording. Do not mix recordings from different restaurants.

For a single portable file, select each dish in the same Live session, then choose **Scenarios → Export bills**. The file is usable in both versions. See [restaurant data](docs/restaurant-data.md) for the price fields and privacy checklist.

Real checkout is optional and separate. The private **Real order** tab requires Live mode, one simple meal, an available payment method, a bill below ₹1,000 from the last five minutes, review of the saved address and total in Swiggy, and typing `PLACE`. If two addresses have the same masked label, complete checkout directly in Swiggy. The app offers pay on delivery or a Swiggy-hosted UPI payment link when available. After paying, return to the same tab and choose **Check payment**. Keep the page open until you verify the status in Swiggy. This can create a final order. The server rechecks the cart and locks the session before sending the request. It never retries placement automatically. Check Swiggy directly if the result is uncertain. An in-memory demo is unsuitable for unattended ordering or payment processing.

[Swiggy authentication](https://mcp.swiggy.com/builders/docs/start/authenticate/) · [Food order reference](https://mcp.swiggy.com/builders/docs/build/recipes/order-food/) · [UPI flow](https://mcp.swiggy.com/builders/docs/build/recipes/pay-with-upi/)

## Batch MCP

Use Streamable HTTP at `/api/mcp` with an `Authorization: Bearer <BATCH_MCP_TOKEN>` header. Set an optional `x-batch-session` header to a fresh random identifier for each independent run. The default run is shared by clients holding the bearer. The web app uses the same engine and tool handlers through its own session-protected route.

| Tool | Arguments |
| --- | --- |
| `list_batches` | `gateId: "gate-2"` |
| `join_batch` | `batchId`, `dishId` from the list and a pseudonymous `studentId` |
| `batch_status` | `batchId` |
| `decide_batch` | `batchId`. Advances to cutoff. Returns assigned bags and redemption codes for participants. |
| `verify_pickup` | `batchId`, `qrToken`. Advances to pickup and consumes the code. |

With the bearer token exported into your shell, inspect the tools locally.

```sh
pnpm dlx @modelcontextprotocol/inspector --cli http://localhost:3000/api/mcp --method tools/list --header "Authorization: Bearer $BATCH_MCP_TOKEN"
```

## Verification

```sh
pnpm test
pnpm build
pnpm typecheck
pnpm exec playwright install chromium
pnpm test:e2e
```

Playwright starts a local test server on port 3101 with test-only credentials. To use a system browser, set `CHROMIUM_PATH`. The suite covers all scenarios, mobile handover, the gate, order restrictions and the MCP tool lifecycle. No automated check submits a live order.
