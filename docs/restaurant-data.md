# Restaurant prices and individual bills

The campus menu already comes from JIIT’s Annapurna notice board for 14–20 December 2026. The restaurant and individual delivery bills are a separate data source.

## Included in Replay

The default menu uses three fully legible items from a Burger King cart in the Swiggy app on 20 December 2026. The displayed item prices include the visible offers. Restaurant ratings and fees for ordering each item separately were unavailable. No screenshots or personal details are stored in this project.

| Item | Displayed price before checkout fees |
| --- | ---: |
| Original Whopper Veg, burger only | ₹199 |
| 2 Veg Crunchy Tacos + Crispy Veg Burger | ₹179 |
| Crispy Veg Double Patty Burger | ₹79 |

The fourth item had a truncated name. The ₹632 checkout covers all four items. Dividing that total across dishes would give misleading results. The demo compares item prices to the proposed Batch price and leaves the solo total unknown. It does not claim a verified delivery saving or a restaurant partnership.

## Read three quotes from Swiggy

1. Launch the private app in quotes mode. On Windows, open **Start Swiggy.cmd** and choose **1**. Sign in to Swiggy. Choose **Read my cart · Burger King**, then the saved area you will use for all three bills.
2. In the Swiggy app on the same account, build a cart containing only the first dish above, quantity one, without extra add-ons. Return to Batch and select **Read my cart**. Repeat for the other two dishes using the same outlet and address. The reader issues no cart writes or order requests. If the cart does not sync across clients, use the manual option below.
3. Check the dish names, selected variants, charges and totals. Select **Export three bills**. This saves a JSON file with the prices for this session. Identifiers, address and payment details are excluded. The single-item subtotal supplies the item price for this read-only export.
4. In Replay choose **Scenarios → Import menu JSON** to use the file. Reloading the app restores the original menu. Live quotes can change with location, offers and time.

## Manual alternative

Use the Swiggy app with delivery set near JIIT Sector 62. Choose one open restaurant and three single-serving mains, including at least one vegetarian dish. No purchase is needed.

1. Capture the restaurant name and rating, dish names, veg markers, and listed prices. Multiple menu screenshots are fine.
2. Capture the expanded bill for **each dish separately**, quantity one, with no other items in the cart. Include the item subtotal, delivery fee, taxes, packaging, platform or other charges, discounts, and final amount payable.
3. Share the date and cropped screenshots. Hide your name, phone, personal address, payment details, and identifiers. Do not share an OTP, cookies or tokens.

Screenshots support a manual price comparison. They cannot establish that Food MCP returned those prices.

## Swiggy Food MCP recording

A single **Swiggy-Batch-menu.json** export is enough for the comparison. In a configured Live session, select an area and view each of the three offers one at a time. Only approve replacing your Swiggy cart if you intend to change it. Return to the menu with the back arrow between dishes. Under **Scenarios → Restaurant data**, use **Export bills (3/3)**. It exports the public restaurant name, rating, date and the three dish prices and totals. Review the file before sharing.

If you already have Food MCP output, the relevant parts are the restaurant name and rating from `search_restaurants`, the three corresponding dishes from `get_restaurant_menu` or `search_menu`, and the three matching `get_food_cart` pricing blocks. Each needs `item_total`, `delivery_charge`, `taxes_and_charges` and `to_pay`. Label the blocks with dish names. Omit private information. We do not need raw address results, order or payment calls.

## Load an export

In Replay, open **Scenarios → Import menu JSON**. On a phone, tap **Demo** first. Import starts a new evening. The session uses those bills across scenario restarts. **Restore original menu** switches back. Reloading the app also resets the import. The offline build keeps the file in the browser. The Next.js build sends its validated fields to the app’s own server to replay the selected dishes.

For manually transcribed prices, use the [example format](menu-format.example.json). The example contains illustrative values. Replace all three entries and the date. Use rupees as numbers without currency symbols. Put combined non-delivery fees and taxes in `taxes`. Use `discount` for the amount deducted. Each row must satisfy `total = item + delivery + taxes − discount`. The `price` field is the menu price, and `item` is the bill subtotal. Use the source “Swiggy app” for screenshots. Imported prices are labeled **Imported** even if the file came from a previous Live session.
