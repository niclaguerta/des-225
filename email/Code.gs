/* ============================================================
   Emails a photo from the gallery to a visitor.
   Paste this whole file into a Google Apps Script project owned by the exhibit Gmail
   account, then Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
   Setup steps are in README.md under "Email a photo".

   Nothing is stored: each address is used once to send that photo, then forgotten.
   Gmail allows about 100 of these emails a day on a regular account.
   ============================================================ */

// Must match EMAIL_KEY in gallery.html. Stops random visitors to this address from using it.
const EMAIL_KEY = "1Lfv3rP-ozw2W8psVdLVJoOJ";

// What the email says. Change these freely.
const SENDER_NAME = "Nicole Laguerta";
const SUBJECT = "Look at you go! 📸";
const MESSAGE = "Thanks for striking a pose! Here's your photo from the installation.";

// Your signature, copied from Gmail (Settings > Signature), shown under the photo
const SIGNATURE_LINES = ["Nicole Laguerta", "Master of Fine Arts Student in Design", "University of California, Davis"];
const SIGNATURE_HTML =
  '<div style="font-family:\'Times New Roman\',Times,serif;color:#000;margin-top:16px">' +
  '<div style="font-size:18px;font-weight:bold">Nicole Laguerta</div>' +
  '<div style="font-size:14.67px">Master of Fine Arts Student in Design</div>' +
  '<div style="font-size:14.67px">University of California, Davis</div>' +
  '</div>';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_RECIPIENTS = 5; // per Share, so a typo or prank can't use up the daily limit
const EMAIL_PATTERN = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

// Takes { key, emails: [...], photo, filename } (or a single "email") and sends each address its
// own copy, so nobody sees the others' addresses. Replies with which addresses got it and which didn't.
function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.key !== EMAIL_KEY) return reply({ ok: false, error: "Not allowed." });

    const list = [].concat(data.emails || data.email || []).map((a) => String(a).trim()).filter(Boolean);
    const emails = list.filter((a, i) => list.findIndex((b) => b.toLowerCase() === a.toLowerCase()) === i);
    if (!emails.length) return reply({ ok: false, error: "Type at least one email address." });
    if (emails.length > MAX_RECIPIENTS) return reply({ ok: false, error: `Up to ${MAX_RECIPIENTS} addresses at a time, please.` });

    const bytes = Utilities.base64Decode(String(data.photo || ""));
    if (!bytes.length || bytes.length > MAX_PHOTO_BYTES) return reply({ ok: false, error: "The photo is missing or too large." });

    const name = String(data.filename || "photo.jpg").replace(/[^\w.-]/g, "_");
    const photo = Utilities.newBlob(bytes, "image/jpeg", name);

    const sent = [];
    const failed = [];
    for (const to of emails) {
      if (!EMAIL_PATTERN.test(to)) { failed.push({ email: to, error: "doesn't look like an email address" }); continue; }
      if (MailApp.getRemainingDailyQuota() < 1) { failed.push({ email: to, error: "today's email limit is used up" }); continue; }
      try {
        MailApp.sendEmail({
          to: to,
          subject: SUBJECT,
          name: SENDER_NAME,
          body: MESSAGE + "\n\n" + SIGNATURE_LINES.join("\n"),
          htmlBody: `<p>${MESSAGE}</p><p><img src="cid:photo" alt="Your photo" style="max-width:100%"></p>${SIGNATURE_HTML}`,
          inlineImages: { photo: photo },
          attachments: [photo],
        });
        sent.push(to);
      } catch (err) {
        failed.push({ email: to, error: String(err) });
      }
    }
    return reply({ ok: sent.length > 0, sent: sent, failed: failed, remaining: MailApp.getRemainingDailyQuota(),
      error: sent.length ? undefined : "Couldn't send: " + failed.map((f) => `${f.email} (${f.error})`).join(", ") });
  } catch (err) {
    return reply({ ok: false, error: "Couldn't send: " + err });
  }
}

// Opening the web app address in a browser shows this, so you can check the deployment works
function doGet() {
  return reply({ ok: true, ready: true, emailsLeftToday: MailApp.getRemainingDailyQuota() });
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
