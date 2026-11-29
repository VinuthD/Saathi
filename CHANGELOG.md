# Saathi — version history

## v1.6.3
- "The voice service could not create the voice" now says **why**: Saathi reads ElevenLabs' own reason and explains the fix in plain words. Covered: plan without Instant Voice Cloning, no free voice slots, a key without "Voices: Write" permission, a wrong key, no credits, an unusable recording. Anything else shows ElevenLabs' exact message.
- For plan or key problems the error screen offers **Create voice ↻** (try again after fixing, without recording again) instead of sending you back to re-record.

## v1.6.2
- **The `.env` file now always wins** over a key of the same name set in Windows / PowerShell. Before, a Windows value silently overrode your `.env` edits. A warning shows when both exist.
- `npm run check` and the startup message now show, for each key: where it came from, its first and last 4 characters, its length, and obvious problems: a stray character such as `~`, or an ElevenLabs key ID pasted instead of the `sk_…` key.
- Automated tests never read your real `.env`.

## v1.6.1
- Fix: OpenAI speech-to-text refused audio whose file name didn't match its format ("This model does not support the format you provided"). Audio is now named by its real type (mp3, wav, webm, ogg, m4a). This showed up in `npm run check`, which sends MP3 test audio.
- `npm run check` now also tells you whether personal voices work: OpenAI custom voices switched on for your account, ElevenLabs, or what is missing.

## v1.6.0 — Personal voices
- **Create personal voice** (Voice Profiles page, or Add Voice → "Use their real voice"): name, relationship, photo, the voice owner's recorded permission, and 2–3 minutes of their voice. The result is a companion card that talks in that voice. You can have several (one per loved one).
- Record now with on-screen "talk about" ideas and a live level meter, or upload recordings: phone recordings, WhatsApp voice notes, MP3/M4A/WAV, several files at once. Pauses are shortened, talking time is measured, and too-quiet or distorted audio gets a warning.
- **OpenAI custom voices** supported (for OpenAI accounts approved for them): OpenAI consent sentence in English or Hindi, the clearest 55 seconds sent (OpenAI's limit is 60 s), speech via `voice: { id }`.
- ElevenLabs still supported. It gets the full sample and is used automatically if OpenAI refuses.
- Clear messages when no service can make voices. Deleting a card deletes the voice and withdraws consent at the service. Renaming a card renames the voice.
- Family page uses the same services and processing, and no longer replaces a previous family voice (each family member can add theirs).
- A personal voice that fails to play now falls back to a standard voice with any provider (before: only with Sarvam).
- New tests: `test/personalvoice.test.js`, `test/personalvoice-eleven.test.js`, `test/browser_personalvoice.py`.

## v1.5.1
- `.env` reading now tolerates Notepad's "Unicode" (UTF-16) format, a BOM, spaces around `=`, quotes and trailing spaces (a trailing space used to make the key look invalid)
- When no key is found, the startup message explains each `…_KEY` line it saw (read OK / empty / ignored), never showing the values

## v1.5.0 — OpenAI-first
- **One OpenAI API key now runs everything**: replies, listening (gpt-4o-mini-transcribe) and speaking (gpt-4o-mini-tts with a warm, Indian-accent instruction). Sarvam becomes optional.
- Works with current OpenAI models: modern request parameters (`max_completion_tokens`, `reasoning_effort`), automatic adaptation if a model rejects a parameter, and automatic choice of the first model your key can access (`OPENAI_MODELS` list). The model in use is shown at startup.
- 10 OpenAI voices added to the voice library (Coral, Shimmer, Sage, Nova, Marin, Ash, Cedar, Ballad, Echo, Onyx); soft OpenAI voice on the login screen when Sarvam isn't configured
- OpenAI-compatible services (Groq, OpenRouter…) keep the classic request format and never receive audio

## v1.4.4
- Fix long "Thinking…" waits: a slow AI answer is no longer retried (that doubled the wait); worst case is now ~20 s, then a clear message
- Gemini: minimal "thinking" for faster replies (`GEMINI_REASONING=minimal|low|off`), automatic fallback if a model rejects the setting
- Clear message when Gemini's free-tier quota is hit (instead of "no credit"), with the model name and Google's own words
- "Still thinking… one moment" after 8 s; server window logs slow AI replies with their time

## v1.4.3
- Startup shows where the `.env` file was looked for, whether it was found (or saved as `.env.txt`), and which keys were detected

## v1.4.2
- **Free option:** Google Gemini (free tier) for the AI replies — just set `GEMINI_API_KEY` (key from aistudio.google.com/apikey). Model can be changed with `GEMINI_MODEL`.

## v1.4.1
- Example text left in `.env` (e.g. `paste-your-anthropic-key-here`) is now ignored instead of being sent as a key
- Startup self-check: the server window says immediately whether the AI key works (✓ / ✗ with the reason)
- When the AI service fails, the conversation screen shows a short explanation (wrong key, no credit, no internet…)
- AI friend shows the orb avatar instead of a letter in the conversation header

## v1.4.0
- **Dashboard after login** (no setup guide): sidebar with Home, Conversations, Voice Profiles, Memories, Settings; mic status, language picker and avatar at the top; bottom tabs on phones
- After signing up, only one question: "What would you like me to call you?" (spoken or typed)
- **Voice companion profiles**: photo, name, relationship and voice; tap to select, ▶ to hear, "Talk with …"
- **Built-in voice library** with previews: 13 natural Sarvam voices (friendly default: Tanya; warm male: Anand) when `SARVAM_API_KEY` is set, plus 4 tuned phone voices that always work; standard vs personal (cloned) voices clearly marked
- **Separate conversation history per profile**; Conversations page with transcripts, filtered by profile
- Family profiles say once a day that they are an AI, not the real person
- **Voice control**: "Talk to Meghana", "I want to talk to my daughter", "Show my previous conversations", "Add a new voice", "Change my assistant voice", "Change my language" (asks which, then confirms), "Speak slower", "Make your voice louder"; also works mid-conversation
- Smaller, tidier UI components overall

## v1.3.0
- Login: type the mobile number and PIN on the phone or computer keyboard (Enter to start/submit, Backspace, Y/N)
- "⌨️ Type instead" option for setup and conversation
- Soft female voice on the login screen (Sarvam `suhani`, configurable with `LOGIN_VOICE`)
- More animation: drifting background glows, orb shimmer, orbit rings, sparkles, orb reacting to the voice, entrance effects

## v1.2.0
- Login screen in the approved design (orb, mic status, language picker)
- Login by voice or keypad: mobile number + 4-digit PIN, new-account creation, lockout, "Welcome back", log out
- Family page: reset a forgotten PIN; `npm run reset-pin`

## v1.1.0
- No native build step: built-in Node SQLite (fixes Windows install errors); multer 2

## v1.0.0
- First release: voice onboarding, STT → AI → TTS loop, memory, safety, family page, familiar-voice cloning with consent
