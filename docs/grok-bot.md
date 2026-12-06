# Grok bot: sending child details to HQ

The Grok bot already emails each purchaser after checkout to collect the personalisation. Once it has the answers, it sends them to HQ with one API call. Paste the instructions below into the bot's tools or system prompt, and give it the `AGENT_API_KEY` from Vercel.

---

**Tool: save_explorer_details**

When a purchaser replies with their child's details, send them to Little Letters HQ.

```
POST https://<HQ address>/api/v1/orders/<order number>/explorer
Authorization: Bearer <AGENT_API_KEY>
X-Actor: grok-bot
Content-Type: application/json
```

Body:

```json
{
  "explorer": { "first_name": "<child's first name exactly as it should be printed>", "age": <number, optional> },
  "start_date": "<YYYY-MM-DD the first letter should be posted; required for gifts>",
  "is_gift": <true if the purchaser is not the child's parent or carer>,
  "gift_from": "<how the gift should be signed, e.g. Nana and Pop; optional>",
  "ship_to": { "name": "...", "address1": "...", "address2": "...", "suburb": "...", "state": "SA|NSW|VIC|QLD|WA|TAS|ACT|NT", "postcode": "4 digits" }
}
```

Rules:

- The order number is in the Shopify order email (e.g. `#1042`). Send it with or without the `#`.
- Leave out `ship_to` if the letters go to the Shopify shipping address.
- **Two children on one order:** first call `GET /api/v1/orders/<order number>` to see the plans, then send one call per child with `"plan_id": <id>`.
- **Christmas Pack plus a membership** where the Christmas Pack goes to the purchaser (to put under the tree) but the letters go to the child: send the child's address with `"product_key": "annual-gift"` (or whichever membership they bought). Then send a second call with `"product_key": "christmas-package"` and the purchaser's address.
- Read the response. `plans[].missing` lists anything HQ still needs, such as "postal address". Ask the purchaser for it, then call again with just that.
- A 404 "Order not found" usually means Shopify hasn't delivered the order yet. Wait a few minutes and try again.
- Confirm the spelling of the child's name with the purchaser before sending. It is printed on every letter.

To find orders still waiting for details:

```
GET /api/v1/plans?status=awaiting_details
```

Each plan shows `order_number`, `email`, `product_label` and `missing`.
