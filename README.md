# Saathi — a voice companion for older people in India

**Version 1.6.3** · see [CHANGELOG.md](CHANGELOG.md)

Saathi is a phone app that someone can use just by talking. It is meant for people who live alone, whose children live far away, or who have lost their spouse or close friends.

- You talk to it out loud and it answers out loud. There is nothing to type and there are no menus.
- It speaks **Kannada, Hindi, Tamil, Telugu and English**, and it understands people who mix English into their own language.
- It remembers the person's life (family, food, routines) and asks about it later. For example: *"Did the holige turn out well?"*
- It always says that it is an AI. It never claims to be a family member, even when it speaks in a family member's recorded voice.
- When someone is in distress it responds with compassion. It shows big buttons to call family, 112 (emergency), Tele-MANAS 14416 and Elderline 14567.

```
 microphone ─► voice detection (VAD) ─► speech-to-text ─► AI companion + memory ─► text-to-speech ─► speaker
     ▲   (noise filter, pauses, barge-in)    Sarvam / OpenAI     Claude / OpenAI       Sarvam / ElevenLabs   │
     └──────────────────────────── listens again automatically, or stops when the person talks over it ────┘
```

---

## 1. Run it (5 minutes)

You need **Node.js 22.5 or newer** (Node 24 LTS recommended). There is nothing to compile: the database is the SQLite built into Node, so it installs the same way on Windows, macOS and Linux, with no Visual Studio or build tools.

```bash
npm install
cp .env.example .env      # then paste your API keys into .env (see section 2)
npm run check             # tests each key with a tiny real request
npm start                 # → http://localhost:3000
```

On Windows PowerShell, use `copy .env.example .env` instead of `cp`. If an earlier install failed, delete the `node_modules` folder and `package-lock.json` first, then run `npm install` again. If Windows says a folder can't be removed (EPERM), stop any running `npm run dev` and close VS Code's terminal, then retry.

To try it, open `http://localhost:3000` on the same computer in Chrome.

**On a phone:** browsers only allow the microphone on `https://` pages. Pick one:

- **Quick test:** run `npx cloudflared tunnel --url http://localhost:3000` (or `ngrok http 3000`) and open the https link it prints on the phone.
- **Permanent:** deploy to any Node host with HTTPS, such as Render, Railway, Fly.io, or a small VPS behind Caddy. Then open the site in Chrome on the phone and choose **⋮ → Add to Home screen**. It works like an app after that.

Without any keys the app runs in **demo mode**. You get canned replies and the phone's own voices, and a yellow banner says so. Use demo mode to see how the app flows, not to evaluate the conversation.

## 2. Recommended setup: OpenAI (one key)

Get an API key at **platform.openai.com → API keys**. API billing is separate from ChatGPT plans such as Go or Plus. Then put this in `.env`:
```
OPENAI_API_KEY=sk-...
```
That one key runs replies, listening and speaking. The startup message shows the model being used.

**Is Sarvam needed?** No. But adding `SARVAM_API_KEY` as well gives more natural **Indian-language voices and recognition**, and Saathi then uses Sarvam for listening and speaking automatically. OpenAI's voices are tuned for English, so Kannada, Tamil and Telugu sound accented. OpenAI also plans to retire its `gpt-4o-mini-tts` speech model on 6 January 2027.

## 2b. Running it for free

| Part | Free option | Notes |
|---|---|---|
| AI replies | **Google Gemini free tier**: `GEMINI_API_KEY=…` from aistudio.google.com/apikey | Rate-limited; Google may use free-tier prompts to improve its products |
| Listening (speech-to-text) | The phone's or Chrome's own recogniser (no key needed) | Works best in Chrome on Android, which needs the Google app |
| Speaking (text-to-speech) | The phone's own voices (no key needed) | Install the Kannada, Tamil or Telugu voice in the phone's Text-to-speech settings |
| Hosting | Your own PC, plus a free `cloudflared` tunnel for phones | The PC must stay on |

Optionally, add `SARVAM_API_KEY` and use Sarvam's free signup credits for better Indian voices while they last.

## 3. API keys: what each one does

| Key in `.env` | What it powers | Without it |
|---|---|---|
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` **or** `GEMINI_API_KEY` (free tier) | The companion's conversation and memory. **One is required for real use.** | Demo mode (canned replies) |
| `SARVAM_API_KEY` (**strongly recommended**) | Server-side speech-to-text (`saaras:v4`, code-mix mode, auto language detection, your family's names passed as key terms) and natural Indian voices (`bulbul:v3`) in all 5 languages | Falls back to the phone's built-in recogniser and voices. Many phones have no Kannada or Telugu voice installed, and talking over the companion only works by tapping. |
| `OPENAI_API_KEY` (approved for custom voices) **or** `ELEVENLABS_API_KEY` | **Personal voices**: a loved one's own voice, made from their 2–3 minute recording and their recorded permission | Standard voices only. The "Create personal voice" screen says exactly what is missing. |
| `TWILIO_*` or `ALERT_WEBHOOK_URL` | Automatic SMS or webhook to family contacts marked "alert me" during an emergency | The emergency buttons still work on the phone |
| `ACCESS_CODE` | Stops strangers using your server (and your API credit) | Anyone with the URL can create a user |

Where to get keys:
- Anthropic: console.anthropic.com
- Sarvam: dashboard.sarvam.ai
- ElevenLabs: elevenlabs.io (needs a paid plan that includes Instant Voice Cloning)
- OpenAI custom voices: only for OpenAI accounts that OpenAI has approved (contact OpenAI sales). The key also needs the `api.voices.write` permission.

For lower latency, set `ANTHROPIC_MODEL=claude-haiku-5-5`.

## 4. How it behaves

### Login (simple, spoken or tapped)
- The first screen shows the glowing orb, **"Log in with your voice"**, a microphone status pill and a language picker (EN, ಕನ್ನಡ, हिंदी, தமிழ், తెలుగు).
- Tap the button, press **Enter**, or, if the microphone was already allowed, just **say "Log in"**. Saathi asks for a **mobile number**: say it digit by digit in any of the 5 languages (*"ಒಂಬತ್ತು ಎಂಟು…"*, *"nau aath…"*, "double four" works too) tap it on the big keypad, or **type it** on the phone's or computer's keyboard. It reads a spoken number back to confirm.
- **Existing number:** it asks for the 4-digit **PIN**. After 5 wrong PINs, logins pause for 15 minutes.
- **New number:** it offers to create an account and asks for a PIN twice. Easy PINs like 1234 or 1111 are refused.
- Next time on the same phone it says **"Welcome back, <name>!"** with a big **Start talking** button. There is also a "Not you?" link, and **Log out** in ⚙︎ settings.
- **Forgotten PIN:** a paired family member resets it on `/family`, or the server owner runs `npm run reset-pin -- 9845012345 1357`.
- The login screen speaks with a soft female voice: Sarvam's **suhani** ("pleasant & soothing"). Change it with `LOGIN_VOICE=shruti` (sweet & melodious) or `roopa` (gentle & soothing) in `.env`. Without a Sarvam key, the phone's own female voice is used with a slightly higher, gentler pitch.
- Your voice is **not** used as a password. Saathi doesn't do voice biometrics, and the PIN is what protects the account. For a shared kiosk device with no login, set `ALLOW_GUEST=true`.
- Phones that used Saathi before logins existed keep their memories: the first account created on that phone is linked to them.

### Dashboard (after login)
- **Home** shows the orb, *"Namaskara, <name>! Who would you like to talk with today?"*, your **voice companion cards**, a big **Talk with …** button and hints like *"Talk to Meghana"*. The dashboard speaks the greeting, then listens once for a command; tap the orb to give another one.
- **Voice Profiles**: add a companion with a **photo**, **name**, **relationship** and **voice**. Each field can be spoken (🎤) or typed. You can edit or delete companions. The **voice library** lists ready-made voices with ▶ previews:
  - With `SARVAM_API_KEY`: 13 natural Indian voices, for example Tanya (friendly, the default), Suhani (soothing), Roopa (gentle), Anand (warm male) and Mani (calm male).
  - Always available: 4 phone voices (Friendly, Soft, Warm, Calm).
  - Personal voices, recorded with consent on `/family`, are marked separately.
- **Conversations**: history kept **separately for each companion**, with full transcripts. Raw text is deleted after `RETAIN_MESSAGES_DAYS`.
- **Memories**: what Saathi knows about you (shared by all companions) plus conversation summaries, each with a ✕ to delete.
- **Settings**: name, language, speed, volume, listening mode, more time to speak, typing, family code, sharing, log out.
- **Voice control** works on the dashboard and inside conversations:
  - *"Talk to Rohith"* or *"I want to talk to my daughter"* opens that companion.
  - *"Show my previous conversations"* opens history.
  - *"Add a new voice"* opens the add form.
  - *"Change my assistant voice"* opens the voice library.
  - *"Change my language"* asks which language, then confirms before changing.
  - *"Speak a little slower"* and *"Make your voice louder"* adjust speech.
- Companion profiles named after a real person say once a day that they are an **AI using that person's profile, not the person**. A personal voice is used only after the elder agrees to it.

### Voice setup (accounts from before v1.4 only)
1. The person taps the big screen once. Phones block sound and the microphone until a tap, so this is unavoidable.
2. Saathi says: *"Hello! I'm here to talk with you. How are you today?"*
3. It asks one question at a time:
   - **Language.** If the person answers in Kannada or Tamil, it notices and asks *"Shall we talk in Kannada?"*
   - **Name**, which it reads back to confirm.
   - **What to call them**, such as Amma, Appa, or *name*-avare.
   - **A woman's or a man's voice.**
   - **A name for the companion.** The default is Saathi.
   - **Speaking speed.**
4. At any step the person can say **"repeat"**, **"skip"** or **"go back / change"** in any of the five languages (*phir se, ಮತ್ತೆ, மீண்டும், మళ్ళీ…*).
5. Big buttons for the choices appear too. Anyone who prefers can press **⌨️ Type instead** and type the answers; this works for the whole conversation, not just setup.

### Conversation
- **Hands-free loop.** Saathi listens, replies, then listens again on its own. If the person stops talking, it waits about 30 seconds, gently says it's still there, and then pauses. After a minute of quiet it switches the microphone off.
- **Patient listening.** It allows 1.7 seconds of silence before deciding a sentence is finished, so slow speech and natural pauses are fine. Settings has *"Give me more time"*, which allows 2.6 seconds.
- **Interruptions.** If the person starts talking while Saathi is speaking, playback stops at once and their words are recorded from the first syllable, because it keeps 400 ms of audio from just before they started. Tapping the button also interrupts.
- **Style.** Replies are short, warm, and in the person's own language and mix. It asks one gentle follow-up question at a time, about family, food, childhood, festivals, old songs and the day's routine.
- **Spoken commands:** "slower", "louder", "repeat", "call Ravi", "speak only when I tap", "switch to Tamil", "use your normal voice", "bye".

### Memory
- Stored in SQLite (`data/saathi.db`). This includes:
  - profile details
  - facts with a category (family, food, health, hobby, routine, preference)
  - conversation summaries
  - follow-ups, such as *"made holige today"*, which Saathi asks about next session
- **No raw audio is stored.** Text turns are deleted after `RETAIN_MESSAGES_DAYS` (default 30). Summaries and facts are kept.
- The person can ask *"What do you remember about me?"*, correct a fact by just saying so, say *"forget about X"*, or say *"forget everything"*. That last one needs a spoken yes before anything is deleted.
- Settings (⚙︎) lists every memory with a big ✕ next to it.
- Family members **cannot** see conversation summaries unless the person turns on sharing in their own settings. Family can add notes, such as *"Arjun's exam is on 5 Dec"*.

### Real homes: TV, fans, traffic, other people
- The phone's own echo cancellation, noise suppression and automatic gain are switched on.
- A speech-band filter (120 Hz–4 kHz) removes fan rumble and hiss.
- The voice detector keeps learning the room's background noise level, and ignores coughs and clicks (anything under 350 ms of voiced sound).
- **Background speech:** the AI decides whether the words were meant for it. TV dialogue, ads and other people talking to each other are ignored silently, and listening continues. In very noisy homes, "Only after I tap" mode treats every tap as addressed to Saathi.
- **Unclear speech:** it asks the person to repeat instead of guessing. After repeated misses it suggests moving closer to the phone or turning down the TV.
- **Echo guard:** if the phone's speaker keeps setting off false interruptions, voice interruption turns itself off for that session. Tapping still works.
- **Errors and retries:**
  - Network or API timeout: it says *"I'm having trouble connecting… let me try again"* and retries once with the same recording. If that fails it says so and shows a big **Try again** button. These error phrases are saved ahead of time in the person's language and voice, so they still play when the internet is down.
  - Microphone permission denied: it explains out loud how to allow the microphone.

### Safety and family
- Before the AI runs, a keyword check in all five languages looks for signs of self-harm or a medical emergency (a fall, chest pain, trouble breathing, an intruder). The AI makes the final call.
- If it is real, the reply is compassionate and includes the helplines. A panel appears with big buttons:
  - 📞 the family contacts
  - 🚨 **112**
  - 💚 **Tele-MANAS 14416**, the free 24×7 mental-health helpline
  - 🤝 **Elderline 14567**, the national helpline for senior citizens
- If the SMS or webhook alert is set up, contacts marked "alert me" get a message. This happens at most once every 30 minutes, and Saathi tells the person it did.
- *"Call Ravi"* shows a huge green button that dials the saved number.
- It also gently warns about OTP or bank-call scams.
- Saathi is not a medical device and not a replacement for human care. The prompts tell it to say so and to encourage real contact with people.

### Personal voices (v1.6) — a loved one's own voice, with their permission
**Dashboard → Voice Profiles → 💗 Create personal voice** (or **Add Voice → Use their real voice**). One card per person; make as many as you like (up to 10, `MAX_PERSONAL_VOICES`).
1. **Who:** name, relationship, photo, and the language they usually speak.
2. **Their permission:** the voice owner ticks five boxes and **records themselves reading a sentence aloud**.
   - With OpenAI it is one of OpenAI's consent sentences (English or Hindi). OpenAI checks it word for word and checks it is the same person as the voice sample.
   - With ElevenLabs it is Saathi's own permission statement. The recording is kept privately on your server as proof.
3. **Their voice:** record 2–3 minutes now (with talk-about ideas on screen), or upload recordings — phone recordings, WhatsApp voice notes, MP3/M4A/WAV, several files at once. The browser joins them, shortens long pauses, measures the talking time and warns if it is too quiet or distorted.
4. **Create:** Saathi makes the voice and the companion card, then offers **▶ Listen** and **Talk with Ravi**.

Which service makes the voice (`VOICE_CLONE_PROVIDER=auto`):
- **OpenAI custom voices** if your OpenAI account is approved for them. OpenAI only accepts samples up to 60 seconds, so Saathi sends the clearest 55 seconds of the 2–3 minutes. Custom voices are then used through `gpt-4o-mini-tts` with `voice: { id }`. OpenAI allows up to 20 such voices per organisation.
- **ElevenLabs Instant Voice Cloning** if `ELEVENLABS_API_KEY` is set and OpenAI is not available. It gets the full 2–3 minutes. If OpenAI refuses (account not approved), Saathi switches to ElevenLabs automatically.
- If neither works, the screen explains why. Nothing pretends to work.

Rules that always apply:
- Only the person themselves can give permission, so a voice can only be made while they can record it. Saathi cannot make a voice of someone who cannot consent.
- The companion says once a day that it is an AI speaking in that person's voice, and never claims to be them.
- Deleting the card (or **Withdraw & delete** on the family page) deletes the voice at the service and revokes the consent. For OpenAI the consent is deleted, which revokes the voice. If it still shows under Audio → Voices in your OpenAI dashboard, you can remove it there too.
- If a personal voice fails to play, Saathi falls back to a standard voice instead of going silent.

### Familiar voice from another phone (family page)
1. On the **family page** (`/family`), the voice owner pairs with the 6-digit code shown in the person's ⚙︎ settings. It uses the same services and processing as above.
2. They must:
   - tick five consent statements: it is their own voice, they are 18 or older, they agree to the cloning, they understand it is an AI and must not pretend to be them, and they can withdraw;
   - **record themselves reading a consent statement aloud**. This is kept as evidence of consent.
3. Then they record or upload 2–3 minutes of natural speech. A reading passage is provided in each language.
4. The server creates the voice (OpenAI custom voice or ElevenLabs). The local samples are deleted unless `KEEP_VOICE_SAMPLES=true`.
5. The voice is **not used until the older person says "yes"**. Next session, Saathi asks: *"Ravi has recorded their voice… I will still be your AI companion, not Ravi. Would you like me to use this voice?"*
6. While the voice is in use:
   - It reminds them once a day that it is an AI.
   - It must never speak as that person. If someone seems confused, it gently corrects them.
   - If the cloned voice fails, it falls back to a standard voice instead of going silent.
7. **Withdraw & delete** on the family page deletes the voice at the service and marks the consent as revoked. Several family members can each add their own voice.

## 5. Tests

```bash
npm test               # 46 API, login, dashboard, personal-voice, consent and provider tests, all offline (external APIs are intercepted)
npm run test:browser   # needs Chrome + Python Playwright
```

The browser tests drive the real web app with Chrome's simulated microphone playing speech-like audio. They check that:
- a full voice login works (number, confirmation, new account, PIN twice), as does keypad login, wrong PIN, log out and "Welcome back";
- the voice detector finds the speech and sends WAV to the server;
- the onboarding moves forward;
- talking over the companion stops its playback;
- a network failure leads to spoken retries and a working "Try again" button;
- a denied microphone gets a spoken explanation;
- the whole "Create personal voice" flow works (permission recording, 2½-minute upload, voice created, companion speaks with the custom voice id).

## 6. Files

```
server/index.js        HTTP API (elder app, family page, TTS, memory, consent)
server/companion.js    prompt, reply parsing, memory updates, actions, safety enforcement, summaries
server/onboarding.js   spoken setup flow (repeat / skip / go back)
server/providers.js    Sarvam STT+TTS, Anthropic / OpenAI-compatible LLM, OpenAI custom voices, ElevenLabs cloning
server/personalvoice.js  personal voices: consent, sample processing, engine choice, cards, deletion
server/wav.js          WAV reading, pause shortening, best-55-seconds selection
public/personalvoice.js  "Create personal voice" screens (5 languages)
server/safety.js       5-language crisis keywords, helplines
server/db.js           SQLite schema
public/dashboard.js    dashboard: home, profiles, voice library, conversations, memories, settings, voice commands
server/voices.js       built-in voice library + previews
public/login.js        login screen: spoken/keypad mobile number + PIN, "say Log in"
public/app.js          voice loop, barge-in, retries, settings sheet
server/auth.js         accounts: phone + scrypt-hashed PIN, lockout, pre-login speech endpoints
public/audio.js        mic capture + VAD (AudioWorklet), WAV encoder, playback queue, browser STT fallback
public/i18n.js         all spoken phrases in 5 languages + word lists
public/family.html/js  family setup: contacts, notes, consent + voice recording
```

## 7. Before a public launch

- **Have native speakers review the Kannada, Tamil, Telugu and Hindi phrases** in `public/i18n.js` and the passages in `family.js`. The Hindi phrases avoid gendered first-person verbs on purpose, because the companion can have a male or a female voice.
- Serve it over HTTPS and set `ACCESS_CODE`. Back up `data/` and keep it private, because it holds personal memories.
- Check API data-retention terms with each provider and tell families about them. India's DPDP Act applies to the personal data you store.
- Test on the actual phones your users have:
  - Phone-recogniser mode needs Chrome and the Google app on Android.
  - Older iPhones work best with a Sarvam key.
- Pilot it with a few families and adjust `endSilenceMs` and the noise thresholds in `public/audio.js` using real recordings.
