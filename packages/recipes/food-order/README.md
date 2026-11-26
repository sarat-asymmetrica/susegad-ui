# Food order

A menu and WhatsApp order builder for small food businesses (cafés, home bakers, beach shacks, market stalls). The page presents three clear sections in task order: how ordering works in three steps, the menu, and the generated WhatsApp order form.

It composes:

| Component | Role |
|---|---|
| `<sg-menu orderable>` | Dish sections with rupee prices, units, dietary tags, sold-out and ask-first status labels, quantity steppers, a **Clear order** control, and a sticky running total with **Review order** jump link |
| `<sg-wa-order>` | Order details form: **Delivery or pickup date** (enforcing `min-notice`), time slot, **Fulfilment** (delivery or pickup), delivery area, customer name, dietary notes, **Order notes**, live **Message preview**, and a WhatsApp `wa.me` send link |
| `<sg-field>` | Ruled text and textarea fields inside the order composer |

No manual event wiring is needed on the page: `<sg-wa-order for="menu">` locates `<sg-menu id="menu">` and listens for its `sg-change` event.

## Files

| File | Role |
|---|---|
| `index.html` | Main recipe page and demo. Accepts `?register`, `?theme`, and `?palette`. Uses sample business and dish data. |
| `recipe.js` | Imports both custom elements and sets `window.__ready` once skins and fonts settle. |
| `recipe.css` | Page layout styles for the header, step list, and two-column menu/order grid. |
| `recipe.test.js` | Verifies static consistency: matching composer and fallback phone numbers, business name in fallback message, valid `for`/`continue` IDs, accurate Indian rupee formatting, and honest copy. |
| `recipe.check.mjs` | Browser end-to-end checks on mobile and keyboard: item selection, form completion, decoded `wa.me` payload matching preview, no-JS fallback, reading order, contrast, and WCAG 2.2 AA axe checks. |

## Customising for a real shop

Update four parts of `index.html`:

1. Edit the dishes inside `<sg-menu>` or generate the markup from your own data with `menuHTML()` from `menu.core.js`.
2. Set `number`, `business`, `min-notice` (hours), `areas`, and `slots` on `<sg-wa-order>`.
3. Update the fallback `<a>` inside `<sg-wa-order>` using `waLink(number, text)` from `wa-order.core.js` so it matches `number`; `recipe.test.js` verifies they do not drift.
4. Adjust the three ordering steps if your fulfilment flow differs (for example, pickup-only or a different notice period).

## Without JavaScript

The menu renders as a standard readable list with prices, units, dietary tags, and status labels. The order section displays a single fallback `wa.me` link styled as the primary action button (`"Hello Sample Pasta Studio! I would like to order. What is available?"`), avoiding any inert form controls or buttons.

## Accuracy & confirmation boundary

The page never claims an order has been placed. It states `"Nothing is final until we reply and confirm"` in the steps and displays `"Opened in WhatsApp. Send the message to confirm."` after the user clicks **Send on WhatsApp**, because the site cannot observe whether the WhatsApp message was actually sent, process payments, or hold live inventory.
