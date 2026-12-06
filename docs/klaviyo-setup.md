# Klaviyo: "your gift is on its way" emails

HQ sends events to Klaviyo, and Klaviyo flows send the emails. Use the **Little Letters Club** Klaviyo account, not Temple Day Spa's.

## 1. API key

1. In Klaviyo, open **Settings › API keys › Create private API key**. Name it "Little Letters HQ".
2. Give it these scopes:
   - **Events:** Full access (write)
   - **Profiles:** Full access (write)
   - Leave everything else as No access.
3. Paste the key into Vercel: **Project › Settings › Environment Variables › `KLAVIYO_PRIVATE_KEY`**. Then redeploy.
4. Test it: in **HQ › Setup & API › Klaviyo test**, send test events to your own email. The metrics **Pack Posted** and **Explorer Details Received** appear in **Analytics › Metrics** within a minute, so you can build the flows below before any real envelope is posted. Test events have `is_test` set to true; add a flow filter `is_test is not true` once you're done testing.

## 2. Flow: Pack Posted

**Flows › Create flow › Build your own** › trigger **Metric: Pack Posted**.

- Flow filter: none.
- Smart sending: **off**. These are service emails, and one purchaser can get two in a day (for example a Christmas Pack and a Month 1 pack).
- Mark the email as **transactional** if your account allows it, so purchasers who unsubscribed from marketing still get delivery notices.
- Add a **conditional split** on `is_gift` equals `true`:
  - **Yes** → Gift email (below)
  - **No** → Parent email (below)

### Event properties you can use

| Property | Example |
|---|---|
| `{{ event.explorer_name }}` | Charlie |
| `{{ event.pack_title }}` | Chapter 1: The Name in the Ledger / Pip's Christmas envelope |
| `{{ event.chapter }}` | 1 |
| `{{ event.series_title }}` | Season One · The Lost Explorer Society |
| `{{ event.posted_date_text }}` | Monday 7 December |
| `{{ event.arrival_text }}` | Australia Post letters usually arrive in 3–6 business days. |
| `{{ event.packs_posted }}` / `{{ event.packs_total }}` / `{{ event.packs_remaining }}` | 3 / 12 / 9 |
| `{{ event.is_final_pack }}` | true on the last Season One pack |
| `{{ event.gift_from }}` | Nana and Pop |
| `{{ event.ship_to_suburb }}`, `{{ event.ship_to_state }}` | Glenelg, SA |
| `{{ event.tracking_number }}` | only if you entered one |
| `{{ event.order_number }}` | #1042 |
| `{{ event.product }}` | annual-gift, monthly-explorer, christmas-package… |

### Gift email (purchaser is the gift giver)

**Subject:** {{ event.explorer_name }}'s letter is on its way
**Preview:** Pip hopped it to the post office on {{ event.posted_date_text }}.

> Hi {{ person.first_name|default:"there" }},
>
> Pip has just posted **{{ event.pack_title }}** to {{ event.explorer_name }}{% if event.ship_to_suburb %} in {{ event.ship_to_suburb }}{% endif %}. It went out on {{ event.posted_date_text }}. {{ event.arrival_text }}
>
> {% if event.product == "christmas-package" %}It's sealed in its own gift envelope marked "Open on Christmas morning", ready to go under the tree.{% elif event.is_final_pack %}This is the final letter of Season One. Thank you for giving {{ event.explorer_name }} a whole year of adventures.{% else %}That's letter {{ event.packs_posted }} of {{ event.packs_total }}. {{ event.packs_remaining }} more to come.{% endif %}
>
> Thank you for giving a gift that arrives in the letterbox and not on a screen.
>
> Paws and stamps,
> Pip and Indy
> Little Letters Club

### Parent email

**Subject:** Look out for Pip: {{ event.explorer_name }}'s next letter is on its way
**Preview:** {{ event.pack_title }} went out on {{ event.posted_date_text }}.

> Hi {{ person.first_name|default:"there" }},
>
> **{{ event.pack_title }}** is in the post to {{ event.explorer_name }}. It went out on {{ event.posted_date_text }}. {{ event.arrival_text }}
>
> {% if event.chapter == 1 %}This is the welcome pack: Pip's letter, Chapter 1 from Professor Finch's journal, a coded note, the Explorer Passport and the first piece of the Great Map. A Hint slip is folded in if they get stuck.{% else %}A postcard from Pip follows about two weeks later, so {{ event.explorer_name }} will know if they cracked the clue.{% endif %}
>
> Paws and stamps,
> Pip and Indy

Build both emails with the modules from the EDM design canvas (600 px column; darkened gold #8A6C30 / #7E6129 for text).

## 3. Optional flow: Explorer Details Received

Trigger **Metric: Explorer Details Received**. Properties: `explorer_name`, `explorer_no`, `product`, `is_gift`, `start_date`, `order_number`. Good for a "Thanks, Charlie's first letter goes out on {{ event.start_date }}" confirmation, or a Founding Explorer welcome that uses `explorer_no`.

## 4. Renewal prompt

When `is_final_pack` is true, the purchaser has just had the last Season One pack. Add a later branch (for example 10 days after) that offers to renew, or suggests the monthly plan after a 3-month gift (`product == "three-month-gift"`).
