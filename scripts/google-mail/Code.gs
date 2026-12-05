/**
 * Emails the website's enquiries to the team from your own Gmail. Free, no domain needed.
 *
 * It can only write to the addresses in TEAM (the first one is the owner) and stops
 * after DAILY_LIMIT messages a day, so the address of the web app is of little use to anyone else.
 * Keep that address private all the same: put it only in Render as MAIL_SCRIPT_URL.
 *
 * script.google.com > New project, paste, Save, then Deploy > New deployment > Web app
 * (Execute as: Me, Who has access: Anyone) and allow access.
 */
var TEAM = ['rushikeshnargale11@gmail.com', 'rutujanargale2@gmail.com'];
var DAILY_LIMIT = 50;

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var to = [].concat(data.to).map(function (a) { return String(a).trim().toLowerCase(); }).filter(function (a) { return TEAM.indexOf(a) >= 0; });
    if (!data.subject || !data.text) return reply({ ok: false, error: 'missing fields' });
    var text = String(data.text);
    if (!to.length) {
      // a new enquiry must not get lost because of a mistyped address in the admin
      if (String(data.subject).indexOf('New ') !== 0) return reply({ ok: false, error: 'address not allowed' });
      to = [TEAM[0]];
      text = 'The website tried to send this to: ' + data.to + ' (check Admin > Settings > Email notifications)\n\n' + text;
    }

    var cache = CacheService.getScriptCache();
    var key = 'sent-' + new Date().toISOString().slice(0, 10);
    var count = Number(cache.get(key) || 0);
    if (count >= DAILY_LIMIT) return reply({ ok: false, error: 'daily limit reached' });
    cache.put(key, String(count + 1), 21600);

    var options = { name: 'RushiTech.AI website' };
    if (data.replyTo) options.replyTo = String(data.replyTo).slice(0, 200);
    MailApp.sendEmail(to.join(','), String(data.subject).slice(0, 200), text.slice(0, 10000), options);
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

/** Run once from the editor to grant the permission and check that mail arrives. */
function test() {
  MailApp.sendEmail(TEAM[0], 'Website mail test', 'Mail from Apps Script works.');
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
