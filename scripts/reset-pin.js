#!/usr/bin/env node
'use strict';
// Reset a forgotten PIN from the server:  npm run reset-pin -- 9845012345 1357
const { Users } = require('../server/db');
const { hashPin, WEAK } = require('../server/auth');
const { normalizePhone } = require('../public/i18n');

const [phoneArg, pin] = process.argv.slice(2);
const phone = normalizePhone(phoneArg);
if (!phone || !/^\d{4}$/.test(pin || '')) { console.error('Usage: npm run reset-pin -- <10-digit mobile> <4-digit PIN>'); process.exit(1); }
if (WEAK.has(pin)) { console.error('That PIN is too easy to guess; choose another.'); process.exit(1); }
const u = Users.byPhone(phone);
if (!u) { console.error('No account with that number.'); process.exit(1); }
Users.setPin(u.id, hashPin(pin));
console.log(`PIN reset for ${u.call_name || u.name || 'the account'} (••••••${phone.slice(-4)}). Logins unlocked.`);
