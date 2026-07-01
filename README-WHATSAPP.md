# Automatic WhatsApp Coupon Delivery — Setup Guide

This adds **automatic** WhatsApp delivery of the customer's 4
referral coupons the moment an employee creates a sale — no
"Send via WhatsApp" button click needed. Two things go out
automatically, one after the other:

1. A **text message** with the customer's name, machine, and all
   4 coupon codes.
2. **4 separate image messages** — the actual coupon card image
   for each code, generated on the canvas the same way the
   employee dashboard already renders them.

Both run on **Firebase Cloud Functions** (`functions/index.js`)
that listen for changes in the `sales` collection and call the
**Meta WhatsApp Cloud API** directly.

> The old manual "Send via WhatsApp" button and the "Download
> coupon image" buttons in the employee/admin dashboards are left
> in place as a backup — they still work exactly as before, in
> case the automatic send ever fails or you want to re-send
> something yourself.

---

## Part A — One-time Meta setup

1. Go to **[developers.facebook.com](https://developers.facebook.com)**
   and log in / create an account.
2. **My Apps → Create App → use case "Other" → type "Business"**.
3. Inside the app, find **WhatsApp** in the left sidebar and click
   **"Set up"** to add the WhatsApp product.
4. Meta automatically gives you a **free test phone number** under
   *WhatsApp → API Setup*. Note down two values shown there:
   - **Phone Number ID** (a long numeric ID)
   - **Temporary access token** (valid 24 hrs — for testing only)
5. For a token that doesn't expire every day, go to
   **Business Settings → System Users**, create a system user with
   `whatsapp_business_messaging` permission, and generate a
   **permanent token** for it. Use this one in production.
6. **Test mode limit:** while still in development mode, Meta only
   lets you message up to **5 phone numbers** that you've manually
   added under *API Setup → To*. To message any customer, you must
   complete **Business Verification** (Meta Business Manager →
   Security Center) — this can take from a few hours to a few days.

### Create the two message templates

WhatsApp requires every business-initiated (non-reply) message to
use a **pre-approved template**. This project needs two: one for
the text summary, one for sending each coupon image.

**1. Text template** (customer name + machine + all 4 codes):

1. Go to **Business Manager → WhatsApp Manager → Message Templates**.
2. Click **Create Template**:
   - Name: `agri_world_coupons`
   - Category: `Utility` (transactional content like this is
     usually approved faster under Utility than Marketing)
   - Language: English
   - Body text — exactly 3 placeholders, in this order:
     ```
     Hello {{1}}, thank you for your purchase of {{2}}.
     Your 4 referral coupon codes are: {{3}}
     ```
3. Submit for review.

**2. Image template** (one coupon card image + its code):

1. **Create Template** again:
   - Name: `agri_world_coupon_image`
   - Category: `Utility`
   - Language: English
   - **Header type: Media → Image.** You'll be asked to upload a
     *sample* image for Meta's review — any coupon card screenshot
     works fine as the sample; the real image is swapped in at
     send-time by the Cloud Function.
   - Body text — exactly 1 placeholder:
     ```
     Here is your referral coupon, {{1}}!
     ```
2. Submit for review.

Approval for either template usually takes a few hours, sometimes
up to 1–2 days. You'll get an email when each is approved — check
status anytime in **WhatsApp Manager → Message Templates**.

> If you want different wording, just match `functions/index.js`'s
> `parameters` arrays to whatever placeholders your approved
> templates actually have.

---

## Part B — Connect it to this project

You'll need the **Firebase CLI** installed once on your computer:

```bash
npm install -g firebase-tools
firebase login
```

From inside the project folder (the same folder that has
`firebase.json`):

```bash
# 1. Install the Cloud Functions' dependencies
cd functions
npm install
cd ..

# 2. Store your Meta credentials as secrets
#    (never put these directly in code or git)
firebase functions:secrets:set WHATSAPP_TOKEN
firebase functions:secrets:set WHATSAPP_PHONE_ID
firebase functions:secrets:set WHATSAPP_TEMPLATE_NAME
firebase functions:secrets:set WHATSAPP_IMAGE_TEMPLATE_NAME
```

Each command will prompt you to paste in a value:
- `WHATSAPP_TOKEN` → the permanent access token from Part A
- `WHATSAPP_PHONE_ID` → the Phone Number ID from Part A
- `WHATSAPP_TEMPLATE_NAME` → `agri_world_coupons` (the text template)
- `WHATSAPP_IMAGE_TEMPLATE_NAME` → `agri_world_coupon_image` (the
  image template)

Then deploy:

```bash
firebase deploy --only functions
```

That's it. From now on, **every new sale created in the employee
dashboard automatically sends the customer**:
1. A WhatsApp text with all 4 coupon codes (right away)
2. 4 WhatsApp image messages, one per coupon card (a few seconds
   later, once the images finish uploading)

---

## How to check it's working

Go to **Admin Dashboard → All Sales**. There's now a **WhatsApp**
column on each row with two small stacked badges:

- **Text** — ✅ Sent / ⚠️ Failed (hover for the error) / … Pending
- **Images** — ✅ Sent / ⚠️ Failed (hover for the error and how
  many of the 4 went through) / … Pending

You can also check detailed logs anytime with:
```bash
firebase functions:log
```

## Costs

- Meta's WhatsApp Cloud API itself has **no monthly fee**.
- Each message is billed per-conversation after your free tier
  (varies by country; India is currently among the cheaper rates).
  Sending 5 messages per sale (1 text + 4 images) costs more than
  sending just 1, so factor that into your expected volume. Check
  current pricing at
  [business.whatsapp.com/products/platform-pricing](https://business.whatsapp.com/products/platform-pricing).
- Firebase Cloud Functions has its own small usage-based cost
  (typically negligible for this volume) — see
  [firebase.google.com/pricing](https://firebase.google.com/pricing).
