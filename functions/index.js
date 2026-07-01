/* ============================================================
   functions/index.js
   THE AGRI WORLD — Cloud Functions

   sendCouponWhatsApp:
     Fires automatically every time a NEW document is created in
     the `sales` collection (i.e. every time an employee generates
     a sale + 4 coupons in the dashboard). It sends the customer a
     WhatsApp message containing their 4 referral coupon codes via
     the Meta WhatsApp Cloud API — no employee click needed.

   sendCouponImagesWhatsApp:
     Fires when an EXISTING sale document is updated and the
     `couponImages` field (4 public Storage URLs, one per coupon
     card) appears for the first time. The dashboard uploads these
     images in the background a moment AFTER the sale is created,
     so this has to be a separate update-trigger rather than part
     of the create-trigger above. Sends each of the 4 coupon card
     images as its own WhatsApp image-template message.

   Setup required (see README-WHATSAPP.md for full walkthrough):
     1. Create a Meta for Developers app with the WhatsApp product.
     2. Get a Phone Number ID and a permanent access token.
     3. Create + get approval for TWO message templates in Meta
        Business Manager:

          a) Text template (existing) — 3 placeholders:
             Template name: agri_world_coupons
             Body: "Hello {{1}}, thank you for your purchase of
                    {{2}}. Your 4 referral coupon codes are:
                    {{3}}"

          b) Image template (new) — IMAGE header + 1 body
             placeholder for the coupon code:
             Template name: agri_world_coupon_image
             Header: Image (upload any sample coupon image when
                     creating the template — it's just a sample
                     for Meta's review, the real image is sent
                     at send-time)
             Body: "Here is your referral coupon, {{1}}!"

     4. Store the access token + phone number id + both template
        names as Cloud Functions secrets (NOT in code, NOT in git):

          firebase functions:secrets:set WHATSAPP_TOKEN
          firebase functions:secrets:set WHATSAPP_PHONE_ID
          firebase functions:secrets:set WHATSAPP_TEMPLATE_NAME
          firebase functions:secrets:set WHATSAPP_IMAGE_TEMPLATE_NAME

     5. Deploy:
          cd functions && npm install
          firebase deploy --only functions
   ============================================================ */

const { onDocumentCreated, onDocumentUpdated } = require('firebase-functions/v2/firestore');
const { defineSecret } = require('firebase-functions/params');
const { logger } = require('firebase-functions');
const admin = require('firebase-admin');
const fetch = require('node-fetch');

admin.initializeApp();

// Secrets — set these via `firebase functions:secrets:set <NAME>`.
// They are NEVER committed to source control and are only
// injected into the function's environment at runtime.
const WHATSAPP_TOKEN = defineSecret('WHATSAPP_TOKEN');
const WHATSAPP_PHONE_ID = defineSecret('WHATSAPP_PHONE_ID');
const WHATSAPP_TEMPLATE_NAME = defineSecret('WHATSAPP_TEMPLATE_NAME');
const WHATSAPP_IMAGE_TEMPLATE_NAME = defineSecret('WHATSAPP_IMAGE_TEMPLATE_NAME');

/* Builds the customer's WhatsApp number in international format
   (E.164-ish, digits only, no '+') expected by the Cloud API.
   Indian 10-digit numbers get the 91 country code prefixed,
   matching how `waNum` is already built on the client side. */
function toWhatsAppNumber(phoneDigits) {
  const digits = String(phoneDigits || '').replace(/\D/g, '');
  if (digits.length === 10) return '91' + digits;
  return digits; // already has a country code (e.g. waNum field)
}

/* Shared helper: POST a message body to the WhatsApp Cloud API
   and return the parsed JSON response + whether it succeeded. */
async function sendWhatsAppMessage(phoneId, token, body) {
  const resp = await fetch(
    'https://graph.facebook.com/v20.0/' + phoneId + '/messages',
    {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + token,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    }
  );
  const result = await resp.json();
  return { ok: resp.ok, result };
}

exports.sendCouponWhatsApp = onDocumentCreated(
  {
    document: 'sales/{saleId}',
    secrets: [WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, WHATSAPP_TEMPLATE_NAME],
    region: 'us-central1'
  },
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const sale = snap.data();
    const saleId = event.params.saleId;

    const toNumber = toWhatsAppNumber(sale.waNum || sale.phone);
    if (!toNumber || toNumber.length < 11) {
      logger.warn('Skipping WhatsApp send — invalid phone for sale', saleId);
      await snap.ref.set({ waSent: false, waError: 'invalid_phone' }, { merge: true });
      return;
    }

    // Coupons can come from coupon1-4 fields or the coupons array —
    // support both so older/newer sale records both work.
    const coupons = [sale.coupon1, sale.coupon2, sale.coupon3, sale.coupon4]
      .filter(Boolean);
    const couponBlock = coupons.length
      ? coupons.join(', ')
      : (sale.coupon || '');

    const token = WHATSAPP_TOKEN.value();
    const phoneId = WHATSAPP_PHONE_ID.value();
    const templateName = WHATSAPP_TEMPLATE_NAME.value();

    const body = {
      messaging_product: 'whatsapp',
      to: toNumber,
      type: 'template',
      template: {
        name: templateName,
        language: { code: 'en' },
        components: [
          {
            type: 'body',
            parameters: [
              { type: 'text', text: sale.name || 'Customer' },
              { type: 'text', text: sale.machine || '-' },
              { type: 'text', text: couponBlock || '-' }
            ]
          }
        ]
      }
    };

    try {
      const { ok, result } = await sendWhatsAppMessage(phoneId, token, body);

      if (!ok) {
        logger.error('WhatsApp text send failed for sale', saleId, result);
        await snap.ref.set({
          waSent: false,
          waError: (result.error && result.error.message) || 'unknown_error',
          waSentAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        return;
      }

      logger.info('WhatsApp text sent for sale', saleId, result);
      await snap.ref.set({
        waSent: true,
        waMessageId: (result.messages && result.messages[0] && result.messages[0].id) || null,
        waSentAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

    } catch (err) {
      logger.error('WhatsApp text send threw for sale', saleId, err);
      await snap.ref.set({
        waSent: false,
        waError: err.message,
        waSentAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    }
  }
);

exports.sendCouponImagesWhatsApp = onDocumentUpdated(
  {
    document: 'sales/{saleId}',
    secrets: [WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, WHATSAPP_IMAGE_TEMPLATE_NAME],
    region: 'us-central1'
  },
  async (event) => {
    const before = event.data.before.data();
    const after = event.data.after.data();
    const saleId = event.params.saleId;

    // Only act the moment `couponImages` first appears — ignore
    // every other update to this sale (status changes, edits,
    // and our own waImagesSent/waSent writes from above).
    const hadImagesBefore = Array.isArray(before.couponImages) && before.couponImages.length > 0;
    const hasImagesNow = Array.isArray(after.couponImages) && after.couponImages.length > 0;
    if (hadImagesBefore || !hasImagesNow || after.waImagesSent) {
      return;
    }

    const toNumber = toWhatsAppNumber(after.waNum || after.phone);
    if (!toNumber || toNumber.length < 11) {
      logger.warn('Skipping WhatsApp image send — invalid phone for sale', saleId);
      await event.data.after.ref.set({ waImagesSent: false, waImagesError: 'invalid_phone' }, { merge: true });
      return;
    }

    const coupons = [after.coupon1, after.coupon2, after.coupon3, after.coupon4].filter(Boolean);
    const images = after.couponImages;

    const token = WHATSAPP_TOKEN.value();
    const phoneId = WHATSAPP_PHONE_ID.value();
    const imageTemplateName = WHATSAPP_IMAGE_TEMPLATE_NAME.value();

    let sentCount = 0;
    const errors = [];

    // Send one WhatsApp message per coupon image, one after another
    // (sequential, not parallel — keeps delivery order matching the
    // 4 coupon codes and avoids tripping the API's rate limits).
    for (let i = 0; i < images.length; i++) {
      const imageUrl = images[i];
      const couponCode = coupons[i] || ('Coupon ' + (i + 1));

      const body = {
        messaging_product: 'whatsapp',
        to: toNumber,
        type: 'template',
        template: {
          name: imageTemplateName,
          language: { code: 'en' },
          components: [
            {
              type: 'header',
              parameters: [
                { type: 'image', image: { link: imageUrl } }
              ]
            },
            {
              type: 'body',
              parameters: [
                { type: 'text', text: couponCode }
              ]
            }
          ]
        }
      };

      try {
        const { ok, result } = await sendWhatsAppMessage(phoneId, token, body);
        if (ok) {
          sentCount++;
        } else {
          const msg = (result.error && result.error.message) || 'unknown_error';
          errors.push(couponCode + ': ' + msg);
          logger.error('WhatsApp image send failed for sale', saleId, 'coupon', couponCode, result);
        }
      } catch (err) {
        errors.push(couponCode + ': ' + err.message);
        logger.error('WhatsApp image send threw for sale', saleId, 'coupon', couponCode, err);
      }
    }

    await event.data.after.ref.set({
      waImagesSent: sentCount === images.length,
      waImagesSentCount: sentCount,
      waImagesError: errors.length ? errors.join(' | ') : null,
      waImagesSentAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
  }
);
