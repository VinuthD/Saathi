'use strict';
// Optional family alerts during an emergency. Only contacts the family explicitly marked
// "alert me in an emergency" are messaged, at most once every 30 minutes per user.
const config = require('./config');
const { Contacts } = require('./db');

const lastAlert = new Map();

async function alertFamily(user, level, excerpt) {
  const targets = Contacts.list(user.id).filter((c) => c.alert_on_emergency);
  const channels = !!config.alerts.webhookUrl || !!(config.alerts.twilioSid && config.alerts.twilioToken && config.alerts.twilioFrom);
  if (!targets.length || !channels) return { sent: false, reason: !targets.length ? 'no_alert_contacts' : 'no_channel' };
  const prev = lastAlert.get(user.id) || 0;
  if (Date.now() - prev < 30 * 60 * 1000) return { sent: false, reason: 'rate_limited' };
  lastAlert.set(user.id, Date.now());

  const who = user.call_name || user.name || 'your family member';
  const what = level === 'self_harm' ? 'said something that suggests they may be thinking about harming themselves'
    : level === 'medical' ? 'may be having a medical emergency (for example a fall or chest pain)'
    : 'may be in danger';
  const text = `Saathi alert: ${who} ${what}. Please call them now. If you cannot reach them, call 112. (Automated message from their AI companion app.)`;

  const results = [];
  if (config.alerts.webhookUrl) {
    results.push(fetch(config.alerts.webhookUrl, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'saathi_emergency', level, user: who, message: text, excerpt: String(excerpt || '').slice(0, 200), contacts: targets.map((c) => ({ name: c.name, phone: c.phone })) }),
    }).then((r) => r.ok));
  }
  if (config.alerts.twilioSid) {
    const auth = Buffer.from(`${config.alerts.twilioSid}:${config.alerts.twilioToken}`).toString('base64');
    for (const c of targets) {
      results.push(fetch(`https://api.twilio.com/2010-04-01/Accounts/${config.alerts.twilioSid}/Messages.json`, {
        method: 'POST', headers: { Authorization: `Basic ${auth}`, 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ To: c.phone, From: config.alerts.twilioFrom, Body: text }),
      }).then((r) => r.ok));
    }
  }
  const settled = await Promise.allSettled(results);
  const ok = settled.some((s) => s.status === 'fulfilled' && s.value);
  return { sent: ok, contact: targets[0].name };
}

module.exports = { alertFamily };
