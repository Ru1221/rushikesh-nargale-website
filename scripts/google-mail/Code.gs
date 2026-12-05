/**
 * Sends the website's enquiry emails from your own Gmail. Free, no domain needed.
 *
 * 1. script.google.com > New project, paste this file, Save.
 * 2. Project Settings > Script properties: add MAIL_SECRET with a long random text of your choice.
 * 3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Deploy and allow access.
 * 4. In Render > Environment add MAIL_SCRIPT_URL (the web app URL) and MAIL_SCRIPT_SECRET (the same text).
 */
function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var secret = PropertiesService.getScriptProperties().getProperty('MAIL_SECRET');
    if (!secret || data.secret !== secret) return reply({ ok: false, error: 'not allowed' });

    var to = [].concat(data.to).filter(String).slice(0, 5).join(',');
    if (!to || !data.subject || !data.text) return reply({ ok: false, error: 'missing fields' });

    var options = { name: 'RushiTech.AI website' };
    if (data.replyTo) options.replyTo = String(data.replyTo);
    MailApp.sendEmail(to, String(data.subject).slice(0, 200), String(data.text).slice(0, 10000), options);
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

/** Run this once from the editor to grant the permission and check that mail arrives. */
function test() {
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Website mail test', 'Mail from Apps Script works.');
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
