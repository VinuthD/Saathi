/* Saathi — "Create a personal voice" (v1.6).
 * A loved one gives 2–3 minutes of their own voice (record now, or upload phone recordings / WhatsApp
 * voice notes) plus their recorded permission. Saathi makes a synthetic copy with OpenAI custom voices
 * (or ElevenLabs) and a companion card with their name, relationship and photo.
 * The companion always says it is an AI using their voice; it never claims to be the person. */
(function () {
  'use strict';
  const A = window.SaathiAudio; const I = window.SAATHI_I18N;
  const $ = (id) => document.getElementById(id);
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const token = () => localStorage.getItem('saathi.token') || '';
  const CHECKS = ['isOwner', 'isAdult', 'consentsToClone', 'understandsAI', 'canWithdraw'];

  const T = {
    en: {
      title: 'Create a personal voice', intro_1: 'Who it is — name, relationship and photo', intro_2: 'Their permission, in their own voice', intro_3: '2–3 minutes of them talking — record now or upload recordings',
      intro_note: 'Only the person themselves can give permission, so they need to be here to record it (or use the family page from their own phone). Saathi will always say it is an AI speaking in their voice — never that it is really them.',
      engine_openai: 'Made with OpenAI custom voices', engine_elevenlabs: 'Made with ElevenLabs voice cloning', start: "Let's start", next: 'Next', back: 'Back', cancel: 'Cancel',
      who_h: 'Whose voice is it?', name: 'Their name', relation: 'Relationship', photo: 'Photo', lang_q: 'Language they usually speak',
      perm_h: '{name}’s permission', perm_sub: '{name} should tick these boxes and then read the sentence aloud.',
      c_isOwner: 'I am {name}, and this is my own voice.', c_isAdult: 'I am 18 years or older.', c_consentsToClone: 'I agree that Saathi may make a synthetic copy of my voice.', c_understandsAI: 'I understand it is an AI and must never pretend to be me.', c_canWithdraw: 'I know this voice can be deleted at any time.',
      read_aloud: 'Now read this aloud, exactly as written:', read_note_phrase: 'OpenAI checks this sentence word for word, and checks that it is the same person as the voice recording.', read_note_statement: 'This recording is kept privately as proof of permission.',
      rec: '● Record', stop: '■ Stop', rerec: '● Record again', recording: 'Recording… {t}', perm_ok: 'Permission recorded ({s} s) ✓', perm_short: 'Too short — please read the whole sentence.',
      voice_h: '{name}’s voice', voice_sub: 'Best: 2–3 minutes of natural talking in a quiet room. Only {name}’s voice — no TV, music or other people.',
      tab_rec: '🎤 Record now', tab_up: '📁 Upload recordings', up_hint: 'Choose one or more files: phone recordings, WhatsApp voice notes, MP3, M4A, WAV…', choose_files: 'Choose files',
      talk_about: 'Talk about anything. Some ideas:', so_far: 'Speech so far: {t}', need_more: 'At least {min} seconds needed — 2 to 3 minutes is best.', good: 'Good — {t} of speech ✓', great: 'Great — {t} of speech ✓✓',
      too_quiet: 'This sounds very quiet. Hold the phone closer.', too_loud: 'This sounds distorted. Hold the phone a little further away.', remove: 'Remove', piece_rec: 'Recording {n}', processing: 'Checking the recording…',
      openai_note: 'OpenAI uses the clearest {s} seconds; the rest is not uploaded.', create: 'Create voice', creating: 'Making {name}’s voice… this can take up to a minute.',
      done_h: '{name}’s voice is ready 💗', done_sub: 'When you talk, Saathi will gently remind you that it is an AI speaking in {name}’s voice.', listen: '▶ Listen', talk: 'Talk with {name}', close: 'Close',
      err_mic: 'Please allow the microphone to record.', err_read: 'Could not read that recording. Try another file.', na_h: 'Personal voices are not switched on yet', standard_instead: 'Choose a standard voice instead',
      name_needed: 'Please type their name.', checks_needed: 'Please tick all the boxes.', perm_needed: 'Please record the permission sentence.', fix: 'Go back and fix it',
      prompts: ['Your childhood home and your village or town', 'A festival you love and how the family celebrates it', 'Your favourite food and how it is made', 'A happy or funny memory with {elder}', 'What you did today, from morning until now', 'Advice you would give to the grandchildren'],
    },
    hi: {
      title: 'निजी आवाज़ बनाएँ', intro_1: 'कौन हैं — नाम, रिश्ता और फ़ोटो', intro_2: 'उनकी अनुमति, उन्हीं की आवाज़ में', intro_3: 'उनकी 2–3 मिनट की बातचीत — अभी रिकॉर्ड करें या रिकॉर्डिंग अपलोड करें',
      intro_note: 'अनुमति सिर्फ़ वही व्यक्ति दे सकते हैं, इसलिए उन्हें रिकॉर्ड करने के लिए यहाँ होना होगा (या वे अपने फ़ोन से फ़ैमिली पेज इस्तेमाल करें)। साथी हमेशा बताएगा कि यह उनकी आवाज़ में बोलता AI है — कभी नहीं कहेगा कि सच में वही हैं।',
      engine_openai: 'OpenAI कस्टम वॉइस से बनी', engine_elevenlabs: 'ElevenLabs वॉइस क्लोनिंग से बनी', start: 'शुरू करें', next: 'आगे', back: 'पीछे', cancel: 'रद्द करें',
      who_h: 'यह किसकी आवाज़ है?', name: 'उनका नाम', relation: 'रिश्ता', photo: 'फ़ोटो', lang_q: 'वे आमतौर पर कौन सी भाषा बोलते हैं',
      perm_h: '{name} की अनुमति', perm_sub: '{name} ये बॉक्स टिक करें और फिर नीचे का वाक्य ज़ोर से पढ़ें।',
      c_isOwner: 'मैं {name} हूँ, और यह मेरी अपनी आवाज़ है।', c_isAdult: 'मेरी उम्र 18 साल या उससे ज़्यादा है।', c_consentsToClone: 'मैं सहमत हूँ कि साथी मेरी आवाज़ की कृत्रिम कॉपी बनाए।', c_understandsAI: 'मैं समझता/समझती हूँ कि यह AI है और कभी मेरे होने का दिखावा नहीं करेगा।', c_canWithdraw: 'मैं जानता/जानती हूँ कि यह आवाज़ कभी भी मिटाई जा सकती है।',
      read_aloud: 'अब इसे ज़ोर से, बिल्कुल वैसा ही पढ़ें:', read_note_phrase: 'OpenAI यह वाक्य शब्द-दर-शब्द जाँचता है, और यह भी कि आवाज़ उसी व्यक्ति की है।', read_note_statement: 'यह रिकॉर्डिंग अनुमति के सबूत के रूप में निजी रखी जाती है।',
      rec: '● रिकॉर्ड करें', stop: '■ रोकें', rerec: '● फिर से रिकॉर्ड करें', recording: 'रिकॉर्ड हो रहा है… {t}', perm_ok: 'अनुमति रिकॉर्ड हुई ({s} से.) ✓', perm_short: 'बहुत छोटा — कृपया पूरा वाक्य पढ़ें।',
      voice_h: '{name} की आवाज़', voice_sub: 'सबसे अच्छा: शांत कमरे में 2–3 मिनट की सहज बातचीत। सिर्फ़ {name} की आवाज़ — टीवी, संगीत या दूसरे लोग नहीं।',
      tab_rec: '🎤 अभी रिकॉर्ड करें', tab_up: '📁 रिकॉर्डिंग अपलोड करें', up_hint: 'एक या ज़्यादा फ़ाइलें चुनें: फ़ोन रिकॉर्डिंग, WhatsApp वॉइस नोट, MP3, M4A, WAV…', choose_files: 'फ़ाइलें चुनें',
      talk_about: 'किसी भी बारे में बात करें। कुछ सुझाव:', so_far: 'अब तक बातचीत: {t}', need_more: 'कम से कम {min} सेकंड चाहिए — 2 से 3 मिनट सबसे अच्छा है।', good: 'अच्छा — {t} बातचीत ✓', great: 'बहुत बढ़िया — {t} बातचीत ✓✓',
      too_quiet: 'आवाज़ बहुत धीमी है। फ़ोन पास रखें।', too_loud: 'आवाज़ फट रही है। फ़ोन थोड़ा दूर रखें।', remove: 'हटाएँ', piece_rec: 'रिकॉर्डिंग {n}', processing: 'रिकॉर्डिंग जाँच रहे हैं…',
      openai_note: 'OpenAI सबसे साफ़ {s} सेकंड इस्तेमाल करता है; बाक़ी अपलोड नहीं होता।', create: 'आवाज़ बनाएँ', creating: '{name} की आवाज़ बन रही है… इसमें एक मिनट तक लग सकता है।',
      done_h: '{name} की आवाज़ तैयार है 💗', done_sub: 'बात करते समय साथी प्यार से याद दिलाएगा कि यह {name} की आवाज़ में बोलता AI है।', listen: '▶ सुनें', talk: '{name} से बात करें', close: 'बंद करें',
      err_mic: 'रिकॉर्ड करने के लिए माइक की अनुमति दें।', err_read: 'यह रिकॉर्डिंग पढ़ी नहीं जा सकी। कोई दूसरी फ़ाइल चुनें।', na_h: 'निजी आवाज़ें अभी चालू नहीं हैं', standard_instead: 'इसकी जगह सामान्य आवाज़ चुनें',
      name_needed: 'कृपया उनका नाम लिखें।', checks_needed: 'कृपया सभी बॉक्स टिक करें।', perm_needed: 'कृपया अनुमति वाला वाक्य रिकॉर्ड करें।', fix: 'पीछे जाकर ठीक करें',
      prompts: ['बचपन का घर और आपका गाँव या शहर', 'आपका पसंदीदा त्योहार और परिवार उसे कैसे मनाता है', 'आपका पसंदीदा खाना और वह कैसे बनता है', '{elder} के साथ कोई ख़ुशी या मज़ेदार याद', 'आज सुबह से अब तक आपने क्या किया', 'पोते-पोतियों को आप क्या सलाह देंगे'],
    },
    kn: {
      title: 'ವೈಯಕ್ತಿಕ ಧ್ವನಿ ರಚಿಸಿ', intro_1: 'ಯಾರು — ಹೆಸರು, ಸಂಬಂಧ ಮತ್ತು ಫೋಟೋ', intro_2: 'ಅವರ ಅನುಮತಿ, ಅವರದೇ ಧ್ವನಿಯಲ್ಲಿ', intro_3: 'ಅವರು 2–3 ನಿಮಿಷ ಮಾತನಾಡಿದ್ದು — ಈಗ ರೆಕಾರ್ಡ್ ಮಾಡಿ ಅಥವಾ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
      intro_note: 'ಅನುಮತಿಯನ್ನು ಆ ವ್ಯಕ್ತಿಯೇ ಕೊಡಬೇಕು, ಆದ್ದರಿಂದ ಅವರು ಇಲ್ಲಿದ್ದು ರೆಕಾರ್ಡ್ ಮಾಡಬೇಕು (ಅಥವಾ ತಮ್ಮ ಫೋನ್‌ನಿಂದ ಫ್ಯಾಮಿಲಿ ಪುಟ ಬಳಸಬಹುದು). ಸಾಥಿ ಯಾವಾಗಲೂ ಇದು ಅವರ ಧ್ವನಿಯಲ್ಲಿ ಮಾತನಾಡುವ AI ಎಂದು ಹೇಳುತ್ತದೆ — ನಿಜವಾಗಿ ಅವರೇ ಎಂದು ಎಂದಿಗೂ ಹೇಳುವುದಿಲ್ಲ.',
      engine_openai: 'OpenAI ಕಸ್ಟಮ್ ವಾಯ್ಸ್‌ನಿಂದ', engine_elevenlabs: 'ElevenLabs ವಾಯ್ಸ್ ಕ್ಲೋನಿಂಗ್‌ನಿಂದ', start: 'ಶುರು ಮಾಡೋಣ', next: 'ಮುಂದೆ', back: 'ಹಿಂದೆ', cancel: 'ರದ್ದು',
      who_h: 'ಇದು ಯಾರ ಧ್ವನಿ?', name: 'ಅವರ ಹೆಸರು', relation: 'ಸಂಬಂಧ', photo: 'ಫೋಟೋ', lang_q: 'ಅವರು ಸಾಮಾನ್ಯವಾಗಿ ಮಾತನಾಡುವ ಭಾಷೆ',
      perm_h: '{name} ಅವರ ಅನುಮತಿ', perm_sub: '{name} ಈ ಬಾಕ್ಸ್‌ಗಳನ್ನು ಟಿಕ್ ಮಾಡಿ, ನಂತರ ಕೆಳಗಿನ ವಾಕ್ಯವನ್ನು ಜೋರಾಗಿ ಓದಬೇಕು.',
      c_isOwner: 'ನಾನು {name}, ಇದು ನನ್ನದೇ ಧ್ವನಿ.', c_isAdult: 'ನನಗೆ 18 ವರ್ಷ ಅಥವಾ ಹೆಚ್ಚು.', c_consentsToClone: 'ಸಾಥಿ ನನ್ನ ಧ್ವನಿಯ ಕೃತಕ ನಕಲನ್ನು ಮಾಡಲು ನಾನು ಒಪ್ಪುತ್ತೇನೆ.', c_understandsAI: 'ಇದು AI, ಎಂದಿಗೂ ನಾನೆಂದು ನಟಿಸಬಾರದು ಎಂದು ನನಗೆ ಅರ್ಥವಾಗಿದೆ.', c_canWithdraw: 'ಈ ಧ್ವನಿಯನ್ನು ಯಾವಾಗ ಬೇಕಾದರೂ ಅಳಿಸಬಹುದು ಎಂದು ನನಗೆ ಗೊತ್ತು.',
      read_aloud: 'ಈಗ ಇದನ್ನು ಬರೆದಂತೆಯೇ ಜೋರಾಗಿ ಓದಿ:', read_note_phrase: 'OpenAI ಈ ವಾಕ್ಯವನ್ನು ಪದ ಪದವಾಗಿ ಪರಿಶೀಲಿಸುತ್ತದೆ, ಮತ್ತು ಅದೇ ವ್ಯಕ್ತಿಯ ಧ್ವನಿಯೇ ಎಂದೂ ನೋಡುತ್ತದೆ.', read_note_statement: 'ಈ ರೆಕಾರ್ಡಿಂಗ್ ಅನುಮತಿಯ ಪುರಾವೆಯಾಗಿ ಖಾಸಗಿಯಾಗಿ ಇರುತ್ತದೆ.',
      rec: '● ರೆಕಾರ್ಡ್', stop: '■ ನಿಲ್ಲಿಸಿ', rerec: '● ಮತ್ತೆ ರೆಕಾರ್ಡ್', recording: 'ರೆಕಾರ್ಡ್ ಆಗುತ್ತಿದೆ… {t}', perm_ok: 'ಅನುಮತಿ ರೆಕಾರ್ಡ್ ಆಯಿತು ({s} ಸೆ.) ✓', perm_short: 'ತುಂಬಾ ಚಿಕ್ಕದು — ಪೂರ್ತಿ ವಾಕ್ಯ ಓದಿ.',
      voice_h: '{name} ಅವರ ಧ್ವನಿ', voice_sub: 'ಉತ್ತಮ: ಶಾಂತ ಕೋಣೆಯಲ್ಲಿ 2–3 ನಿಮಿಷ ಸಹಜ ಮಾತು. {name} ಅವರ ಧ್ವನಿ ಮಾತ್ರ — ಟಿವಿ, ಸಂಗೀತ ಅಥವಾ ಬೇರೆಯವರು ಬೇಡ.',
      tab_rec: '🎤 ಈಗ ರೆಕಾರ್ಡ್', tab_up: '📁 ರೆಕಾರ್ಡಿಂಗ್ ಅಪ್‌ಲೋಡ್', up_hint: 'ಒಂದು ಅಥವಾ ಹೆಚ್ಚು ಫೈಲ್ ಆರಿಸಿ: ಫೋನ್ ರೆಕಾರ್ಡಿಂಗ್, WhatsApp ವಾಯ್ಸ್ ನೋಟ್, MP3, M4A, WAV…', choose_files: 'ಫೈಲ್ ಆರಿಸಿ',
      talk_about: 'ಯಾವುದರ ಬಗ್ಗೆ ಬೇಕಾದರೂ ಮಾತನಾಡಿ. ಕೆಲವು ಸಲಹೆಗಳು:', so_far: 'ಇಲ್ಲಿಯವರೆಗೆ ಮಾತು: {t}', need_more: 'ಕನಿಷ್ಠ {min} ಸೆಕೆಂಡ್ ಬೇಕು — 2 ರಿಂದ 3 ನಿಮಿಷ ಉತ್ತಮ.', good: 'ಚೆನ್ನಾಗಿದೆ — {t} ಮಾತು ✓', great: 'ಅದ್ಭುತ — {t} ಮಾತು ✓✓',
      too_quiet: 'ಧ್ವನಿ ತುಂಬಾ ಮೆಲ್ಲಗಿದೆ. ಫೋನ್ ಹತ್ತಿರ ಹಿಡಿಯಿರಿ.', too_loud: 'ಧ್ವನಿ ಒಡೆಯುತ್ತಿದೆ. ಫೋನ್ ಸ್ವಲ್ಪ ದೂರ ಹಿಡಿಯಿರಿ.', remove: 'ತೆಗೆಯಿರಿ', piece_rec: 'ರೆಕಾರ್ಡಿಂಗ್ {n}', processing: 'ರೆಕಾರ್ಡಿಂಗ್ ಪರಿಶೀಲಿಸುತ್ತಿದೆ…',
      openai_note: 'OpenAI ಅತ್ಯಂತ ಸ್ಪಷ್ಟವಾದ {s} ಸೆಕೆಂಡ್ ಬಳಸುತ್ತದೆ; ಉಳಿದದ್ದು ಅಪ್‌ಲೋಡ್ ಆಗುವುದಿಲ್ಲ.', create: 'ಧ್ವನಿ ರಚಿಸಿ', creating: '{name} ಅವರ ಧ್ವನಿ ತಯಾರಾಗುತ್ತಿದೆ… ಒಂದು ನಿಮಿಷದವರೆಗೆ ಆಗಬಹುದು.',
      done_h: '{name} ಅವರ ಧ್ವನಿ ಸಿದ್ಧ 💗', done_sub: 'ಮಾತನಾಡುವಾಗ ಸಾಥಿ ಇದು {name} ಅವರ ಧ್ವನಿಯಲ್ಲಿ ಮಾತನಾಡುವ AI ಎಂದು ಮೃದುವಾಗಿ ನೆನಪಿಸುತ್ತದೆ.', listen: '▶ ಕೇಳಿ', talk: '{name} ಜೊತೆ ಮಾತನಾಡಿ', close: 'ಮುಚ್ಚಿ',
      err_mic: 'ರೆಕಾರ್ಡ್ ಮಾಡಲು ಮೈಕ್ ಅನುಮತಿ ಕೊಡಿ.', err_read: 'ಈ ರೆಕಾರ್ಡಿಂಗ್ ಓದಲಾಗಲಿಲ್ಲ. ಬೇರೆ ಫೈಲ್ ಆರಿಸಿ.', na_h: 'ವೈಯಕ್ತಿಕ ಧ್ವನಿಗಳು ಇನ್ನೂ ಆನ್ ಆಗಿಲ್ಲ', standard_instead: 'ಬದಲಿಗೆ ಸಾಮಾನ್ಯ ಧ್ವನಿ ಆರಿಸಿ',
      name_needed: 'ದಯವಿಟ್ಟು ಅವರ ಹೆಸರು ಬರೆಯಿರಿ.', checks_needed: 'ದಯವಿಟ್ಟು ಎಲ್ಲಾ ಬಾಕ್ಸ್ ಟಿಕ್ ಮಾಡಿ.', perm_needed: 'ದಯವಿಟ್ಟು ಅನುಮತಿ ವಾಕ್ಯ ರೆಕಾರ್ಡ್ ಮಾಡಿ.', fix: 'ಹಿಂದೆ ಹೋಗಿ ಸರಿಪಡಿಸಿ',
      prompts: ['ಬಾಲ್ಯದ ಮನೆ ಮತ್ತು ನಿಮ್ಮ ಊರು', 'ನಿಮಗೆ ಇಷ್ಟವಾದ ಹಬ್ಬ ಮತ್ತು ಮನೆಯಲ್ಲಿ ಹೇಗೆ ಆಚರಿಸುತ್ತೀರಿ', 'ನಿಮ್ಮ ಇಷ್ಟದ ಊಟ ಮತ್ತು ಅದನ್ನು ಹೇಗೆ ಮಾಡುತ್ತಾರೆ', '{elder} ಜೊತೆಗಿನ ಒಂದು ಖುಷಿಯ ನೆನಪು', 'ಇವತ್ತು ಬೆಳಗ್ಗೆಯಿಂದ ಏನು ಮಾಡಿದಿರಿ', 'ಮೊಮ್ಮಕ್ಕಳಿಗೆ ನೀವು ಕೊಡುವ ಸಲಹೆ'],
    },
    ta: {
      title: 'தனிப்பட்ட குரலை உருவாக்கு', intro_1: 'யார் — பெயர், உறவு, புகைப்படம்', intro_2: 'அவர்களின் அனுமதி, அவர்களின் குரலிலேயே', intro_3: 'அவர்கள் 2–3 நிமிடம் பேசுவது — இப்போது பதிவு செய்யுங்கள் அல்லது பதிவேற்றுங்கள்',
      intro_note: 'அனுமதியை அந்த நபரே தர வேண்டும், எனவே அவர்கள் இங்கே இருந்து பதிவு செய்ய வேண்டும் (அல்லது தங்கள் போனில் குடும்பப் பக்கத்தைப் பயன்படுத்தலாம்). இது அவர்களின் குரலில் பேசும் AI என்று சாத்தி எப்போதும் சொல்லும் — உண்மையில் அவர்கள்தான் என்று ஒருபோதும் சொல்லாது.',
      engine_openai: 'OpenAI தனிப்பயன் குரல் மூலம்', engine_elevenlabs: 'ElevenLabs குரல் நகல் மூலம்', start: 'தொடங்கலாம்', next: 'அடுத்து', back: 'பின்', cancel: 'ரத்து',
      who_h: 'இது யாருடைய குரல்?', name: 'அவர்கள் பெயர்', relation: 'உறவு', photo: 'புகைப்படம்', lang_q: 'அவர்கள் வழக்கமாகப் பேசும் மொழி',
      perm_h: '{name} அவர்களின் அனுமதி', perm_sub: '{name} இந்தப் பெட்டிகளை டிக் செய்து, கீழே உள்ள வாக்கியத்தை சத்தமாகப் படிக்க வேண்டும்.',
      c_isOwner: 'நான் {name}, இது என் சொந்தக் குரல்.', c_isAdult: 'எனக்கு 18 வயது அல்லது அதற்கு மேல்.', c_consentsToClone: 'சாத்தி என் குரலின் செயற்கை நகலை உருவாக்க நான் ஒப்புக்கொள்கிறேன்.', c_understandsAI: 'இது AI, ஒருபோதும் நான் என்று நடிக்கக் கூடாது என்று புரிகிறது.', c_canWithdraw: 'இந்தக் குரலை எப்போது வேண்டுமானாலும் நீக்கலாம் என்று தெரியும்.',
      read_aloud: 'இப்போது இதை எழுதியபடியே சத்தமாகப் படியுங்கள்:', read_note_phrase: 'OpenAI இந்த வாக்கியத்தை வார்த்தைக்கு வார்த்தை சரிபார்க்கும், அதே நபரின் குரலா என்றும் பார்க்கும்.', read_note_statement: 'இந்தப் பதிவு அனுமதிக்கான சான்றாகத் தனிப்பட்ட முறையில் வைக்கப்படும்.',
      rec: '● பதிவு', stop: '■ நிறுத்து', rerec: '● மீண்டும் பதிவு', recording: 'பதிவாகிறது… {t}', perm_ok: 'அனுமதி பதிவானது ({s} வி.) ✓', perm_short: 'மிகக் குறைவு — முழு வாக்கியத்தையும் படியுங்கள்.',
      voice_h: '{name} அவர்களின் குரல்', voice_sub: 'சிறந்தது: அமைதியான அறையில் 2–3 நிமிட இயல்பான பேச்சு. {name} குரல் மட்டும் — டிவி, இசை, மற்றவர்கள் வேண்டாம்.',
      tab_rec: '🎤 இப்போது பதிவு', tab_up: '📁 பதிவுகளைப் பதிவேற்று', up_hint: 'ஒன்று அல்லது பல கோப்புகளைத் தேர்ந்தெடுங்கள்: போன் பதிவு, WhatsApp குரல் குறிப்பு, MP3, M4A, WAV…', choose_files: 'கோப்புகளைத் தேர்வு',
      talk_about: 'எதைப் பற்றியும் பேசுங்கள். சில யோசனைகள்:', so_far: 'இதுவரை பேச்சு: {t}', need_more: 'குறைந்தது {min} விநாடி தேவை — 2 முதல் 3 நிமிடம் சிறந்தது.', good: 'நன்று — {t} பேச்சு ✓', great: 'அருமை — {t} பேச்சு ✓✓',
      too_quiet: 'குரல் மிக மெதுவாக உள்ளது. போனை அருகில் வையுங்கள்.', too_loud: 'குரல் உடைகிறது. போனை சற்று தள்ளி வையுங்கள்.', remove: 'நீக்கு', piece_rec: 'பதிவு {n}', processing: 'பதிவைச் சரிபார்க்கிறது…',
      openai_note: 'OpenAI மிகத் தெளிவான {s} விநாடிகளைப் பயன்படுத்தும்; மீதி பதிவேற்றப்படாது.', create: 'குரலை உருவாக்கு', creating: '{name} குரல் உருவாகிறது… ஒரு நிமிடம் வரை ஆகலாம்.',
      done_h: '{name} குரல் தயார் 💗', done_sub: 'பேசும்போது இது {name} குரலில் பேசும் AI என்று சாத்தி மென்மையாக நினைவூட்டும்.', listen: '▶ கேளுங்கள்', talk: '{name} உடன் பேசுங்கள்', close: 'மூடு',
      err_mic: 'பதிவு செய்ய மைக் அனுமதி கொடுங்கள்.', err_read: 'இந்தப் பதிவைப் படிக்க முடியவில்லை. வேறு கோப்பைத் தேர்ந்தெடுங்கள்.', na_h: 'தனிப்பட்ட குரல்கள் இன்னும் இயக்கப்படவில்லை', standard_instead: 'பதிலாக சாதாரண குரலைத் தேர்ந்தெடு',
      name_needed: 'அவர்கள் பெயரை எழுதுங்கள்.', checks_needed: 'எல்லாப் பெட்டிகளையும் டிக் செய்யுங்கள்.', perm_needed: 'அனுமதி வாக்கியத்தைப் பதிவு செய்யுங்கள்.', fix: 'பின் சென்று சரிசெய்',
      prompts: ['சிறு வயது வீடு மற்றும் உங்கள் ஊர்', 'உங்களுக்குப் பிடித்த பண்டிகை, வீட்டில் எப்படிக் கொண்டாடுவீர்கள்', 'பிடித்த உணவு, அதை எப்படிச் செய்வது', '{elder} உடன் ஒரு மகிழ்ச்சியான நினைவு', 'இன்று காலை முதல் என்ன செய்தீர்கள்', 'பேரக்குழந்தைகளுக்கு உங்கள் அறிவுரை'],
    },
    te: {
      title: 'వ్యక్తిగత గొంతు తయారు చేయండి', intro_1: 'ఎవరు — పేరు, బంధుత్వం, ఫోటో', intro_2: 'వారి అనుమతి, వారి గొంతులోనే', intro_3: 'వారు 2–3 నిమిషాలు మాట్లాడినది — ఇప్పుడే రికార్డ్ చేయండి లేదా అప్‌లోడ్ చేయండి',
      intro_note: 'అనుమతి ఆ వ్యక్తే ఇవ్వాలి, కాబట్టి వారు ఇక్కడ ఉండి రికార్డ్ చేయాలి (లేదా వారి ఫోన్‌లో ఫ్యామిలీ పేజీ వాడవచ్చు). ఇది వారి గొంతులో మాట్లాడే AI అని సాథీ ఎప్పుడూ చెబుతుంది — నిజంగా వారే అని ఎప్పుడూ చెప్పదు.',
      engine_openai: 'OpenAI కస్టమ్ వాయిస్‌తో', engine_elevenlabs: 'ElevenLabs వాయిస్ క్లోనింగ్‌తో', start: 'మొదలుపెడదాం', next: 'తర్వాత', back: 'వెనక్కి', cancel: 'రద్దు',
      who_h: 'ఇది ఎవరి గొంతు?', name: 'వారి పేరు', relation: 'బంధుత్వం', photo: 'ఫోటో', lang_q: 'వారు సాధారణంగా మాట్లాడే భాష',
      perm_h: '{name} గారి అనుమతి', perm_sub: '{name} ఈ బాక్సులు టిక్ చేసి, కింది వాక్యాన్ని గట్టిగా చదవాలి.',
      c_isOwner: 'నేను {name}, ఇది నా సొంత గొంతు.', c_isAdult: 'నా వయసు 18 లేదా అంతకంటే ఎక్కువ.', c_consentsToClone: 'సాథీ నా గొంతుకు కృత్రిమ నకలు తయారు చేయడానికి నేను అంగీకరిస్తున్నాను.', c_understandsAI: 'ఇది AI అని, ఎప్పుడూ నేనని నటించకూడదని నాకు అర్థమైంది.', c_canWithdraw: 'ఈ గొంతును ఎప్పుడైనా తొలగించవచ్చని నాకు తెలుసు.',
      read_aloud: 'ఇప్పుడు దీన్ని రాసినట్టే గట్టిగా చదవండి:', read_note_phrase: 'OpenAI ఈ వాక్యాన్ని పదం పదంగా తనిఖీ చేస్తుంది, అదే వ్యక్తి గొంతేనా అని కూడా చూస్తుంది.', read_note_statement: 'ఈ రికార్డింగ్ అనుమతికి రుజువుగా గోప్యంగా ఉంచబడుతుంది.',
      rec: '● రికార్డ్', stop: '■ ఆపండి', rerec: '● మళ్ళీ రికార్డ్', recording: 'రికార్డ్ అవుతోంది… {t}', perm_ok: 'అనుమతి రికార్డ్ అయింది ({s} సె.) ✓', perm_short: 'చాలా చిన్నది — పూర్తి వాక్యం చదవండి.',
      voice_h: '{name} గారి గొంతు', voice_sub: 'ఉత్తమం: నిశ్శబ్ద గదిలో 2–3 నిమిషాల సహజమైన మాటలు. {name} గొంతు మాత్రమే — టీవీ, సంగీతం, ఇతరులు వద్దు.',
      tab_rec: '🎤 ఇప్పుడే రికార్డ్', tab_up: '📁 రికార్డింగ్‌లు అప్‌లోడ్', up_hint: 'ఒకటి లేదా ఎక్కువ ఫైళ్లు ఎంచుకోండి: ఫోన్ రికార్డింగ్, WhatsApp వాయిస్ నోట్, MP3, M4A, WAV…', choose_files: 'ఫైళ్లు ఎంచుకోండి',
      talk_about: 'దేని గురించైనా మాట్లాడండి. కొన్ని ఆలోచనలు:', so_far: 'ఇప్పటివరకు మాటలు: {t}', need_more: 'కనీసం {min} సెకన్లు కావాలి — 2 నుంచి 3 నిమిషాలు ఉత్తమం.', good: 'బాగుంది — {t} మాటలు ✓', great: 'చాలా బాగుంది — {t} మాటలు ✓✓',
      too_quiet: 'గొంతు చాలా మెల్లగా ఉంది. ఫోన్ దగ్గరగా పట్టుకోండి.', too_loud: 'గొంతు పగిలినట్టుంది. ఫోన్ కొంచెం దూరంగా పట్టుకోండి.', remove: 'తీసివేయి', piece_rec: 'రికార్డింగ్ {n}', processing: 'రికార్డింగ్ తనిఖీ చేస్తోంది…',
      openai_note: 'OpenAI అత్యంత స్పష్టమైన {s} సెకన్లు వాడుతుంది; మిగతాది అప్‌లోడ్ కాదు.', create: 'గొంతు తయారు చేయి', creating: '{name} గొంతు తయారవుతోంది… ఒక నిమిషం వరకు పట్టవచ్చు.',
      done_h: '{name} గొంతు సిద్ధం 💗', done_sub: 'మాట్లాడేటప్పుడు ఇది {name} గొంతులో మాట్లాడే AI అని సాథీ మృదువుగా గుర్తు చేస్తుంది.', listen: '▶ వినండి', talk: '{name} తో మాట్లాడండి', close: 'మూసివేయి',
      err_mic: 'రికార్డ్ చేయడానికి మైక్ అనుమతి ఇవ్వండి.', err_read: 'ఈ రికార్డింగ్ చదవలేకపోయాం. వేరే ఫైల్ ఎంచుకోండి.', na_h: 'వ్యక్తిగత గొంతులు ఇంకా ఆన్ కాలేదు', standard_instead: 'బదులుగా సాధారణ గొంతు ఎంచుకోండి',
      name_needed: 'దయచేసి వారి పేరు రాయండి.', checks_needed: 'దయచేసి అన్ని బాక్సులు టిక్ చేయండి.', perm_needed: 'దయచేసి అనుమతి వాక్యం రికార్డ్ చేయండి.', fix: 'వెనక్కి వెళ్లి సరిచేయండి',
      prompts: ['చిన్నప్పటి ఇల్లు, మీ ఊరు', 'మీకు ఇష్టమైన పండుగ, ఇంట్లో ఎలా జరుపుకుంటారు', 'మీకు ఇష్టమైన వంట, అది ఎలా చేస్తారు', '{elder} తో ఒక సంతోషకరమైన జ్ఞాపకం', 'ఈ రోజు ఉదయం నుంచి ఏం చేశారు', 'మనవళ్లకు మీరిచ్చే సలహా'],
    },
  };

  const S = { lang: 'en', voiceLang: 'en', step: 'intro', info: null, name: '', relation: '', photo: undefined, profileId: null, checks: {}, consentBlob: null, consentSecs: 0, consentChoice: 0, pieces: [], prepared: null, tab: 'rec', rec: null, tick: null, result: null, opts: {} };
  const t = (k, vars) => { let s = (T[S.lang] || T.en)[k]; if (s === undefined) s = T.en[k]; if (typeof s !== 'string') return s; for (const [a, b] of Object.entries(vars || {})) s = s.split(`{${a}}`).join(b); return s; };
  const nm = () => S.name || '…';
  const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

  async function api(path, { method = 'GET', form, timeout = 30000 } = {}) {
    const c = new AbortController(); const tm = setTimeout(() => c.abort(), timeout);
    try {
      const r = await fetch(path, { method, headers: { 'x-device-token': token() }, body: form, signal: c.signal });
      const data = (r.headers.get('content-type') || '').includes('json') ? await r.json() : null;
      if (!r.ok) { const e = new Error((data && data.message) || 'failed'); e.data = data || {}; e.status = r.status; throw e; }
      return data;
    } finally { clearTimeout(tm); }
  }

  // ------------------------------------------------------------ open / close
  async function open(opts = {}) {
    S.opts = opts; S.lang = opts.lang || 'en'; S.voiceLang = opts.lang || 'en';
    const p = opts.prefill || {};
    Object.assign(S, { step: 'intro', name: p.name || '', relation: p.relation || '', photo: p.photo === undefined ? undefined : p.photo, profileId: p.profileId || null, checks: {}, consentBlob: null, consentSecs: 0, consentChoice: 0, pieces: [], prepared: null, tab: 'rec', result: null, error: null });
    $('pvModal').hidden = false;
    $('pvBody').innerHTML = `<div class="pv-center"><span class="spinner"></span></div>`;
    try { S.info = await api(`/api/personal-voice/info?lang=${S.lang}`); } catch (e) { S.info = { available: false, message: e.message || 'Could not reach the server.' }; }
    render();
  }
  function close() { stopRec(true); $('pvModal').hidden = true; if (S.opts.onClose) S.opts.onClose(S.result); }
  $('pvClose').onclick = close;

  // ------------------------------------------------------------ rendering
  const STEPS = ['who', 'perm', 'voice'];
  function render() {
    $('pvTitle').textContent = t('title');
    const idx = STEPS.indexOf(S.step);
    $('pvSteps').innerHTML = idx < 0 ? '' : STEPS.map((s, i) => `<span class="${i < idx ? 'done' : i === idx ? 'on' : ''}">${i + 1}</span>`).join('<i></i>');
    const body = $('pvBody');
    body.innerHTML = VIEWS[S.step]();
    (BIND[S.step] || (() => {}))(body);
    body.scrollTop = 0;
  }

  const VIEWS = {
    intro() {
      const i = S.info || {};
      if (!i.available) {
        return `<div class="pv-na"><div class="pv-big">🔒</div><h3>${esc(t('na_h'))}</h3><p>${esc(i.message || '')}</p>
          <div class="pv-actions"><button class="btn-soft" id="pvStd">${esc(t('standard_instead'))}</button><button class="lg-btn small-btn" id="pvX">${esc(t('close'))}</button></div></div>`;
      }
      return `<div class="pv-intro"><div class="pv-heart" aria-hidden="true">💗</div>
        <ol class="pv-list"><li><b>1</b>${esc(t('intro_1'))}</li><li><b>2</b>${esc(t('intro_2'))}</li><li><b>3</b>${esc(t('intro_3'))}</li></ol>
        <p class="pv-note">${esc(t('intro_note'))}</p>
        <p class="small pv-engine">${esc(t('engine_' + i.engine))}</p>
        <div class="pv-actions"><button class="btn-soft" id="pvX">${esc(t('cancel'))}</button><button class="lg-btn small-btn" id="pvNext">${esc(t('start'))}</button></div></div>`;
    },
    who() {
      const L = I.LANGS;
      return `<h3>${esc(t('who_h'))}</h3>
        <div class="pf-top">
          <label class="photo-pick"><img id="pvPhotoImg" alt="" ${S.photo ? `src="${esc(S.photo)}"` : 'hidden'}><span id="pvPhotoPh" ${S.photo ? 'hidden' : ''}>📷</span><input id="pvPhoto" type="file" accept="image/*"><small>${esc(t('photo'))}</small></label>
          <div class="pf-fields">
            <label><span>${esc(t('name'))}</span><input id="pvName" type="text" maxlength="40" value="${esc(S.name)}" autocomplete="off"></label>
            <label><span>${esc(t('relation'))}</span><input id="pvRel" type="text" maxlength="40" list="relList" value="${esc(S.relation)}" autocomplete="off"></label>
            <label><span>${esc(t('lang_q'))}</span><select id="pvLang">${Object.keys(L).map((k) => `<option value="${k}" ${k === S.voiceLang ? 'selected' : ''}>${esc(L[k].native)}</option>`).join('')}</select></label>
          </div>
        </div>
        <p id="pvMsg" class="small err"></p>
        <div class="pv-actions"><button class="btn-soft" id="pvBack">${esc(t('back'))}</button><button class="lg-btn small-btn" id="pvNext">${esc(t('next'))}</button></div>`;
    },
    perm() {
      const c = S.info.consent; const opt = c.options[S.consentChoice] || c.selected;
      const text = c.kind === 'statement' ? opt.text.split('{owner}').join(nm()) : opt.text;
      const langs = c.options.length > 1 ? `<div class="chips pv-chips">${c.options.map((o, i) => `<button class="chip ${i === S.consentChoice ? 'on' : ''}" data-ci="${i}">${esc((I.LANGS[o.language.slice(0, 2)] || {}).native || o.language)}</button>`).join('')}</div>` : '';
      return `<h3>${esc(t('perm_h', { name: nm() }))}</h3><p class="small">${esc(t('perm_sub', { name: nm() }))}</p>
        <div class="pv-checks">${CHECKS.map((k) => `<label class="pv-check"><input type="checkbox" data-c="${k}" ${S.checks[k] ? 'checked' : ''}><span>${esc(t('c_' + k, { name: nm() }))}</span></label>`).join('')}</div>
        <p class="pv-label">${esc(t('read_aloud'))}</p>${langs}
        <blockquote class="pv-read" id="pvReadText">${esc(text)}</blockquote>
        <p class="small">${esc(t(c.kind === 'phrase' ? 'read_note_phrase' : 'read_note_statement'))}</p>
        ${recBlock('pvRecC', S.consentBlob ? t('rerec') : t('rec'))}
        <p id="pvCInfo" class="small">${S.consentBlob ? `<span class="ok">${esc(t('perm_ok', { s: Math.round(S.consentSecs) }))}</span>` : ''}</p>
        <audio id="pvCPlay" controls ${S.consentBlob ? '' : 'hidden'}></audio>
        <p id="pvMsg" class="small err"></p>
        <div class="pv-actions"><button class="btn-soft" id="pvBack">${esc(t('back'))}</button><button class="lg-btn small-btn" id="pvNext">${esc(t('next'))}</button></div>`;
    },
    voice() {
      const prompts = (T[S.voiceLang] || T.en).prompts.map((p) => p.split('{elder}').join(S.opts.elderName || '…'));
      return `<h3>${esc(t('voice_h', { name: nm() }))}</h3><p class="small">${esc(t('voice_sub', { name: nm() }))}</p>
        <div class="seg pv-tabs"><button data-tab="rec" class="${S.tab === 'rec' ? 'on' : ''}">${esc(t('tab_rec'))}</button><button data-tab="up" class="${S.tab === 'up' ? 'on' : ''}">${esc(t('tab_up'))}</button></div>
        <div ${S.tab === 'rec' ? '' : 'hidden'}>
          <p class="pv-label">${esc(t('talk_about'))}</p>
          <ul class="pv-prompts">${prompts.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
          ${recBlock('pvRecS', t('rec'))}
        </div>
        <div ${S.tab === 'up' ? '' : 'hidden'} class="pv-upload">
          <p class="small">${esc(t('up_hint'))}</p>
          <label class="btn-soft pv-file">${esc(t('choose_files'))}<input id="pvFiles" type="file" multiple accept="audio/*,video/mp4,.m4a,.mp3,.wav,.ogg,.opus,.aac,.amr,.webm,.flac"></label>
        </div>
        <ul id="pvPieces" class="pv-pieces"></ul>
        <div id="pvMeter" class="pv-meter"><div id="pvMeterBar"></div><span id="pvMeterText"></span></div>
        <p id="pvSInfo" class="small"></p>
        <p id="pvMsg" class="small err"></p>
        <div class="pv-actions"><button class="btn-soft" id="pvBack">${esc(t('back'))}</button><button class="lg-btn small-btn" id="pvCreate">${esc(t('create'))}</button></div>`;
    },
    creating() {
      return `<div class="pv-center"><div class="orb-mini" aria-hidden="true"></div><h3>${esc(t('creating', { name: nm() }))}</h3></div>`;
    },
    done() {
      return `<div class="pv-center pv-done">
        ${S.photo ? `<img class="pv-avatar" src="${esc(S.photo)}" alt="">` : '<div class="pv-heart">💗</div>'}
        <h3>${esc(t('done_h', { name: nm() }))}</h3><p>${esc(t('done_sub', { name: nm() }))}</p>
        ${S.result && S.result.engine === 'openai' ? `<p class="small">${esc(t('openai_note', { s: S.result.usedSeconds }))}</p>` : ''}
        <div class="pv-actions"><button class="btn-soft" id="pvListen">${esc(t('listen'))}</button><button class="lg-btn small-btn" id="pvTalk">${esc(t('talk', { name: nm() }))}</button></div></div>`;
    },
    error() {
      return `<div class="pv-center"><div class="pv-big">⚠️</div><p class="err">${esc(S.error.message)}</p>
        ${S.error.detail ? `<p class="small pv-detail">${esc(S.error.detail)}</p>` : ''}
        <div class="pv-actions"><button class="btn-soft" id="pvX">${esc(t('close'))}</button>${S.error.setup ? `<button class="lg-btn small-btn" id="pvRetry">${esc(t('create'))} ↻</button>` : `<button class="lg-btn small-btn" id="pvFix">${esc(t('fix'))}</button>`}</div></div>`;
    },
  };
  const recBlock = (id, label) => `<div class="pv-rec"><button class="pv-recbtn" id="${id}">${esc(label)}</button><span class="pv-level"><i id="${id}Lvl"></i></span><span class="pv-time" id="${id}Time"></span></div>`;

  const BIND = {
    intro() {
      const x = $('pvX'); if (x) x.onclick = close;
      const std = $('pvStd'); if (std) std.onclick = () => { close(); S.opts.onStandard && S.opts.onStandard(); };
      const n = $('pvNext'); if (n) n.onclick = () => go('who');
    },
    who() {
      $('pvPhoto').onchange = async () => {
        const f = $('pvPhoto').files[0]; if (!f) return;
        try { S.photo = await squarePhoto(f); $('pvPhotoImg').src = S.photo; $('pvPhotoImg').hidden = false; $('pvPhotoPh').hidden = true; } catch (e) { /* ignore */ }
      };
      $('pvBack').onclick = () => go('intro');
      $('pvNext').onclick = () => {
        S.name = $('pvName').value.trim(); S.relation = $('pvRel').value.trim(); S.voiceLang = $('pvLang').value;
        if (!S.name) { $('pvMsg').textContent = t('name_needed'); $('pvName').focus(); return; }
        go('perm');
      };
      setTimeout(() => { if (!S.name) $('pvName').focus({ preventScroll: true }); }, 60);
    },
    perm(body) {
      body.querySelectorAll('[data-c]').forEach((c) => { c.onchange = () => { S.checks[c.dataset.c] = c.checked; }; });
      body.querySelectorAll('[data-ci]').forEach((b) => { b.onclick = () => { S.consentChoice = Number(b.dataset.ci); render(); }; });
      if (S.consentBlob) $('pvCPlay').src = URL.createObjectURL(S.consentBlob);
      recButton('pvRecC', { maxSeconds: 45 }, async (blob, secs) => {
        try {
          const p = await A.prepareVoiceAudio([blob], { squeeze: false, maxSeconds: 60 });
          if (p.speechSeconds < 1.5 || secs < 3) { $('pvCInfo').innerHTML = `<span class="err">${esc(t('perm_short'))}</span>`; return; }
          S.consentBlob = p.wav; S.consentSecs = secs;
          $('pvCInfo').innerHTML = `<span class="ok">${esc(t('perm_ok', { s: Math.round(secs) }))}</span>` + (p.peak < 0.03 ? ` <span class="warn">${esc(t('too_quiet'))}</span>` : '');
          $('pvCPlay').src = URL.createObjectURL(p.wav); $('pvCPlay').hidden = false; $('pvRecC').textContent = t('rerec');
        } catch (e) { $('pvCInfo').innerHTML = `<span class="err">${esc(t('err_read'))}</span>`; }
      });
      $('pvBack').onclick = () => go('who');
      $('pvNext').onclick = () => {
        if (CHECKS.some((k) => !S.checks[k])) { $('pvMsg').textContent = t('checks_needed'); return; }
        if (!S.consentBlob) { $('pvMsg').textContent = t('perm_needed'); return; }
        go('voice');
      };
    },
    voice(body) {
      body.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { S.tab = b.dataset.tab; render(); }; });
      recButton('pvRecS', { maxSeconds: 240, showProgress: true }, (blob, secs) => { S.pieces.push({ blob, label: t('piece_rec', { n: S.pieces.filter((p) => p.rec).length + 1 }), rec: true, secs }); update(); });
      $('pvFiles').onchange = () => { for (const f of $('pvFiles').files) S.pieces.push({ blob: f, label: f.name, secs: 0 }); $('pvFiles').value = ''; update(); };
      $('pvBack').onclick = () => go('perm');
      $('pvCreate').onclick = create;
      renderPieces(); showSampleInfo();
    },
    done() {
      $('pvListen').onclick = () => S.opts.onPreview && S.opts.onPreview(S.result.voiceRef, $('pvListen'));
      $('pvTalk').onclick = () => { const r = S.result; close(); S.opts.onTalk && S.opts.onTalk(r.profileId); };
    },
    error() {
      $('pvX').onclick = close;
      const fix = $('pvFix'); if (fix) fix.onclick = () => go(S.error.step || 'voice');
      const retry = $('pvRetry'); if (retry) retry.onclick = create; // after fixing the key/plan, try again without re-recording
    },
  };
  function go(step) { stopRec(true); S.step = step; render(); }

  // ------------------------------------------------------------ recording
  function recButton(id, { maxSeconds, showProgress }, onDone) {
    const btn = $(id); const lvl = $(id + 'Lvl'); const time = $(id + 'Time');
    btn.onclick = async () => {
      if (S.rec && S.rec.recording) { finish(); return; }
      if (S.rec) return;
      S.rec = new A.LongRecorder({ onLevel: (v) => { lvl.style.width = `${Math.min(100, v * 600)}%`; } });
      try { await S.rec.start(); } catch (e) { S.rec = null; const m = $('pvMsg'); if (m) m.textContent = t('err_mic'); return; }
      if (S.opts.onRecordStart) S.opts.onRecordStart();
      btn.textContent = t('stop'); btn.classList.add('on');
      S.tick = setInterval(() => {
        const el = S.rec ? S.rec.elapsed() : 0;
        time.textContent = t('recording', { t: mmss(el) });
        if (showProgress) showSampleInfo(el);
        if (el >= maxSeconds) finish();
      }, 250);
    };
    async function finish() {
      clearInterval(S.tick); const r = S.rec; if (!r) return;
      const secs = r.elapsed(); const blob = await r.stop(); S.rec = null;
      btn.classList.remove('on'); btn.textContent = t('rerec'); time.textContent = ''; lvl.style.width = '0';
      if (blob && blob.size) onDone(blob, secs);
    }
  }
  function stopRec(cancel) { clearInterval(S.tick); if (S.rec) { if (cancel) S.rec.cancel(); S.rec = null; } }

  // ------------------------------------------------------------ sample pieces → one clean WAV
  let updating = 0;
  async function update() {
    const my = ++updating;
    renderPieces(); $('pvSInfo').textContent = t('processing'); $('pvMsg').textContent = '';
    if (!S.pieces.length) { S.prepared = null; showSampleInfo(); return; }
    const ok = [];
    for (const p of S.pieces) {
      if (p.bad) continue;
      try { await A.prepareVoiceAudio([p.blob], { squeeze: false, maxSeconds: 600 }).then((r) => { p.secs = r.speechSeconds; }); ok.push(p.blob); }
      catch (e) { p.bad = true; }
    }
    if (my !== updating) return;
    try { S.prepared = ok.length ? await A.prepareVoiceAudio(ok, { maxSeconds: (S.info.limits && S.info.limits.maxSeconds) || 225 }) : null; } catch (e) { S.prepared = null; }
    if (my !== updating) return;
    renderPieces(); showSampleInfo();
    if (S.pieces.some((p) => p.bad)) $('pvMsg').textContent = t('err_read');
  }
  function renderPieces() {
    const ul = $('pvPieces'); if (!ul) return; ul.innerHTML = '';
    S.pieces.forEach((p, i) => {
      const li = document.createElement('li'); li.className = p.bad ? 'bad' : '';
      li.innerHTML = `<span>${p.rec ? '🎤' : '📁'} ${esc(p.label)}${p.secs ? ` · ${mmss(p.secs)}` : ''}${p.bad ? ' ⚠️' : ''}</span>`;
      const b = document.createElement('button'); b.className = 'mini'; b.textContent = t('remove');
      b.onclick = () => { S.pieces.splice(i, 1); update(); };
      li.appendChild(b); ul.appendChild(li);
    });
  }
  function showSampleInfo(liveExtra = 0) {
    const lim = (S.info && S.info.limits) || { minSeconds: 30, bestFrom: 120, bestTo: 180 };
    const have = (S.prepared ? S.prepared.seconds : 0) + liveExtra * 0.9;
    const bar = $('pvMeterBar'); if (!bar) return;
    bar.style.width = `${Math.min(100, (have / lim.bestTo) * 100)}%`;
    bar.className = have >= lim.bestFrom ? 'great' : have >= lim.minSeconds ? 'good' : '';
    $('pvMeterText').textContent = `${mmss(have)} / ${mmss(lim.bestFrom)}–${mmss(lim.bestTo)}`;
    const info = $('pvSInfo'); if (liveExtra) return;
    if (!S.prepared) { info.textContent = t('need_more', { min: lim.minSeconds }); return; }
    const s = S.prepared.seconds;
    let html = s >= lim.bestFrom ? `<span class="ok">${esc(t('great', { t: mmss(s) }))}</span>` : s >= lim.minSeconds ? `<span class="ok">${esc(t('good', { t: mmss(s) }))}</span> ${esc(t('need_more', { min: lim.minSeconds }).split('—')[1] || '')}` : esc(t('so_far', { t: mmss(s) })) + ' — ' + esc(t('need_more', { min: lim.minSeconds }));
    if (S.prepared.peak < 0.03) html += ` <span class="warn">${esc(t('too_quiet'))}</span>`;
    if (S.prepared.clipped > 0.01) html += ` <span class="warn">${esc(t('too_loud'))}</span>`;
    if (S.prepared.speechSeconds < lim.minSeconds) html = esc(t('so_far', { t: mmss(S.prepared.speechSeconds) })) + ' — ' + esc(t('need_more', { min: lim.minSeconds }));
    if (S.info.engine === 'openai' && s > lim.openaiSeconds) html += `<br><small>${esc(t('openai_note', { s: lim.openaiSeconds }))}</small>`;
    info.innerHTML = html;
  }

  // ------------------------------------------------------------ create
  async function create() {
    const lim = S.info.limits || { minSeconds: 30 };
    if (!S.prepared || S.prepared.speechSeconds < lim.minSeconds * 0.9) { $('pvMsg').textContent = t('need_more', { min: lim.minSeconds }); return; }
    const c = S.info.consent; const opt = c.options[S.consentChoice] || c.selected;
    const form = new FormData();
    form.append('name', S.name); form.append('relation', S.relation); form.append('language', S.voiceLang);
    if (S.photo !== undefined) form.append('photo', S.photo || '');
    if (S.profileId) form.append('profileId', String(S.profileId));
    form.append('checkboxes', JSON.stringify(S.checks));
    form.append('consentLanguage', (opt.language || 'en').slice(0, 12));
    form.append('consentText', c.kind === 'statement' ? opt.text.split('{owner}').join(S.name) : opt.text);
    form.append('consent', S.consentBlob, 'consent.wav');
    form.append('sample', S.prepared.wav, 'sample.wav');
    form.append('sampleSeconds', String(Math.round(S.prepared.speechSeconds)));
    S.step = 'creating'; render();
    try {
      S.result = await api('/api/personal-voice', { method: 'POST', form, timeout: 180000 });
      S.step = 'done'; render();
      if (S.opts.onCreated) S.opts.onCreated(S.result);
    } catch (e) {
      const code = e.data && e.data.error;
      const step = { owner_name_required: 'who', consent_incomplete: 'perm', consent_recording_required: 'perm', voice_rejected: 'perm', samples_too_short: 'voice', sample_format: 'voice', bad_photo: 'who' }[code] || 'voice';
      S.error = { message: e.name === 'AbortError' ? 'The voice service is taking too long. Please try again.' : (e.data && e.data.message) || e.message, step,
        detail: e.data && e.data.detail && !String((e.data && e.data.message) || '').includes(String(e.data.detail).slice(0, 40)) ? String(e.data.detail).slice(0, 300) : '',
        setup: ['clone_plan', 'clone_limit', 'clone_permission', 'clone_auth', 'openai_not_eligible'].includes(code) };
      S.step = 'error'; render();
    }
  }

  async function squarePhoto(f) {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(f); });
    const c = document.createElement('canvas'); c.width = c.height = 256; const s = Math.min(img.width, img.height);
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 256, 256);
    return c.toDataURL('image/jpeg', 0.82);
  }

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('pvModal').hidden && S.step !== 'creating') close(); });
  window.SaathiPersonalVoice = { open, close, _state: S };
})();
