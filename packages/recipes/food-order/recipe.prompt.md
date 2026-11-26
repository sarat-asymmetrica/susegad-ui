# Food order

*A menu and WhatsApp order composer for small food businesses.*

## The prompt

Build an ordering page for a small food business (café, home baker, beach shack) whose customers normally order over direct messages. Compose it purely from Susegad UI components. Open with the business name, heading ("Order fresh pasta"), and a brief explanation of the 24-hour notice requirement and WhatsApp confirmation flow. Follow with "How ordering works" as a three-step ordered list: select items, add delivery details, and send on WhatsApp (making clear that nothing is final until confirmed by reply). Below that, place the menu and order composer in a responsive two-column layout. Use `<sg-menu orderable>` for dish sections with Indian-grouped rupee prices, units, short descriptions, dietary tags with glyphs (`egg-less`, `veg`, `vegan`, `contains nuts`, `spicy`), sold-out and ask-first status indicators, quantity steppers, a **Clear order** button, and a sticky total bar with a **Review order** link. Pair it with `<sg-wa-order for="menu">` configured with the business phone number, name, `min-notice` in hours, delivery areas, and time slots, keeping a plain `wa.me` fallback link inside so the page degrades cleanly without JavaScript. Label the sample data clearly as placeholder demo content. Support all three visual registers (`quiet`, `warm`, `playful`) and verify mobile layout, reduced motion, keyboard navigation, and no-JS behaviour.

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Pure component composition | Zero custom wiring | `recipe.js` imports `menu.js` and `wa-order.js` and signals readiness; all layout lives in `index.html` and `recipe.css`. |
| Automatic menu-to-composer sync | ID + event binding | `<sg-wa-order for="menu">` listens for `sg-change` on the document and reads `menu.order` on connect. |
| Single primary CTA with fallback | Progressive enhancement | `<a class="sg-wa-send">` inside `<sg-wa-order>` is styled as the primary button both with and without JavaScript. |
| Readable without JavaScript | Semantic HTML baseline | Menu dishes are `<ul>`/`<li>` items, steps are an `<ol>`, and the order composer degrades to the fallback `wa.me` link. |
| 24-hour minimum notice | `min-notice` attribute | Enforces `now + 24 hours` in local device time and displays the earliest valid date if an earlier date is selected. |
| Never claim order placement | Accurate status copy | Steps state `"Nothing is final until we reply and confirm"`; composer shows `"Opened in WhatsApp. Send the message to confirm."`; tests scan for `"placed"`, `"booked"`, and `"received"`. |
| Sample data disclosure | Demo footer | "Sample Pasta Studio" uses demo dishes and a placeholder phone number, noted in the footer. |
