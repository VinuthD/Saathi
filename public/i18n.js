/* Shared phrases & word lists for Saathi (used by both the server and the browser).
 * Languages: en (English), hi (Hindi), kn (Kannada), ta (Tamil), te (Telugu).
 * NOTE: Translations were written carefully but should be reviewed by native speakers
 * before a public launch. Hindi strings avoid gendered first-person verbs on purpose,
 * because the companion's voice can be male or female. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SAATHI_I18N = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const LANGS = {
    en: { name: 'English', native: 'English', bcp47: 'en-IN' },
    hi: { name: 'Hindi', native: 'हिंदी', bcp47: 'hi-IN' },
    kn: { name: 'Kannada', native: 'ಕನ್ನಡ', bcp47: 'kn-IN' },
    ta: { name: 'Tamil', native: 'தமிழ்', bcp47: 'ta-IN' },
    te: { name: 'Telugu', native: 'తెలుగు', bcp47: 'te-IN' },
  };

  const P = {
    en: {
      switching_to: "Okay, let's talk with {name}.",
      which_profile: "Who would you like to talk to? You can say a name from your companions.",
      opening: "Okay, opening it now.",
      add_voice_start: "Let's add a new voice. Tell me the person's name and how they are related to you, or fill it in on the screen.",
      change_voice_start: "Here are the voices you can choose from. Tap the play button to listen, then choose the one you like.",
      profile_disclosure: "Just so you know, I'm your AI companion using {name}'s profile. I'm not {name} myself, but I'm happy to talk about them with you.",
      nice_to_meet: "Nice to meet you, {name}!",
      dash_greet: "Namaskara, {name}! Who would you like to talk with today?",
      dash_greet_noname: "Namaskara! Who would you like to talk with today?",
      ask_name_login: "What would you like me to call you?",
      command_unclear: "Sorry, I didn't understand. You can say 'Talk to' and a name, or 'Show my conversations'.",
      confirm_lang: "Shall I change the language to {lang}?",
      voice_set: "Okay, {name} will now use this voice.",
      login_welcome: "Hello! I'm here to talk with you. To get started, let's log in so I can remember you and our conversations.",
      ask_phone: "Please say your mobile number, one digit at a time. You can also tap it on the keypad.",
      confirm_phone: "I heard {digits}. Is that right?",
      bad_phone: "Sorry, I need a 10-digit mobile number. Please say it again, slowly.",
      ask_pin: "Thank you. Now please say your 4-digit PIN, or tap it on the keypad.",
      wrong_pin: "That PIN didn't match. Please try once more.",
      locked: "For your safety, I've paused logins for 15 minutes. A family member can help you reset your PIN.",
      new_account: "I don't have an account with this number yet. Shall I create one for you?",
      choose_pin: "Please choose a 4-digit PIN that is easy for you to remember, and say it now.",
      repeat_pin: "Please say the same PIN once more.",
      pin_mismatch: "The two PINs were different. Let's try again. Please say a new 4-digit PIN.",
      weak_pin: "That PIN is too easy for someone to guess. Please choose a different one.",
      login_ok: "Welcome back, {name}!",
      account_created: "Your account is ready. Let's get to know each other.",
      login_later: "Okay. Whenever you're ready, tap the big button.",
      alert_sent: "I've also sent a message to {contact} so they know you may need them.",
      no_answer_yet: "Take your time. I'm listening.",
      welcome: "Hello! I'm here to talk with you. How are you today?",
      ack_feeling: 'Thank you for telling me.',
      ask_language: 'I can talk with you in Kannada, Hindi, Tamil, Telugu or English. Which language would you like?',
      lang_detected_confirm: "It sounds like you're speaking English. Shall we talk in English?",
      lang_set: "Okay, we'll talk in English.",
      ask_name: 'What is your name?',
      confirm_name: 'Did I hear that right — {name}?',
      ask_call_name: 'What would you like me to call you? For example {name}, or Amma, or Appa.',
      ask_voice: "Would you like me to speak with a woman's voice or a man's voice?",
      ask_companion_name: 'And what would you like to call me? You can give me any name, or just call me Saathi.',
      ask_pace: 'Is my speaking speed comfortable, or should I speak more slowly?',
      done: "Thank you, {call}. Just so you know, I'm an AI companion, not a real person, but I'm always here to chat. If you'd like me to repeat anything, just say 'repeat'. So tell me, how has your day been?",
      didnt_catch: "Sorry, I didn't quite catch that. Could you say it once more?",
      didnt_catch_noisy: "I'm having trouble hearing you clearly. If the TV or fan is loud, could you come a little closer to the phone and say it again?",
      skipped: "That's fine, we can skip that.",
      yes_no_hint: 'Please say yes or no.',
      net_error: "I'm having trouble connecting to the internet. Let me try again.",
      net_error_final: "The internet isn't working right now. Please tap the big button to try again in a little while.",
      mic_denied: "I need permission to use the microphone so I can hear you. Please tap 'Allow'. If it still doesn't work, please ask a family member to turn on the microphone for this app in the phone settings.",
      mic_missing: "I can't find a microphone on this phone.",
      idle_prompt: "I'm still here. Whenever you'd like to talk, just start speaking.",
      goodbye: 'It was lovely talking with you. Tap the big button whenever you want to talk again. Take care.',
      call_prompt: 'Tap the big green button to call {name}.',
      no_contact: "I don't have a phone number for {name} yet. A family member can add it in the family setup.",
      crisis_contact: "I'm really sorry you're feeling this way. You matter, and you don't have to go through this alone. Please talk to someone right now — you can call {contact}, or the free Tele-MANAS helpline at 1-4-4-1-6. If you are in danger, call 1-1-2. I'm right here with you.",
      crisis_nocontact: "I'm really sorry you're feeling this way. You matter, and you don't have to go through this alone. Please talk to someone you trust right now, or call the free Tele-MANAS helpline at 1-4-4-1-6. If you are in danger, call 1-1-2. I'm right here with you.",
      medical: 'This sounds serious. Please call 1-1-2 for emergency help right now, or tap the red button.',
      medical_contact: 'You can also call {contact} — tap the green button.',
      forget_confirm: 'Do you want me to forget everything I remember about you? Please say yes or no.',
      forgot_all: "Okay, I've forgotten everything we talked about. We can start fresh.",
      forget_cancel: "Okay, I won't forget anything.",
      voice_offer: '{owner} has recorded their voice so that I can speak in a voice like theirs. I will still be your AI companion, not {owner}. Would you like me to use this voice?',
      voice_on: "Okay, I'll use this voice now. Remember, I'm your AI companion, not {owner}.",
      voice_off: "Okay, I'll keep my usual voice.",
      voice_disclosure: "Just a gentle reminder: I'm your AI companion. {owner} recorded their voice for me, but I'm not {owner}.",
      llm_fallback: "Sorry, I'm having a little trouble answering right now. Could you say that again?",
      slower: "Okay, I'll speak more slowly.",
      faster: "Okay, I'll speak a little faster.",
      louder: "Okay, I've made my voice louder.",
      softer: "Okay, I've made my voice a little softer.",
      tap_mode_on: 'Okay. From now on, please tap the big button before you speak.',
      handsfree_on: "Okay. You don't need to tap the button any more — just speak.",
      returning_greeting: "Hello {call}! It's lovely to hear from you again. How are you today?",
    },
    hi: {
      switching_to: "ठीक है, चलिए {name} से बात करते हैं।",
      which_profile: "आप किससे बात करना चाहेंगे? अपने साथियों में से कोई नाम बोलिए।",
      opening: "ठीक है, अभी खोल रहे हैं।",
      add_voice_start: "चलिए नई आवाज़ जोड़ते हैं। उस व्यक्ति का नाम और आपसे रिश्ता बताइए, या स्क्रीन पर भर दीजिए।",
      change_voice_start: "ये रही आवाज़ें। सुनने के लिए प्ले बटन दबाइए, फिर जो पसंद आए उसे चुनिए।",
      profile_disclosure: "बस इतना बता दूँ — मैं {name} की प्रोफ़ाइल वाला आपका AI साथी हूँ। मैं ख़ुद {name} नहीं हूँ, पर उनके बारे में आपसे बात करके ख़ुशी होगी।",
      nice_to_meet: "आपसे मिलकर अच्छा लगा, {name}!",
      dash_greet: "नमस्ते, {name}! आज आप किससे बात करना चाहेंगे?",
      dash_greet_noname: "नमस्ते! आज आप किससे बात करना चाहेंगे?",
      ask_name_login: "मैं आपको किस नाम से बुलाऊँ?",
      command_unclear: "माफ़ कीजिए, समझ नहीं आया। आप 'किसी नाम से बात करनी है' या 'मेरी बातचीत दिखाओ' कह सकते हैं।",
      confirm_lang: "क्या भाषा {lang} कर दें?",
      voice_set: "ठीक है, अब {name} इसी आवाज़ में बात करेंगे।",
      login_welcome: "नमस्ते! मैं आपसे बात करने के लिए यहाँ हूँ। शुरू करने के लिए, चलिए लॉग इन करते हैं, ताकि आपकी और हमारी बातें याद रहें।",
      ask_phone: "कृपया अपना मोबाइल नंबर बोलिए, एक-एक अंक करके। आप इसे कीपैड पर दबा भी सकते हैं।",
      confirm_phone: "मैंने यह नंबर सुना: {digits}। क्या यह सही है?",
      bad_phone: "माफ़ कीजिए, 10 अंकों का मोबाइल नंबर चाहिए। कृपया धीरे-धीरे फिर से बोलिए।",
      ask_pin: "धन्यवाद। अब अपना 4 अंकों का पिन बोलिए, या कीपैड पर दबाइए।",
      wrong_pin: "यह पिन सही नहीं है। कृपया एक बार फिर कोशिश कीजिए।",
      locked: "आपकी सुरक्षा के लिए, लॉग इन 15 मिनट के लिए रोक दिया गया है। परिवार का कोई सदस्य पिन बदलने में आपकी मदद कर सकता है।",
      new_account: "इस नंबर से अभी कोई खाता नहीं है। क्या आपके लिए नया खाता बना दें?",
      choose_pin: "कृपया 4 अंकों का एक पिन चुनिए जो आपको आसानी से याद रहे, और उसे अभी बोलिए।",
      repeat_pin: "कृपया वही पिन एक बार फिर बोलिए।",
      pin_mismatch: "दोनों पिन अलग थे। चलिए फिर से कोशिश करते हैं। कृपया 4 अंकों का नया पिन बोलिए।",
      weak_pin: "यह पिन बहुत आसान है, कोई भी अंदाज़ा लगा सकता है। कृपया कोई दूसरा पिन चुनिए।",
      login_ok: "फिर से स्वागत है, {name}!",
      account_created: "आपका खाता तैयार है। चलिए, एक-दूसरे को जानते हैं।",
      login_later: "ठीक है। जब भी तैयार हों, बड़ा बटन दबाइए।",
      alert_sent: 'मैंने {contact} को भी संदेश भेज दिया है, ताकि उन्हें पता रहे कि आपको उनकी ज़रूरत हो सकती है।',
      no_answer_yet: 'आराम से बोलिए, हम सुन रहे हैं।',
      welcome: 'नमस्ते! मैं आपसे बात करने के लिए यहाँ हूँ। आज आप कैसे हैं?',
      ack_feeling: 'बताने के लिए शुक्रिया।',
      ask_language: 'आप किस भाषा में बात करना चाहेंगे? कन्नड़, हिंदी, तमिल, तेलुगु या अंग्रेज़ी?',
      lang_detected_confirm: 'लगता है आप हिंदी में बोल रहे हैं। क्या हम हिंदी में बात करें?',
      lang_set: 'ठीक है, हम हिंदी में बात करेंगे।',
      ask_name: 'आपका नाम क्या है?',
      confirm_name: 'क्या मैंने सही सुना — {name}?',
      ask_call_name: 'मैं आपको किस नाम से बुलाऊँ? जैसे {name} जी, अम्मा, या बाबूजी।',
      ask_voice: 'क्या मैं महिला की आवाज़ में बात करूँ या पुरुष की आवाज़ में?',
      ask_companion_name: 'और आप मुझे किस नाम से बुलाना चाहेंगे? आप कोई भी नाम दे सकते हैं, या मुझे साथी कह सकते हैं।',
      ask_pace: 'क्या मेरे बोलने की रफ़्तार ठीक है, या मैं और धीरे बोलूँ?',
      done: "धन्यवाद, {call}। बस इतना बता दूँ — मैं एक AI साथी हूँ, कोई असली इंसान नहीं, लेकिन बात करने के लिए मैं हमेशा यहाँ हूँ। अगर कुछ दोबारा सुनना हो तो बस 'फिर से बोलो' कहिए। तो बताइए, आज का दिन कैसा रहा?",
      didnt_catch: 'माफ़ कीजिए, आपकी बात ठीक से सुनाई नहीं दी। क्या आप एक बार फिर बोलेंगे?',
      didnt_catch_noisy: 'आपकी आवाज़ साफ़ सुनाई नहीं दे रही। अगर टीवी या पंखे की आवाज़ ज़्यादा है, तो फ़ोन के थोड़ा पास आकर फिर से बोलिए।',
      skipped: 'कोई बात नहीं, इसे छोड़ देते हैं।',
      yes_no_hint: 'कृपया हाँ या ना कहिए।',
      net_error: 'इंटरनेट से जुड़ने में दिक्कत हो रही है। फिर से कोशिश की जा रही है।',
      net_error_final: 'अभी इंटरनेट काम नहीं कर रहा है। थोड़ी देर बाद बड़ा बटन दबाकर फिर से कोशिश कीजिए।',
      mic_denied: "आपकी आवाज़ सुनने के लिए माइक्रोफ़ोन की अनुमति चाहिए। कृपया 'Allow' दबाइए। अगर फिर भी काम न करे, तो परिवार के किसी सदस्य से फ़ोन की सेटिंग में इस ऐप के लिए माइक्रोफ़ोन चालू करवाइए।",
      mic_missing: 'इस फ़ोन में माइक्रोफ़ोन नहीं मिल रहा है।',
      idle_prompt: 'मैं यहीं हूँ। जब भी बात करनी हो, बस बोलना शुरू कीजिए।',
      goodbye: 'आपसे बात करके बहुत अच्छा लगा। जब भी बात करनी हो, बड़ा बटन दबाइए। अपना ख़याल रखिए।',
      call_prompt: '{name} को फ़ोन करने के लिए बड़ा हरा बटन दबाइए।',
      no_contact: 'मेरे पास अभी {name} का नंबर नहीं है। परिवार का कोई सदस्य फ़ैमिली सेटअप में नंबर जोड़ सकता है।',
      crisis_contact: 'मुझे बहुत दुख है कि आप ऐसा महसूस कर रहे हैं। आप बहुत मायने रखते हैं, और आपको यह अकेले नहीं सहना है। कृपया अभी किसी से बात कीजिए — आप {contact} को फ़ोन कर सकते हैं, या मुफ़्त टेली-मानस हेल्पलाइन 1-4-4-1-6 पर। अगर आप ख़तरे में हैं, तो 1-1-2 पर फ़ोन कीजिए। मैं यहीं आपके साथ हूँ।',
      crisis_nocontact: 'मुझे बहुत दुख है कि आप ऐसा महसूस कर रहे हैं। आप बहुत मायने रखते हैं, और आपको यह अकेले नहीं सहना है। कृपया अभी किसी भरोसेमंद व्यक्ति से बात कीजिए, या मुफ़्त टेली-मानस हेल्पलाइन 1-4-4-1-6 पर फ़ोन कीजिए। अगर आप ख़तरे में हैं, तो 1-1-2 पर फ़ोन कीजिए। मैं यहीं आपके साथ हूँ।',
      medical: 'यह गंभीर लग रहा है। कृपया अभी 1-1-2 पर फ़ोन कीजिए, या लाल बटन दबाइए।',
      medical_contact: 'आप {contact} को भी फ़ोन कर सकते हैं — हरा बटन दबाइए।',
      forget_confirm: 'क्या आप चाहते हैं कि आपके बारे में याद रखी गई सारी बातें मिटा दी जाएँ? कृपया हाँ या ना कहिए।',
      forgot_all: 'ठीक है, हमारी सारी पुरानी बातें मिटा दी गई हैं। अब हम नए सिरे से शुरू कर सकते हैं।',
      forget_cancel: 'ठीक है, कुछ भी नहीं मिटाया गया।',
      voice_offer: '{owner} ने अपनी आवाज़ रिकॉर्ड की है, ताकि मैं उनकी जैसी आवाज़ में बात कर सकूँ। फिर भी मैं {owner} नहीं, आपका AI साथी ही हूँ। क्या आप चाहेंगे कि मैं यह आवाज़ इस्तेमाल करूँ?',
      voice_on: 'ठीक है, अब से यही आवाज़ होगी। याद रखिए, मैं {owner} नहीं, आपका AI साथी हूँ।',
      voice_off: 'ठीक है, मेरी आवाज़ पहले जैसी ही रहेगी।',
      voice_disclosure: 'एक छोटी-सी याद: मैं आपका AI साथी हूँ। {owner} ने मेरे लिए अपनी आवाज़ रिकॉर्ड की है, लेकिन मैं {owner} नहीं हूँ।',
      llm_fallback: 'माफ़ कीजिए, अभी जवाब देने में थोड़ी दिक्कत हो रही है। क्या आप फिर से बोलेंगे?',
      slower: 'ठीक है, अब बोलने की रफ़्तार धीमी कर दी है।',
      faster: 'ठीक है, अब बोलने की रफ़्तार थोड़ी तेज़ कर दी है।',
      louder: 'ठीक है, आवाज़ बढ़ा दी है।',
      softer: 'ठीक है, आवाज़ थोड़ी कम कर दी है।',
      tap_mode_on: 'ठीक है। अब से बोलने से पहले बड़ा बटन दबाइए।',
      handsfree_on: 'ठीक है। अब बटन दबाने की ज़रूरत नहीं, बस बोलिए।',
      returning_greeting: 'नमस्ते {call}! आपसे फिर बात करके अच्छा लग रहा है। आज आप कैसे हैं?',
    },
    kn: {
      switching_to: "ಸರಿ, {name} ಅವರ ಜೊತೆ ಮಾತನಾಡೋಣ.",
      which_profile: "ನೀವು ಯಾರ ಜೊತೆ ಮಾತನಾಡಲು ಇಷ್ಟಪಡುತ್ತೀರಿ? ನಿಮ್ಮ ಸಂಗಾತಿಗಳಲ್ಲಿ ಒಂದು ಹೆಸರು ಹೇಳಿ.",
      opening: "ಸರಿ, ಈಗ ತೆರೆಯುತ್ತಿದ್ದೇನೆ.",
      add_voice_start: "ಹೊಸ ಧ್ವನಿ ಸೇರಿಸೋಣ. ಆ ವ್ಯಕ್ತಿಯ ಹೆಸರು ಮತ್ತು ನಿಮಗೆ ಅವರು ಏನಾಗಬೇಕು ಎಂದು ಹೇಳಿ, ಅಥವಾ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ ತುಂಬಿ.",
      change_voice_start: "ಇಲ್ಲಿ ನೀವು ಆರಿಸಬಹುದಾದ ಧ್ವನಿಗಳಿವೆ. ಕೇಳಲು ಪ್ಲೇ ಬಟನ್ ಒತ್ತಿ, ನಂತರ ಇಷ್ಟವಾದದ್ದನ್ನು ಆರಿಸಿ.",
      profile_disclosure: "ಒಂದು ವಿಷಯ — ನಾನು {name} ಅವರ ಪ್ರೊಫೈಲ್ ಬಳಸುತ್ತಿರುವ ನಿಮ್ಮ AI ಸಂಗಾತಿ. ನಾನು ಸ್ವತಃ {name} ಅಲ್ಲ, ಆದರೆ ಅವರ ಬಗ್ಗೆ ನಿಮ್ಮ ಜೊತೆ ಮಾತನಾಡಲು ಖುಷಿ.",
      nice_to_meet: "ನಿಮ್ಮನ್ನು ಭೇಟಿಯಾಗಿ ಖುಷಿಯಾಯಿತು, {name}!",
      dash_greet: "ನಮಸ್ಕಾರ, {name}! ಇವತ್ತು ಯಾರ ಜೊತೆ ಮಾತನಾಡಲು ಇಷ್ಟಪಡುತ್ತೀರಿ?",
      dash_greet_noname: "ನಮಸ್ಕಾರ! ಇವತ್ತು ಯಾರ ಜೊತೆ ಮಾತನಾಡಲು ಇಷ್ಟಪಡುತ್ತೀರಿ?",
      ask_name_login: "ನಾನು ನಿಮ್ಮನ್ನು ಹೇಗೆ ಕರೆಯಲಿ?",
      command_unclear: "ಕ್ಷಮಿಸಿ, ಅರ್ಥವಾಗಲಿಲ್ಲ. 'ಒಬ್ಬರ ಹೆಸರು ಹೇಳಿ ಮಾತಾಡಬೇಕು' ಅಥವಾ 'ನನ್ನ ಹಳೆಯ ಮಾತುಕತೆ ತೋರಿಸಿ' ಎಂದು ಹೇಳಬಹುದು.",
      confirm_lang: "ಭಾಷೆಯನ್ನು {lang} ಗೆ ಬದಲಾಯಿಸಲೇ?",
      voice_set: "ಸರಿ, ಈಗಿನಿಂದ {name} ಈ ಧ್ವನಿಯಲ್ಲಿ ಮಾತನಾಡುತ್ತಾರೆ.",
      login_welcome: "ನಮಸ್ಕಾರ! ನಾನು ನಿಮ್ಮ ಜೊತೆ ಮಾತನಾಡಲು ಇಲ್ಲಿದ್ದೇನೆ. ನಿಮ್ಮನ್ನೂ ನಮ್ಮ ಮಾತುಗಳನ್ನೂ ನೆನಪಿಟ್ಟುಕೊಳ್ಳಲು, ಮೊದಲು ಲಾಗಿನ್ ಮಾಡೋಣ.",
      ask_phone: "ದಯವಿಟ್ಟು ನಿಮ್ಮ ಮೊಬೈಲ್ ನಂಬರ್ ಅನ್ನು ಒಂದೊಂದೇ ಅಂಕಿ ಹೇಳಿ. ಕೀಪ್ಯಾಡ್‌ನಲ್ಲೂ ಒತ್ತಬಹುದು.",
      confirm_phone: "ನನಗೆ ಕೇಳಿಸಿದ್ದು: {digits}. ಇದು ಸರಿಯೇ?",
      bad_phone: "ಕ್ಷಮಿಸಿ, 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ನಂಬರ್ ಬೇಕು. ದಯವಿಟ್ಟು ನಿಧಾನವಾಗಿ ಮತ್ತೆ ಹೇಳಿ.",
      ask_pin: "ಧನ್ಯವಾದ. ಈಗ ನಿಮ್ಮ 4 ಅಂಕಿಯ ಪಿನ್ ಹೇಳಿ, ಅಥವಾ ಕೀಪ್ಯಾಡ್‌ನಲ್ಲಿ ಒತ್ತಿ.",
      wrong_pin: "ಈ ಪಿನ್ ಸರಿಯಿಲ್ಲ. ದಯವಿಟ್ಟು ಇನ್ನೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ.",
      locked: "ನಿಮ್ಮ ಸುರಕ್ಷತೆಗಾಗಿ, 15 ನಿಮಿಷ ಲಾಗಿನ್ ನಿಲ್ಲಿಸಲಾಗಿದೆ. ಪಿನ್ ಬದಲಾಯಿಸಲು ಮನೆಯವರು ಸಹಾಯ ಮಾಡಬಹುದು.",
      new_account: "ಈ ನಂಬರ್‌ನಲ್ಲಿ ಇನ್ನೂ ಖಾತೆ ಇಲ್ಲ. ನಿಮಗಾಗಿ ಹೊಸ ಖಾತೆ ಮಾಡಲೇ?",
      choose_pin: "ನಿಮಗೆ ಸುಲಭವಾಗಿ ನೆನಪಿರುವ 4 ಅಂಕಿಯ ಪಿನ್ ಆರಿಸಿ, ಈಗ ಹೇಳಿ.",
      repeat_pin: "ದಯವಿಟ್ಟು ಅದೇ ಪಿನ್ ಅನ್ನು ಇನ್ನೊಮ್ಮೆ ಹೇಳಿ.",
      pin_mismatch: "ಎರಡು ಪಿನ್‌ಗಳು ಬೇರೆ ಬೇರೆ ಇದ್ದವು. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸೋಣ. ದಯವಿಟ್ಟು ಹೊಸ 4 ಅಂಕಿಯ ಪಿನ್ ಹೇಳಿ.",
      weak_pin: "ಈ ಪಿನ್ ತುಂಬಾ ಸುಲಭ, ಯಾರಾದರೂ ಊಹಿಸಬಹುದು. ದಯವಿಟ್ಟು ಬೇರೆ ಪಿನ್ ಆರಿಸಿ.",
      login_ok: "ಮತ್ತೆ ಸ್ವಾಗತ, {name}!",
      account_created: "ನಿಮ್ಮ ಖಾತೆ ಸಿದ್ಧವಾಗಿದೆ. ಬನ್ನಿ, ಒಬ್ಬರನ್ನೊಬ್ಬರು ಪರಿಚಯ ಮಾಡಿಕೊಳ್ಳೋಣ.",
      login_later: "ಸರಿ. ಯಾವಾಗ ಬೇಕಾದರೂ ದೊಡ್ಡ ಬಟನ್ ಒತ್ತಿ.",
      alert_sent: '{contact} ಅವರಿಗೂ ಒಂದು ಸಂದೇಶ ಕಳುಹಿಸಿದ್ದೇನೆ, ನಿಮಗೆ ಅವರ ಅಗತ್ಯ ಇರಬಹುದು ಎಂದು ಅವರಿಗೆ ತಿಳಿಯಲಿ.',
      no_answer_yet: 'ನಿಧಾನವಾಗಿ ಹೇಳಿ, ನಾನು ಕೇಳುತ್ತಿದ್ದೇನೆ.',
      welcome: 'ನಮಸ್ಕಾರ! ನಾನು ನಿಮ್ಮ ಜೊತೆ ಮಾತನಾಡಲು ಇಲ್ಲಿದ್ದೇನೆ. ಇವತ್ತು ಹೇಗಿದ್ದೀರಿ?',
      ack_feeling: 'ಹೇಳಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದ.',
      ask_language: 'ನೀವು ಯಾವ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಲು ಇಷ್ಟಪಡುತ್ತೀರಿ? ಕನ್ನಡ, ಹಿಂದಿ, ತಮಿಳು, ತೆಲುಗು ಅಥವಾ ಇಂಗ್ಲಿಷ್?',
      lang_detected_confirm: 'ನೀವು ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡುತ್ತಿರುವಂತಿದೆ. ನಾವು ಕನ್ನಡದಲ್ಲೇ ಮಾತನಾಡೋಣವೇ?',
      lang_set: 'ಸರಿ, ನಾವು ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡೋಣ.',
      ask_name: 'ನಿಮ್ಮ ಹೆಸರು ಏನು?',
      confirm_name: 'ನಾನು ಸರಿಯಾಗಿ ಕೇಳಿಸಿಕೊಂಡೆನಾ — {name}?',
      ask_call_name: 'ನಾನು ನಿಮ್ಮನ್ನು ಹೇಗೆ ಕರೆಯಲಿ? ಉದಾಹರಣೆಗೆ {name} ಅವರೇ, ಅಮ್ಮ, ಅಥವಾ ಅಪ್ಪ.',
      ask_voice: 'ನಾನು ಹೆಂಗಸಿನ ಧ್ವನಿಯಲ್ಲಿ ಮಾತನಾಡಲೇ, ಅಥವಾ ಗಂಡಸಿನ ಧ್ವನಿಯಲ್ಲಿ?',
      ask_companion_name: 'ಮತ್ತೆ, ನೀವು ನನ್ನನ್ನು ಯಾವ ಹೆಸರಿನಿಂದ ಕರೆಯಲು ಇಷ್ಟಪಡುತ್ತೀರಿ? ಯಾವುದೇ ಹೆಸರು ಕೊಡಬಹುದು, ಅಥವಾ ನನ್ನನ್ನು ಸಾಥಿ ಎಂದು ಕರೆಯಬಹುದು.',
      ask_pace: 'ನಾನು ಮಾತನಾಡುವ ವೇಗ ಸರಿಯಾಗಿದೆಯೇ, ಅಥವಾ ಇನ್ನೂ ನಿಧಾನವಾಗಿ ಮಾತನಾಡಲೇ?',
      done: "ಧನ್ಯವಾದಗಳು, {call}. ಒಂದು ವಿಷಯ ಹೇಳಬೇಕು — ನಾನು ಒಂದು AI ಸಂಗಾತಿ, ನಿಜವಾದ ವ್ಯಕ್ತಿ ಅಲ್ಲ. ಆದರೆ ಮಾತನಾಡಲು ನಾನು ಯಾವಾಗಲೂ ಇಲ್ಲಿದ್ದೇನೆ. ಏನಾದರೂ ಮತ್ತೆ ಕೇಳಬೇಕಾದರೆ 'ಮತ್ತೆ ಹೇಳಿ' ಅನ್ನಿ. ಹೇಳಿ, ಇವತ್ತಿನ ದಿನ ಹೇಗಿತ್ತು?",
      didnt_catch: 'ಕ್ಷಮಿಸಿ, ನನಗೆ ಸರಿಯಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಇನ್ನೊಮ್ಮೆ ಹೇಳುತ್ತೀರಾ?',
      didnt_catch_noisy: 'ನಿಮ್ಮ ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸುತ್ತಿಲ್ಲ. ಟಿವಿ ಅಥವಾ ಫ್ಯಾನ್ ಶಬ್ದ ಜಾಸ್ತಿ ಇದ್ದರೆ, ಫೋನ್ ಹತ್ತಿರ ಬಂದು ಇನ್ನೊಮ್ಮೆ ಹೇಳಿ.',
      skipped: 'ಪರವಾಗಿಲ್ಲ, ಇದನ್ನು ಬಿಟ್ಟುಬಿಡೋಣ.',
      yes_no_hint: 'ದಯವಿಟ್ಟು ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.',
      net_error: 'ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕದಲ್ಲಿ ತೊಂದರೆ ಆಗುತ್ತಿದೆ. ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸುತ್ತಿದ್ದೇನೆ.',
      net_error_final: 'ಈಗ ಇಂಟರ್ನೆಟ್ ಕೆಲಸ ಮಾಡುತ್ತಿಲ್ಲ. ಸ್ವಲ್ಪ ಹೊತ್ತಿನ ನಂತರ ದೊಡ್ಡ ಬಟನ್ ಒತ್ತಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
      mic_denied: "ನಿಮ್ಮ ಮಾತು ಕೇಳಲು ಮೈಕ್ರೋಫೋನ್ ಅನುಮತಿ ಬೇಕು. ದಯವಿಟ್ಟು 'Allow' ಒತ್ತಿ. ಆಗಲೂ ಕೆಲಸ ಮಾಡದಿದ್ದರೆ, ಫೋನ್ ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಈ ಆ್ಯಪ್‌ಗೆ ಮೈಕ್ರೋಫೋನ್ ಆನ್ ಮಾಡಲು ಮನೆಯವರ ಸಹಾಯ ಕೇಳಿ.",
      mic_missing: 'ಈ ಫೋನಿನಲ್ಲಿ ಮೈಕ್ರೋಫೋನ್ ಸಿಗುತ್ತಿಲ್ಲ.',
      idle_prompt: 'ನಾನು ಇಲ್ಲೇ ಇದ್ದೇನೆ. ಮಾತನಾಡಬೇಕೆನಿಸಿದಾಗ ಸುಮ್ಮನೆ ಮಾತನಾಡಲು ಶುರು ಮಾಡಿ.',
      goodbye: 'ನಿಮ್ಮ ಜೊತೆ ಮಾತನಾಡಿ ತುಂಬಾ ಖುಷಿಯಾಯಿತು. ಮತ್ತೆ ಮಾತನಾಡಬೇಕೆನಿಸಿದಾಗ ದೊಡ್ಡ ಬಟನ್ ಒತ್ತಿ. ಆರೋಗ್ಯ ನೋಡಿಕೊಳ್ಳಿ.',
      call_prompt: '{name} ಅವರಿಗೆ ಕರೆ ಮಾಡಲು ದೊಡ್ಡ ಹಸಿರು ಬಟನ್ ಒತ್ತಿ.',
      no_contact: 'ನನ್ನ ಬಳಿ ಇನ್ನೂ {name} ಅವರ ಫೋನ್ ನಂಬರ್ ಇಲ್ಲ. ಮನೆಯವರು ಫ್ಯಾಮಿಲಿ ಸೆಟಪ್‌ನಲ್ಲಿ ನಂಬರ್ ಸೇರಿಸಬಹುದು.',
      crisis_contact: 'ನೀವು ಹೀಗೆ ಅನುಭವಿಸುತ್ತಿರುವುದಕ್ಕೆ ನನಗೆ ತುಂಬಾ ಬೇಸರವಾಗಿದೆ. ನೀವು ತುಂಬಾ ಮುಖ್ಯ, ಇದನ್ನು ನೀವು ಒಬ್ಬರೇ ಎದುರಿಸಬೇಕಿಲ್ಲ. ದಯವಿಟ್ಟು ಈಗಲೇ ಯಾರ ಜೊತೆಯಾದರೂ ಮಾತನಾಡಿ — {contact} ಅವರಿಗೆ ಕರೆ ಮಾಡಬಹುದು, ಅಥವಾ ಉಚಿತ ಟೆಲಿ-ಮಾನಸ್ ಸಹಾಯವಾಣಿ 1-4-4-1-6 ಗೆ ಕರೆ ಮಾಡಬಹುದು. ನೀವು ಅಪಾಯದಲ್ಲಿದ್ದರೆ 1-1-2 ಗೆ ಕರೆ ಮಾಡಿ. ನಾನು ನಿಮ್ಮ ಜೊತೆಯಲ್ಲೇ ಇದ್ದೇನೆ.',
      crisis_nocontact: 'ನೀವು ಹೀಗೆ ಅನುಭವಿಸುತ್ತಿರುವುದಕ್ಕೆ ನನಗೆ ತುಂಬಾ ಬೇಸರವಾಗಿದೆ. ನೀವು ತುಂಬಾ ಮುಖ್ಯ, ಇದನ್ನು ನೀವು ಒಬ್ಬರೇ ಎದುರಿಸಬೇಕಿಲ್ಲ. ದಯವಿಟ್ಟು ಈಗಲೇ ನಿಮಗೆ ನಂಬಿಕೆಯಿರುವ ಯಾರ ಜೊತೆಯಾದರೂ ಮಾತನಾಡಿ, ಅಥವಾ ಉಚಿತ ಟೆಲಿ-ಮಾನಸ್ ಸಹಾಯವಾಣಿ 1-4-4-1-6 ಗೆ ಕರೆ ಮಾಡಿ. ನೀವು ಅಪಾಯದಲ್ಲಿದ್ದರೆ 1-1-2 ಗೆ ಕರೆ ಮಾಡಿ. ನಾನು ನಿಮ್ಮ ಜೊತೆಯಲ್ಲೇ ಇದ್ದೇನೆ.',
      medical: 'ಇದು ಗಂಭೀರವಾಗಿದೆ ಅನಿಸುತ್ತಿದೆ. ದಯವಿಟ್ಟು ಈಗಲೇ 1-1-2 ಗೆ ಕರೆ ಮಾಡಿ, ಅಥವಾ ಕೆಂಪು ಬಟನ್ ಒತ್ತಿ.',
      medical_contact: '{contact} ಅವರಿಗೂ ಕರೆ ಮಾಡಬಹುದು — ಹಸಿರು ಬಟನ್ ಒತ್ತಿ.',
      forget_confirm: 'ನಿಮ್ಮ ಬಗ್ಗೆ ನಾನು ನೆನಪಿಟ್ಟುಕೊಂಡಿರುವ ಎಲ್ಲವನ್ನೂ ಮರೆತುಬಿಡಬೇಕೇ? ದಯವಿಟ್ಟು ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.',
      forgot_all: 'ಸರಿ, ನಾವು ಮಾತನಾಡಿದ್ದೆಲ್ಲವನ್ನೂ ಮರೆತುಬಿಟ್ಟಿದ್ದೇನೆ. ಹೊಸದಾಗಿ ಶುರು ಮಾಡೋಣ.',
      forget_cancel: 'ಸರಿ, ಏನನ್ನೂ ಮರೆಯುವುದಿಲ್ಲ.',
      voice_offer: '{owner} ಅವರು ತಮ್ಮ ಧ್ವನಿಯನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಿದ್ದಾರೆ, ಇದರಿಂದ ನಾನು ಅವರಂತೆಯೇ ಇರುವ ಧ್ವನಿಯಲ್ಲಿ ಮಾತನಾಡಬಹುದು. ಆದರೂ ನಾನು {owner} ಅಲ್ಲ, ನಿಮ್ಮ AI ಸಂಗಾತಿ. ಈ ಧ್ವನಿಯನ್ನು ಬಳಸಲೇ?',
      voice_on: 'ಸರಿ, ಈಗಿನಿಂದ ಈ ಧ್ವನಿಯಲ್ಲಿ ಮಾತನಾಡುತ್ತೇನೆ. ನೆನಪಿರಲಿ, ನಾನು {owner} ಅಲ್ಲ, ನಿಮ್ಮ AI ಸಂಗಾತಿ.',
      voice_off: 'ಸರಿ, ನನ್ನ ಎಂದಿನ ಧ್ವನಿಯಲ್ಲೇ ಮಾತನಾಡುತ್ತೇನೆ.',
      voice_disclosure: 'ಒಂದು ಸಣ್ಣ ನೆನಪು: ನಾನು ನಿಮ್ಮ AI ಸಂಗಾತಿ. {owner} ಅವರು ನನಗಾಗಿ ತಮ್ಮ ಧ್ವನಿ ಕೊಟ್ಟಿದ್ದಾರೆ, ಆದರೆ ನಾನು {owner} ಅಲ್ಲ.',
      llm_fallback: 'ಕ್ಷಮಿಸಿ, ಈಗ ಉತ್ತರ ಕೊಡಲು ಸ್ವಲ್ಪ ತೊಂದರೆ ಆಗುತ್ತಿದೆ. ಇನ್ನೊಮ್ಮೆ ಹೇಳುತ್ತೀರಾ?',
      slower: 'ಸರಿ, ಇನ್ನು ನಿಧಾನವಾಗಿ ಮಾತನಾಡುತ್ತೇನೆ.',
      faster: 'ಸರಿ, ಸ್ವಲ್ಪ ವೇಗವಾಗಿ ಮಾತನಾಡುತ್ತೇನೆ.',
      louder: 'ಸರಿ, ಧ್ವನಿ ಜಾಸ್ತಿ ಮಾಡಿದ್ದೇನೆ.',
      softer: 'ಸರಿ, ಧ್ವನಿ ಸ್ವಲ್ಪ ಕಡಿಮೆ ಮಾಡಿದ್ದೇನೆ.',
      tap_mode_on: 'ಸರಿ. ಇನ್ನು ಮುಂದೆ ಮಾತನಾಡುವ ಮೊದಲು ದೊಡ್ಡ ಬಟನ್ ಒತ್ತಿ.',
      handsfree_on: 'ಸರಿ. ಇನ್ನು ಬಟನ್ ಒತ್ತುವ ಅಗತ್ಯವಿಲ್ಲ, ಸುಮ್ಮನೆ ಮಾತನಾಡಿ.',
      returning_greeting: 'ನಮಸ್ಕಾರ {call}! ಮತ್ತೆ ನಿಮ್ಮ ಜೊತೆ ಮಾತನಾಡಲು ಖುಷಿಯಾಗುತ್ತಿದೆ. ಇವತ್ತು ಹೇಗಿದ್ದೀರಿ?',
    },
    ta: {
      switching_to: "சரி, {name} உடன் பேசலாம்.",
      which_profile: "நீங்கள் யாருடன் பேச விரும்புகிறீர்கள்? உங்கள் துணைகளில் ஒரு பெயரைச் சொல்லுங்கள்.",
      opening: "சரி, இப்போது திறக்கிறேன்.",
      add_voice_start: "புதிய குரலைச் சேர்க்கலாம். அந்த நபரின் பெயரையும் உங்களுக்கு என்ன உறவு என்பதையும் சொல்லுங்கள், அல்லது திரையில் நிரப்புங்கள்.",
      change_voice_start: "இதோ நீங்கள் தேர்ந்தெடுக்கக்கூடிய குரல்கள். கேட்க ப்ளே பொத்தானை அழுத்துங்கள், பிறகு பிடித்ததைத் தேர்ந்தெடுங்கள்.",
      profile_disclosure: "ஒரு விஷயம் — நான் {name} அவர்களின் சுயவிவரத்தைப் பயன்படுத்தும் உங்கள் AI துணை. நான் {name} அல்ல, ஆனால் அவரைப் பற்றி உங்களுடன் பேச மகிழ்ச்சி.",
      nice_to_meet: "உங்களைச் சந்தித்ததில் மகிழ்ச்சி, {name}!",
      dash_greet: "வணக்கம், {name}! இன்று யாருடன் பேச விரும்புகிறீர்கள்?",
      dash_greet_noname: "வணக்கம்! இன்று யாருடன் பேச விரும்புகிறீர்கள்?",
      ask_name_login: "நான் உங்களை எப்படி அழைக்கட்டும்?",
      command_unclear: "மன்னிக்கவும், புரியவில்லை. 'ஒருவரின் பெயருடன் பேச வேண்டும்' அல்லது 'என் உரையாடல்களைக் காட்டு' என்று சொல்லலாம்.",
      confirm_lang: "மொழியை {lang} ஆக மாற்றட்டுமா?",
      voice_set: "சரி, இனி {name} இந்தக் குரலில் பேசுவார்.",
      login_welcome: "வணக்கம்! உங்களுடன் பேசுவதற்காக நான் இங்கே இருக்கிறேன். உங்களையும் நம் உரையாடல்களையும் நினைவில் வைத்துக்கொள்ள, முதலில் லாகின் செய்வோம்.",
      ask_phone: "தயவுசெய்து உங்கள் மொபைல் எண்ணை ஒவ்வொரு இலக்கமாகச் சொல்லுங்கள். கீபேடிலும் அழுத்தலாம்.",
      confirm_phone: "நான் கேட்டது: {digits}. இது சரியா?",
      bad_phone: "மன்னிக்கவும், 10 இலக்க மொபைல் எண் வேண்டும். தயவுசெய்து மெதுவாக மீண்டும் சொல்லுங்கள்.",
      ask_pin: "நன்றி. இப்போது உங்கள் 4 இலக்க பின் எண்ணைச் சொல்லுங்கள், அல்லது கீபேடில் அழுத்துங்கள்.",
      wrong_pin: "இந்தப் பின் எண் சரியில்லை. தயவுசெய்து இன்னொரு முறை முயற்சி செய்யுங்கள்.",
      locked: "உங்கள் பாதுகாப்பிற்காக, 15 நிமிடங்களுக்கு லாகின் நிறுத்தப்பட்டுள்ளது. பின் எண்ணை மாற்ற குடும்பத்தினர் உதவலாம்.",
      new_account: "இந்த எண்ணில் இன்னும் கணக்கு இல்லை. உங்களுக்காக புதிய கணக்கு உருவாக்கட்டுமா?",
      choose_pin: "உங்களுக்கு எளிதில் நினைவிருக்கும் 4 இலக்க பின் எண்ணைத் தேர்ந்தெடுத்து, இப்போது சொல்லுங்கள்.",
      repeat_pin: "தயவுசெய்து அதே பின் எண்ணை இன்னொரு முறை சொல்லுங்கள்.",
      pin_mismatch: "இரண்டு பின் எண்களும் வேறு வேறாக இருந்தன. மீண்டும் முயற்சிப்போம். தயவுசெய்து புதிய 4 இலக்க பின் எண்ணைச் சொல்லுங்கள்.",
      weak_pin: "இந்தப் பின் எண் மிகவும் எளிது, யார் வேண்டுமானாலும் ஊகிக்கலாம். தயவுசெய்து வேறு எண்ணைத் தேர்ந்தெடுங்கள்.",
      login_ok: "மீண்டும் வருக, {name}!",
      account_created: "உங்கள் கணக்கு தயார். வாருங்கள், ஒருவரை ஒருவர் தெரிந்துகொள்வோம்.",
      login_later: "சரி. தயாரானதும் பெரிய பொத்தானை அழுத்துங்கள்.",
      alert_sent: '{contact} அவர்களுக்கும் ஒரு செய்தி அனுப்பியிருக்கிறேன், உங்களுக்கு அவர்கள் தேவைப்படலாம் என்று அவர்களுக்குத் தெரியட்டும்.',
      no_answer_yet: 'நிதானமாகச் சொல்லுங்கள், நான் கேட்கிறேன்.',
      welcome: 'வணக்கம்! உங்களுடன் பேசுவதற்காக நான் இங்கே இருக்கிறேன். இன்று எப்படி இருக்கிறீர்கள்?',
      ack_feeling: 'சொன்னதற்கு நன்றி.',
      ask_language: 'நீங்கள் எந்த மொழியில் பேச விரும்புகிறீர்கள்? கன்னடம், இந்தி, தமிழ், தெலுங்கு அல்லது ஆங்கிலம்?',
      lang_detected_confirm: 'நீங்கள் தமிழில் பேசுவது போல் தெரிகிறது. நாம் தமிழிலேயே பேசலாமா?',
      lang_set: 'சரி, நாம் தமிழில் பேசலாம்.',
      ask_name: 'உங்கள் பெயர் என்ன?',
      confirm_name: 'நான் சரியாகக் கேட்டேனா — {name}?',
      ask_call_name: 'நான் உங்களை எப்படி அழைக்கட்டும்? உதாரணமாக {name}, அம்மா, அல்லது அப்பா.',
      ask_voice: 'நான் பெண் குரலில் பேசட்டுமா, அல்லது ஆண் குரலில் பேசட்டுமா?',
      ask_companion_name: 'என்னை நீங்கள் என்ன பெயரில் அழைக்க விரும்புகிறீர்கள்? எந்தப் பெயர் வேண்டுமானாலும் வைக்கலாம், அல்லது என்னை சாத்தி என்று அழைக்கலாம்.',
      ask_pace: 'நான் பேசும் வேகம் சரியாக இருக்கிறதா, அல்லது இன்னும் மெதுவாகப் பேசட்டுமா?',
      done: "நன்றி, {call}. ஒரு விஷயம் சொல்ல வேண்டும் — நான் ஒரு AI துணை, உண்மையான மனிதர் அல்ல. ஆனால் பேசுவதற்கு நான் எப்போதும் இங்கே இருப்பேன். ஏதாவது மீண்டும் கேட்க வேண்டுமென்றால் 'மீண்டும் சொல்' என்று சொல்லுங்கள். சொல்லுங்கள், இன்றைய நாள் எப்படி இருந்தது?",
      didnt_catch: 'மன்னிக்கவும், எனக்குச் சரியாகக் கேட்கவில்லை. இன்னொரு முறை சொல்வீர்களா?',
      didnt_catch_noisy: 'உங்கள் குரல் தெளிவாகக் கேட்கவில்லை. டிவி அல்லது மின்விசிறி சத்தம் அதிகமாக இருந்தால், ஃபோன் அருகில் வந்து மீண்டும் சொல்லுங்கள்.',
      skipped: 'பரவாயில்லை, இதை விட்டுவிடலாம்.',
      yes_no_hint: 'தயவுசெய்து ஆமாம் அல்லது இல்லை என்று சொல்லுங்கள்.',
      net_error: 'இணைய இணைப்பில் சிக்கல் இருக்கிறது. மீண்டும் முயற்சி செய்கிறேன்.',
      net_error_final: 'இப்போது இணையம் வேலை செய்யவில்லை. சிறிது நேரம் கழித்து பெரிய பொத்தானை அழுத்தி மீண்டும் முயற்சி செய்யுங்கள்.',
      mic_denied: "உங்கள் குரலைக் கேட்க மைக்ரோஃபோன் அனுமதி தேவை. தயவுசெய்து 'Allow' அழுத்துங்கள். அப்போதும் வேலை செய்யவில்லை என்றால், ஃபோன் அமைப்புகளில் இந்த ஆப்பிற்கு மைக்ரோஃபோனை இயக்க குடும்பத்தினரின் உதவியைக் கேளுங்கள்.",
      mic_missing: 'இந்த ஃபோனில் மைக்ரோஃபோன் கிடைக்கவில்லை.',
      idle_prompt: 'நான் இங்கேயே இருக்கிறேன். பேச வேண்டும் என்றால் பேசத் தொடங்குங்கள்.',
      goodbye: 'உங்களுடன் பேசியது மிகவும் மகிழ்ச்சியாக இருந்தது. மீண்டும் பேச வேண்டும் என்றால் பெரிய பொத்தானை அழுத்துங்கள். உடம்பைப் பார்த்துக்கொள்ளுங்கள்.',
      call_prompt: '{name} அவர்களை அழைக்க பெரிய பச்சை பொத்தானை அழுத்துங்கள்.',
      no_contact: 'என்னிடம் இன்னும் {name} அவர்களின் ஃபோன் எண் இல்லை. குடும்பத்தினர் ஃபேமிலி செட்அப்பில் எண்ணைச் சேர்க்கலாம்.',
      crisis_contact: 'நீங்கள் இப்படி உணர்வது எனக்கு மிகவும் வருத்தமாக இருக்கிறது. நீங்கள் மிகவும் முக்கியமானவர், இதை நீங்கள் தனியாகச் சுமக்க வேண்டியதில்லை. தயவுசெய்து இப்போதே யாரிடமாவது பேசுங்கள் — {contact} அவர்களை அழைக்கலாம், அல்லது இலவச டெலி-மனஸ் உதவி எண் 1-4-4-1-6 ஐ அழைக்கலாம். நீங்கள் ஆபத்தில் இருந்தால் 1-1-2 ஐ அழையுங்கள். நான் உங்களுடனேயே இருக்கிறேன்.',
      crisis_nocontact: 'நீங்கள் இப்படி உணர்வது எனக்கு மிகவும் வருத்தமாக இருக்கிறது. நீங்கள் மிகவும் முக்கியமானவர், இதை நீங்கள் தனியாகச் சுமக்க வேண்டியதில்லை. தயவுசெய்து இப்போதே நீங்கள் நம்பும் யாரிடமாவது பேசுங்கள், அல்லது இலவச டெலி-மனஸ் உதவி எண் 1-4-4-1-6 ஐ அழையுங்கள். நீங்கள் ஆபத்தில் இருந்தால் 1-1-2 ஐ அழையுங்கள். நான் உங்களுடனேயே இருக்கிறேன்.',
      medical: 'இது தீவிரமானதாகத் தெரிகிறது. தயவுசெய்து இப்போதே 1-1-2 ஐ அழையுங்கள், அல்லது சிவப்பு பொத்தானை அழுத்துங்கள்.',
      medical_contact: '{contact} அவர்களையும் அழைக்கலாம் — பச்சை பொத்தானை அழுத்துங்கள்.',
      forget_confirm: 'உங்களைப் பற்றி நான் நினைவில் வைத்திருக்கும் எல்லாவற்றையும் மறந்துவிட வேண்டுமா? தயவுசெய்து ஆமாம் அல்லது இல்லை என்று சொல்லுங்கள்.',
      forgot_all: 'சரி, நாம் பேசிய எல்லாவற்றையும் மறந்துவிட்டேன். புதிதாகத் தொடங்கலாம்.',
      forget_cancel: 'சரி, எதையும் மறக்க மாட்டேன்.',
      voice_offer: '{owner} அவர்கள் தங்கள் குரலைப் பதிவு செய்திருக்கிறார்கள், அதனால் நான் அவர்களைப் போன்ற குரலில் பேச முடியும். ஆனாலும் நான் {owner} அல்ல, உங்கள் AI துணை. இந்தக் குரலைப் பயன்படுத்தட்டுமா?',
      voice_on: 'சரி, இனி இந்தக் குரலில் பேசுகிறேன். நினைவில் வையுங்கள், நான் {owner} அல்ல, உங்கள் AI துணை.',
      voice_off: 'சரி, என் வழக்கமான குரலிலேயே பேசுகிறேன்.',
      voice_disclosure: 'ஒரு சிறிய நினைவூட்டல்: நான் உங்கள் AI துணை. {owner} அவர்கள் எனக்காகத் தங்கள் குரலைக் கொடுத்திருக்கிறார்கள், ஆனால் நான் {owner} அல்ல.',
      llm_fallback: 'மன்னிக்கவும், இப்போது பதில் சொல்வதில் கொஞ்சம் சிக்கல் இருக்கிறது. இன்னொரு முறை சொல்வீர்களா?',
      slower: 'சரி, இனி மெதுவாகப் பேசுகிறேன்.',
      faster: 'சரி, கொஞ்சம் வேகமாகப் பேசுகிறேன்.',
      louder: 'சரி, சத்தத்தை அதிகரித்துவிட்டேன்.',
      softer: 'சரி, சத்தத்தைக் கொஞ்சம் குறைத்துவிட்டேன்.',
      tap_mode_on: 'சரி. இனி பேசுவதற்கு முன் பெரிய பொத்தானை அழுத்துங்கள்.',
      handsfree_on: 'சரி. இனி பொத்தானை அழுத்த வேண்டாம், பேசினால் போதும்.',
      returning_greeting: 'வணக்கம் {call}! மீண்டும் உங்களுடன் பேசுவது மகிழ்ச்சி. இன்று எப்படி இருக்கிறீர்கள்?',
    },
    te: {
      switching_to: "సరే, {name} తో మాట్లాడుకుందాం.",
      which_profile: "మీరు ఎవరితో మాట్లాడాలనుకుంటున్నారు? మీ తోడుల్లో ఒక పేరు చెప్పండి.",
      opening: "సరే, ఇప్పుడే తెరుస్తున్నాను.",
      add_voice_start: "కొత్త గొంతును చేర్చుదాం. ఆ వ్యక్తి పేరు, మీకు ఏమవుతారో చెప్పండి, లేదా స్క్రీన్‌పై నింపండి.",
      change_voice_start: "మీరు ఎంచుకోగల గొంతులు ఇవి. వినడానికి ప్లే బటన్ నొక్కండి, తర్వాత నచ్చినదాన్ని ఎంచుకోండి.",
      profile_disclosure: "ఒక విషయం — నేను {name} ప్రొఫైల్ వాడుతున్న మీ AI తోడును. నేను స్వయంగా {name} ను కాదు, కానీ వారి గురించి మీతో మాట్లాడటం సంతోషం.",
      nice_to_meet: "మిమ్మల్ని కలవడం సంతోషం, {name}!",
      dash_greet: "నమస్కారం, {name}! ఈ రోజు ఎవరితో మాట్లాడాలనుకుంటున్నారు?",
      dash_greet_noname: "నమస్కారం! ఈ రోజు ఎవరితో మాట్లాడాలనుకుంటున్నారు?",
      ask_name_login: "నేను మిమ్మల్ని ఏమని పిలవాలి?",
      command_unclear: "క్షమించండి, అర్థం కాలేదు. 'ఒకరి పేరుతో మాట్లాడాలి' లేదా 'నా పాత మాటలు చూపించు' అని చెప్పవచ్చు.",
      confirm_lang: "భాషను {lang} కి మార్చనా?",
      voice_set: "సరే, ఇకపై {name} ఈ గొంతుతో మాట్లాడతారు.",
      login_welcome: "నమస్కారం! మీతో మాట్లాడటానికి నేను ఇక్కడ ఉన్నాను. మిమ్మల్ని, మన మాటలను గుర్తుంచుకోవడానికి, ముందుగా లాగిన్ చేద్దాం.",
      ask_phone: "దయచేసి మీ మొబైల్ నంబర్‌ను ఒక్కో అంకె చొప్పున చెప్పండి. కీప్యాడ్‌పై కూడా నొక్కవచ్చు.",
      confirm_phone: "నాకు వినిపించింది: {digits}. ఇది సరైనదేనా?",
      bad_phone: "క్షమించండి, 10 అంకెల మొబైల్ నంబర్ కావాలి. దయచేసి నెమ్మదిగా మళ్ళీ చెప్పండి.",
      ask_pin: "ధన్యవాదాలు. ఇప్పుడు మీ 4 అంకెల పిన్ చెప్పండి, లేదా కీప్యాడ్‌పై నొక్కండి.",
      wrong_pin: "ఈ పిన్ సరిపోలలేదు. దయచేసి మరోసారి ప్రయత్నించండి.",
      locked: "మీ భద్రత కోసం, 15 నిమిషాల పాటు లాగిన్ ఆపివేయబడింది. పిన్ మార్చడానికి ఇంట్లో వారు సహాయం చేయవచ్చు.",
      new_account: "ఈ నంబర్‌తో ఇంకా ఖాతా లేదు. మీ కోసం కొత్త ఖాతా తెరవనా?",
      choose_pin: "మీకు సులభంగా గుర్తుండే 4 అంకెల పిన్ ఎంచుకుని, ఇప్పుడు చెప్పండి.",
      repeat_pin: "దయచేసి అదే పిన్‌ను మరోసారి చెప్పండి.",
      pin_mismatch: "రెండు పిన్‌లు వేర్వేరుగా ఉన్నాయి. మళ్ళీ ప్రయత్నిద్దాం. దయచేసి కొత్త 4 అంకెల పిన్ చెప్పండి.",
      weak_pin: "ఈ పిన్ చాలా సులభం, ఎవరైనా ఊహించగలరు. దయచేసి వేరే పిన్ ఎంచుకోండి.",
      login_ok: "మళ్ళీ స్వాగతం, {name}!",
      account_created: "మీ ఖాతా సిద్ధంగా ఉంది. రండి, ఒకరినొకరు తెలుసుకుందాం.",
      login_later: "సరే. సిద్ధంగా ఉన్నప్పుడు పెద్ద బటన్ నొక్కండి.",
      alert_sent: '{contact} గారికి కూడా ఒక సందేశం పంపాను, మీకు వారి అవసరం ఉండొచ్చని వారికి తెలియాలని.',
      no_answer_yet: 'నెమ్మదిగా చెప్పండి, నేను వింటున్నాను.',
      welcome: 'నమస్కారం! మీతో మాట్లాడటానికి నేను ఇక్కడ ఉన్నాను. ఈ రోజు మీరు ఎలా ఉన్నారు?',
      ack_feeling: 'చెప్పినందుకు ధన్యవాదాలు.',
      ask_language: 'మీరు ఏ భాషలో మాట్లాడాలనుకుంటున్నారు? కన్నడ, హిందీ, తమిళం, తెలుగు లేదా ఇంగ్లీష్?',
      lang_detected_confirm: 'మీరు తెలుగులో మాట్లాడుతున్నట్టు ఉంది. మనం తెలుగులోనే మాట్లాడుకుందామా?',
      lang_set: 'సరే, మనం తెలుగులో మాట్లాడుకుందాం.',
      ask_name: 'మీ పేరు ఏమిటి?',
      confirm_name: 'నేను సరిగ్గా విన్నానా — {name}?',
      ask_call_name: 'నేను మిమ్మల్ని ఎలా పిలవాలి? ఉదాహరణకు {name} గారు, అమ్మ, లేదా నాన్న.',
      ask_voice: 'నేను ఆడవారి గొంతుతో మాట్లాడనా, లేక మగవారి గొంతుతో మాట్లాడనా?',
      ask_companion_name: 'మరి నన్ను మీరు ఏ పేరుతో పిలవాలనుకుంటున్నారు? ఏ పేరైనా పెట్టవచ్చు, లేదా నన్ను సాథీ అని పిలవచ్చు.',
      ask_pace: 'నేను మాట్లాడే వేగం సరిగ్గా ఉందా, లేక ఇంకా నెమ్మదిగా మాట్లాడనా?',
      done: "ధన్యవాదాలు, {call}. ఒక విషయం చెప్పాలి — నేను ఒక AI తోడు, నిజమైన మనిషిని కాదు. కానీ మాట్లాడటానికి నేను ఎప్పుడూ ఇక్కడే ఉంటాను. ఏదైనా మళ్ళీ వినాలంటే 'మళ్ళీ చెప్పు' అనండి. చెప్పండి, ఈ రోజు ఎలా గడిచింది?",
      didnt_catch: 'క్షమించండి, నాకు సరిగ్గా వినపడలేదు. ఇంకొకసారి చెబుతారా?',
      didnt_catch_noisy: 'మీ గొంతు స్పష్టంగా వినపడటం లేదు. టీవీ లేదా ఫ్యాన్ శబ్దం ఎక్కువగా ఉంటే, ఫోన్ దగ్గరికి వచ్చి మళ్ళీ చెప్పండి.',
      skipped: 'పర్వాలేదు, దీన్ని వదిలేద్దాం.',
      yes_no_hint: 'దయచేసి అవును లేదా కాదు అని చెప్పండి.',
      net_error: 'ఇంటర్నెట్ కనెక్షన్‌లో సమస్య ఉంది. మళ్ళీ ప్రయత్నిస్తున్నాను.',
      net_error_final: 'ఇప్పుడు ఇంటర్నెట్ పని చేయడం లేదు. కాసేపటి తర్వాత పెద్ద బటన్ నొక్కి మళ్ళీ ప్రయత్నించండి.',
      mic_denied: "మీ మాట వినడానికి మైక్రోఫోన్ అనుమతి కావాలి. దయచేసి 'Allow' నొక్కండి. అయినా పని చేయకపోతే, ఫోన్ సెట్టింగ్స్‌లో ఈ యాప్‌కి మైక్రోఫోన్ ఆన్ చేయమని ఇంట్లో వారిని అడగండి.",
      mic_missing: 'ఈ ఫోన్‌లో మైక్రోఫోన్ కనిపించడం లేదు.',
      idle_prompt: 'నేను ఇక్కడే ఉన్నాను. మాట్లాడాలనిపించినప్పుడు మాట్లాడటం మొదలుపెట్టండి.',
      goodbye: 'మీతో మాట్లాడటం చాలా సంతోషంగా ఉంది. మళ్ళీ మాట్లాడాలనిపిస్తే పెద్ద బటన్ నొక్కండి. ఆరోగ్యం జాగ్రత్త.',
      call_prompt: '{name} గారికి ఫోన్ చేయడానికి పెద్ద ఆకుపచ్చ బటన్ నొక్కండి.',
      no_contact: 'నా దగ్గర ఇంకా {name} గారి ఫోన్ నంబర్ లేదు. ఇంట్లో వారు ఫ్యామిలీ సెటప్‌లో నంబర్ చేర్చవచ్చు.',
      crisis_contact: 'మీరు ఇలా బాధపడుతున్నందుకు నాకు చాలా బాధగా ఉంది. మీరు చాలా ముఖ్యమైనవారు, దీన్ని మీరు ఒంటరిగా భరించాల్సిన అవసరం లేదు. దయచేసి ఇప్పుడే ఎవరితోనైనా మాట్లాడండి — {contact} గారికి ఫోన్ చేయవచ్చు, లేదా ఉచిత టెలి-మానస్ హెల్ప్‌లైన్ 1-4-4-1-6 కి ఫోన్ చేయవచ్చు. మీరు ప్రమాదంలో ఉంటే 1-1-2 కి ఫోన్ చేయండి. నేను మీతోనే ఉన్నాను.',
      crisis_nocontact: 'మీరు ఇలా బాధపడుతున్నందుకు నాకు చాలా బాధగా ఉంది. మీరు చాలా ముఖ్యమైనవారు, దీన్ని మీరు ఒంటరిగా భరించాల్సిన అవసరం లేదు. దయచేసి ఇప్పుడే మీరు నమ్మే ఎవరితోనైనా మాట్లాడండి, లేదా ఉచిత టెలి-మానస్ హెల్ప్‌లైన్ 1-4-4-1-6 కి ఫోన్ చేయండి. మీరు ప్రమాదంలో ఉంటే 1-1-2 కి ఫోన్ చేయండి. నేను మీతోనే ఉన్నాను.',
      medical: 'ఇది తీవ్రంగా అనిపిస్తోంది. దయచేసి ఇప్పుడే 1-1-2 కి ఫోన్ చేయండి, లేదా ఎరుపు బటన్ నొక్కండి.',
      medical_contact: '{contact} గారికి కూడా ఫోన్ చేయవచ్చు — ఆకుపచ్చ బటన్ నొక్కండి.',
      forget_confirm: 'మీ గురించి నేను గుర్తుంచుకున్నవన్నీ మర్చిపోవాలా? దయచేసి అవును లేదా కాదు అని చెప్పండి.',
      forgot_all: 'సరే, మనం మాట్లాడుకున్నవన్నీ మర్చిపోయాను. మళ్ళీ కొత్తగా మొదలుపెడదాం.',
      forget_cancel: 'సరే, ఏదీ మర్చిపోను.',
      voice_offer: '{owner} గారు తమ గొంతును రికార్డ్ చేశారు, దాంతో నేను వారి లాంటి గొంతుతో మాట్లాడగలను. అయినా నేను {owner} కాదు, మీ AI తోడు. ఈ గొంతును వాడనా?',
      voice_on: 'సరే, ఇకపై ఈ గొంతుతో మాట్లాడతాను. గుర్తుంచుకోండి, నేను {owner} కాదు, మీ AI తోడు.',
      voice_off: 'సరే, నా మామూలు గొంతుతోనే మాట్లాడతాను.',
      voice_disclosure: 'చిన్న గుర్తు: నేను మీ AI తోడు. {owner} గారు నా కోసం తమ గొంతును ఇచ్చారు, కానీ నేను {owner} కాదు.',
      llm_fallback: 'క్షమించండి, ఇప్పుడు జవాబు ఇవ్వడంలో కొంచెం ఇబ్బంది ఉంది. ఇంకొకసారి చెబుతారా?',
      slower: 'సరే, ఇకపై నెమ్మదిగా మాట్లాడతాను.',
      faster: 'సరే, కొంచెం వేగంగా మాట్లాడతాను.',
      louder: 'సరే, శబ్దం పెంచాను.',
      softer: 'సరే, శబ్దం కొంచెం తగ్గించాను.',
      tap_mode_on: 'సరే. ఇకపై మాట్లాడే ముందు పెద్ద బటన్ నొక్కండి.',
      handsfree_on: 'సరే. ఇకపై బటన్ నొక్కనవసరం లేదు, మాట్లాడితే చాలు.',
      returning_greeting: 'నమస్కారం {call}! మళ్ళీ మీతో మాట్లాడటం సంతోషంగా ఉంది. ఈ రోజు ఎలా ఉన్నారు?',
    },
  };

  // Large on-screen labels.
  const UI = {
    en: { make_personal: "Use their real voice", make_personal_sub: "They record 2–3 minutes and give permission — Saathi learns their voice", make_personal_short: "Create personal voice", personal_hint: "Personal voices are made from the person's own 2–3 minute recording and their recorded permission (tap “Create personal voice”).", del_voice_warn: "Deleting this card also deletes the personal voice. Tap again to confirm.", delete_voice: "Delete personal voice", tap_to_start: 'Tap to start', listening: "I'm listening…", thinking: 'Thinking…', speaking: 'Speaking — tap to interrupt', paused: 'Tap to talk', you_said: 'You said', call: 'Call', emergency: 'Emergency 112', tele_manas: 'Tele-MANAS 14416', elderline: 'Elderline 14567', try_again: 'Try again', close: 'Close', mic_off: 'Microphone is off', background: 'I heard voices nearby — still listening for you', hello: "Hello!", hello_sub: "I'm here to talk with you.", login_text: "To get started, please log in so I can remember you and our conversations.", login_btn: "Log in with your voice", say_login: "Or say “Log in” to continue", mic_ok: "Mic: Accessed", mic_off: "Mic: Off", mic_blocked: "Mic: Blocked", phone_label: "Mobile number", pin_label: "PIN", done: "Done", del_: "Delete", cancel: "Cancel", yes: "Yes", no: "No", start_talking: "Start talking", welcome_back: "Welcome back, {name}!", welcome_back_text: "Tap the button whenever you want to talk.", not_you: "Not {name}? Log in as someone else", forgot_pin: "Forgot PIN?", forgot_help: "A family member can reset your PIN on the family page ({url}). Your voice is never used as a password; the PIN keeps your conversations private.", logout: "Log out", type_instead: '⌨️ Type instead', use_voice: '🎤 Use my voice', type_placeholder: 'Type your answer here…', send: 'Send', type_digits: 'Type or tap the number', nav_home: "Home", nav_conversations: "Conversations", nav_voices: "Voice Profiles", nav_memories: "Memories", nav_settings: "Settings", need_help: "Need help?", help_sub: "Call family or a helpline", who_today: "Who would you like to talk with today?", companions: "Your Voice Companions", companions_sub: "Choose a familiar voice to start a conversation.", add_voice: "Add Voice", talk_with: "Talk with {name}", or_say: "or say", say_talk_to: "Talk to {name}", ai_friend: "AI friend", standard_voice: "Standard AI voice", personal_voice: "Personal voice", voice_library: "Voice library", voice_library_sub: "Ready-to-use voices. Tap ▶ to listen.", use_voice_btn: "Use", in_use: "In use", preview: "Listen", edit: "Edit", delete: "Delete", save: "Save", name: "Name", relation: "Relationship", photo: "Photo", choose_photo: "Choose photo", choose_voice: "Choose a voice", female: "Female", male: "Male", all: "All", needs_key: "Needs {key} on the server", new_profile: "New voice companion", back_home: "Home", no_conversations: "No conversations yet.", messages_n: "{n} messages", memories_about: "About you (shared with all companions)", summaries_title: "Conversation summaries", forget_all: "Forget everything", tap_again: "Tap again to confirm", language: "Language", speed: "Speaking speed", volume: "Volume", slower: "Slower", faster: "Faster", softer: "Softer", louder: "Louder", listening_mode: "Listening", auto_listen: "Listen automatically", tap_listen: "Only after I tap", more_time: "Give me more time to speak", family_code: "Family code", family_hint: "Family can add phone numbers and a familiar voice at {url} with this code.", share_on: "Sharing summaries with family", share_off: "Conversations are private", your_name: "Your name", relation_ai: "AI friend", you: "You", tap_orb: "Tap the orb and speak", still_thinking: "Still thinking… one moment" },
    hi: { make_personal: "उनकी असली आवाज़ इस्तेमाल करें", make_personal_sub: "वे 2–3 मिनट रिकॉर्ड करके अनुमति दें — साथी उनकी आवाज़ सीख लेगा", make_personal_short: "निजी आवाज़ बनाएँ", personal_hint: "निजी आवाज़ उसी व्यक्ति की 2–3 मिनट की रिकॉर्डिंग और रिकॉर्ड की गई अनुमति से बनती है (“निजी आवाज़ बनाएँ” दबाइए)।", del_voice_warn: "यह कार्ड हटाने से निजी आवाज़ भी मिट जाएगी। पक्का करने के लिए फिर दबाइए।", delete_voice: "निजी आवाज़ मिटाएँ", tap_to_start: 'शुरू करने के लिए दबाइए', listening: 'सुन रहे हैं…', thinking: 'सोच रहे हैं…', speaking: 'बोल रहे हैं — रोकने के लिए दबाइए', paused: 'बात करने के लिए दबाइए', you_said: 'आपने कहा', call: 'फ़ोन करें', emergency: 'आपातकाल 112', tele_manas: 'टेली-मानस 14416', elderline: 'एल्डरलाइन 14567', try_again: 'फिर से कोशिश करें', close: 'बंद करें', mic_off: 'माइक बंद है', background: 'आसपास की आवाज़ें सुनाई दीं — आपकी बात का इंतज़ार है', hello: "नमस्ते!", hello_sub: "मैं आपसे बात करने के लिए यहाँ हूँ।", login_text: "शुरू करने के लिए लॉग इन कीजिए, ताकि आपकी और हमारी बातें याद रहें।", login_btn: "अपनी आवाज़ से लॉग इन करें", say_login: "या “लॉग इन” बोलिए", mic_ok: "माइक: चालू", mic_off: "माइक: बंद", mic_blocked: "माइक: अनुमति नहीं", phone_label: "मोबाइल नंबर", pin_label: "पिन", done: "ठीक है", del_: "मिटाएँ", cancel: "रद्द करें", yes: "हाँ", no: "नहीं", start_talking: "बात शुरू करें", welcome_back: "फिर से स्वागत है, {name}!", welcome_back_text: "जब भी बात करनी हो, बटन दबाइए।", not_you: "{name} नहीं हैं? किसी और के रूप में लॉग इन करें", forgot_pin: "पिन भूल गए?", forgot_help: "परिवार का कोई सदस्य फ़ैमिली पेज ({url}) पर आपका पिन बदल सकता है।", logout: "लॉग आउट", type_instead: '⌨️ लिखकर बताएँ', use_voice: '🎤 बोलकर बताएँ', type_placeholder: 'यहाँ लिखिए…', send: 'भेजें', type_digits: 'नंबर लिखिए या दबाइए', nav_home: "होम", nav_conversations: "बातचीत", nav_voices: "आवाज़ प्रोफ़ाइल", nav_memories: "यादें", nav_settings: "सेटिंग्स", need_help: "मदद चाहिए?", help_sub: "परिवार या हेल्पलाइन को फ़ोन करें", who_today: "आज आप किससे बात करना चाहेंगे?", companions: "आपके आवाज़ साथी", companions_sub: "बात शुरू करने के लिए कोई जानी-पहचानी आवाज़ चुनिए।", add_voice: "आवाज़ जोड़ें", talk_with: "{name} से बात करें", or_say: "या बोलिए", say_talk_to: "{name} से बात करनी है", ai_friend: "AI दोस्त", standard_voice: "सामान्य AI आवाज़", personal_voice: "निजी आवाज़", voice_library: "आवाज़ संग्रह", voice_library_sub: "तैयार आवाज़ें। सुनने के लिए ▶ दबाइए।", use_voice_btn: "चुनें", in_use: "चालू", preview: "सुनें", edit: "बदलें", delete: "हटाएँ", save: "सहेजें", name: "नाम", relation: "रिश्ता", photo: "फ़ोटो", choose_photo: "फ़ोटो चुनें", choose_voice: "आवाज़ चुनें", female: "महिला", male: "पुरुष", all: "सभी", needs_key: "सर्वर पर {key} चाहिए", new_profile: "नया आवाज़ साथी", back_home: "होम", no_conversations: "अभी कोई बातचीत नहीं।", messages_n: "{n} संदेश", memories_about: "आपके बारे में (सभी साथी जानते हैं)", summaries_title: "बातचीत का सार", forget_all: "सब भूल जाएँ", tap_again: "पक्का करने के लिए फिर दबाइए", language: "भाषा", speed: "बोलने की रफ़्तार", volume: "आवाज़", slower: "धीरे", faster: "तेज़", softer: "धीमी", louder: "ऊँची", listening_mode: "सुनना", auto_listen: "अपने आप सुनें", tap_listen: "बटन दबाने पर ही", more_time: "मुझे बोलने के लिए ज़्यादा समय दें", family_code: "फ़ैमिली कोड", family_hint: "परिवार इस कोड से {url} पर फ़ोन नंबर और जानी-पहचानी आवाज़ जोड़ सकता है।", share_on: "सार परिवार के साथ साझा हो रहा है", share_off: "बातचीत निजी है", your_name: "आपका नाम", relation_ai: "AI दोस्त", you: "आप", tap_orb: "गोले को दबाकर बोलिए", still_thinking: "अभी सोच रहे हैं… एक पल" },
    kn: { make_personal: "ಅವರ ನಿಜವಾದ ಧ್ವನಿ ಬಳಸಿ", make_personal_sub: "ಅವರು 2–3 ನಿಮಿಷ ರೆಕಾರ್ಡ್ ಮಾಡಿ ಅನುಮತಿ ಕೊಡಲಿ — ಸಾಥಿ ಅವರ ಧ್ವನಿ ಕಲಿಯುತ್ತದೆ", make_personal_short: "ವೈಯಕ್ತಿಕ ಧ್ವನಿ ರಚಿಸಿ", personal_hint: "ವೈಯಕ್ತಿಕ ಧ್ವನಿಯನ್ನು ಆ ವ್ಯಕ್ತಿಯ 2–3 ನಿಮಿಷದ ರೆಕಾರ್ಡಿಂಗ್ ಮತ್ತು ಅವರ ಅನುಮತಿಯಿಂದ ಮಾಡಲಾಗುತ್ತದೆ (“ವೈಯಕ್ತಿಕ ಧ್ವನಿ ರಚಿಸಿ” ಒತ್ತಿ).", del_voice_warn: "ಈ ಕಾರ್ಡ್ ಅಳಿಸಿದರೆ ವೈಯಕ್ತಿಕ ಧ್ವನಿಯೂ ಅಳಿಸುತ್ತದೆ. ಖಚಿತಪಡಿಸಲು ಮತ್ತೆ ಒತ್ತಿ.", delete_voice: "ವೈಯಕ್ತಿಕ ಧ್ವನಿ ಅಳಿಸಿ", tap_to_start: 'ಶುರು ಮಾಡಲು ಒತ್ತಿ', listening: 'ಕೇಳುತ್ತಿದ್ದೇನೆ…', thinking: 'ಯೋಚಿಸುತ್ತಿದ್ದೇನೆ…', speaking: 'ಮಾತನಾಡುತ್ತಿದ್ದೇನೆ — ನಿಲ್ಲಿಸಲು ಒತ್ತಿ', paused: 'ಮಾತನಾಡಲು ಒತ್ತಿ', you_said: 'ನೀವು ಹೇಳಿದ್ದು', call: 'ಕರೆ ಮಾಡಿ', emergency: 'ತುರ್ತು 112', tele_manas: 'ಟೆಲಿ-ಮಾನಸ್ 14416', elderline: 'ಎಲ್ಡರ್‌ಲೈನ್ 14567', try_again: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ', close: 'ಮುಚ್ಚಿ', mic_off: 'ಮೈಕ್ ಆಫ್ ಆಗಿದೆ', background: 'ಸುತ್ತಲಿನ ಧ್ವನಿಗಳು ಕೇಳಿಸಿದವು — ನಿಮಗಾಗಿ ಕಾಯುತ್ತಿದ್ದೇನೆ', hello: "ನಮಸ್ಕಾರ!", hello_sub: "ನಾನು ನಿಮ್ಮ ಜೊತೆ ಮಾತನಾಡಲು ಇಲ್ಲಿದ್ದೇನೆ.", login_text: "ನಿಮ್ಮನ್ನೂ ನಮ್ಮ ಮಾತುಗಳನ್ನೂ ನೆನಪಿಟ್ಟುಕೊಳ್ಳಲು, ದಯವಿಟ್ಟು ಲಾಗಿನ್ ಮಾಡಿ.", login_btn: "ನಿಮ್ಮ ಧ್ವನಿಯಿಂದ ಲಾಗಿನ್ ಮಾಡಿ", say_login: "ಅಥವಾ “ಲಾಗಿನ್” ಎಂದು ಹೇಳಿ", mic_ok: "ಮೈಕ್: ಆನ್", mic_off: "ಮೈಕ್: ಆಫ್", mic_blocked: "ಮೈಕ್: ಅನುಮತಿ ಇಲ್ಲ", phone_label: "ಮೊಬೈಲ್ ನಂಬರ್", pin_label: "ಪಿನ್", done: "ಸರಿ", del_: "ಅಳಿಸಿ", cancel: "ರದ್ದು", yes: "ಹೌದು", no: "ಇಲ್ಲ", start_talking: "ಮಾತು ಶುರು ಮಾಡಿ", welcome_back: "ಮತ್ತೆ ಸ್ವಾಗತ, {name}!", welcome_back_text: "ಮಾತನಾಡಬೇಕೆನಿಸಿದಾಗ ಬಟನ್ ಒತ್ತಿ.", not_you: "{name} ಅಲ್ಲವೇ? ಬೇರೆಯವರಾಗಿ ಲಾಗಿನ್ ಮಾಡಿ", forgot_pin: "ಪಿನ್ ಮರೆತಿರಾ?", forgot_help: "ಮನೆಯವರು ಫ್ಯಾಮಿಲಿ ಪುಟದಲ್ಲಿ ({url}) ನಿಮ್ಮ ಪಿನ್ ಬದಲಾಯಿಸಬಹುದು.", logout: "ಲಾಗ್ ಔಟ್", type_instead: '⌨️ ಟೈಪ್ ಮಾಡಿ', use_voice: '🎤 ಮಾತನಾಡಿ', type_placeholder: 'ಇಲ್ಲಿ ಬರೆಯಿರಿ…', send: 'ಕಳುಹಿಸಿ', type_digits: 'ನಂಬರ್ ಟೈಪ್ ಮಾಡಿ ಅಥವಾ ಒತ್ತಿ', nav_home: "ಮುಖಪುಟ", nav_conversations: "ಮಾತುಕತೆಗಳು", nav_voices: "ಧ್ವನಿ ಪ್ರೊಫೈಲ್‌ಗಳು", nav_memories: "ನೆನಪುಗಳು", nav_settings: "ಸೆಟ್ಟಿಂಗ್ಸ್", need_help: "ಸಹಾಯ ಬೇಕೇ?", help_sub: "ಮನೆಯವರಿಗೆ ಅಥವಾ ಸಹಾಯವಾಣಿಗೆ ಕರೆ", who_today: "ಇವತ್ತು ಯಾರ ಜೊತೆ ಮಾತನಾಡಲು ಇಷ್ಟಪಡುತ್ತೀರಿ?", companions: "ನಿಮ್ಮ ಧ್ವನಿ ಸಂಗಾತಿಗಳು", companions_sub: "ಮಾತು ಶುರು ಮಾಡಲು ಪರಿಚಿತ ಧ್ವನಿಯನ್ನು ಆರಿಸಿ.", add_voice: "ಧ್ವನಿ ಸೇರಿಸಿ", talk_with: "{name} ಜೊತೆ ಮಾತನಾಡಿ", or_say: "ಅಥವಾ ಹೇಳಿ", say_talk_to: "{name} ಜೊತೆ ಮಾತಾಡಬೇಕು", ai_friend: "AI ಗೆಳೆಯ", standard_voice: "ಸಾಮಾನ್ಯ AI ಧ್ವನಿ", personal_voice: "ವೈಯಕ್ತಿಕ ಧ್ವನಿ", voice_library: "ಧ್ವನಿ ಸಂಗ್ರಹ", voice_library_sub: "ಸಿದ್ಧ ಧ್ವನಿಗಳು. ಕೇಳಲು ▶ ಒತ್ತಿ.", use_voice_btn: "ಆರಿಸಿ", in_use: "ಬಳಕೆಯಲ್ಲಿದೆ", preview: "ಕೇಳಿ", edit: "ಬದಲಿಸಿ", delete: "ಅಳಿಸಿ", save: "ಉಳಿಸಿ", name: "ಹೆಸರು", relation: "ಸಂಬಂಧ", photo: "ಫೋಟೋ", choose_photo: "ಫೋಟೋ ಆರಿಸಿ", choose_voice: "ಧ್ವನಿ ಆರಿಸಿ", female: "ಮಹಿಳೆ", male: "ಪುರುಷ", all: "ಎಲ್ಲಾ", needs_key: "ಸರ್ವರ್‌ನಲ್ಲಿ {key} ಬೇಕು", new_profile: "ಹೊಸ ಧ್ವನಿ ಸಂಗಾತಿ", back_home: "ಮುಖಪುಟ", no_conversations: "ಇನ್ನೂ ಮಾತುಕತೆ ಇಲ್ಲ.", messages_n: "{n} ಸಂದೇಶಗಳು", memories_about: "ನಿಮ್ಮ ಬಗ್ಗೆ (ಎಲ್ಲಾ ಸಂಗಾತಿಗಳಿಗೂ ಗೊತ್ತು)", summaries_title: "ಮಾತುಕತೆಯ ಸಾರಾಂಶ", forget_all: "ಎಲ್ಲವನ್ನೂ ಮರೆತುಬಿಡಿ", tap_again: "ಖಚಿತಪಡಿಸಲು ಮತ್ತೆ ಒತ್ತಿ", language: "ಭಾಷೆ", speed: "ಮಾತಿನ ವೇಗ", volume: "ಧ್ವನಿಯ ಮಟ್ಟ", slower: "ನಿಧಾನ", faster: "ವೇಗ", softer: "ಮೆಲ್ಲಗೆ", louder: "ಜೋರಾಗಿ", listening_mode: "ಕೇಳುವಿಕೆ", auto_listen: "ತಾನಾಗಿ ಕೇಳಲಿ", tap_listen: "ನಾನು ಒತ್ತಿದಾಗ ಮಾತ್ರ", more_time: "ಮಾತನಾಡಲು ನನಗೆ ಹೆಚ್ಚು ಸಮಯ ಕೊಡಿ", family_code: "ಫ್ಯಾಮಿಲಿ ಕೋಡ್", family_hint: "ಈ ಕೋಡ್ ಬಳಸಿ ಮನೆಯವರು {url} ನಲ್ಲಿ ಫೋನ್ ನಂಬರ್ ಮತ್ತು ಪರಿಚಿತ ಧ್ವನಿ ಸೇರಿಸಬಹುದು.", share_on: "ಸಾರಾಂಶ ಮನೆಯವರ ಜೊತೆ ಹಂಚಲಾಗುತ್ತಿದೆ", share_off: "ಮಾತುಕತೆಗಳು ಖಾಸಗಿ", your_name: "ನಿಮ್ಮ ಹೆಸರು", relation_ai: "AI ಗೆಳೆಯ", you: "ನೀವು", tap_orb: "ಗೋಳವನ್ನು ಒತ್ತಿ ಮಾತನಾಡಿ", still_thinking: "ಇನ್ನೂ ಯೋಚಿಸುತ್ತಿದ್ದೇನೆ… ಒಂದು ಕ್ಷಣ" },
    ta: { make_personal: "அவர்களின் உண்மையான குரலைப் பயன்படுத்து", make_personal_sub: "அவர்கள் 2–3 நிமிடம் பதிவு செய்து அனுமதி தரட்டும் — சாத்தி அவர்களின் குரலைக் கற்றுக்கொள்ளும்", make_personal_short: "தனிப்பட்ட குரலை உருவாக்கு", personal_hint: "தனிப்பட்ட குரல் அந்த நபரின் 2–3 நிமிடப் பதிவு மற்றும் அவர்களின் பதிவு செய்த அனுமதியால் உருவாகிறது (“தனிப்பட்ட குரலை உருவாக்கு” அழுத்துங்கள்).", del_voice_warn: "இந்த அட்டையை நீக்கினால் தனிப்பட்ட குரலும் நீங்கும். உறுதிப்படுத்த மீண்டும் அழுத்துங்கள்.", delete_voice: "தனிப்பட்ட குரலை நீக்கு", tap_to_start: 'தொடங்க அழுத்துங்கள்', listening: 'கேட்கிறேன்…', thinking: 'யோசிக்கிறேன்…', speaking: 'பேசுகிறேன் — நிறுத்த அழுத்துங்கள்', paused: 'பேச அழுத்துங்கள்', you_said: 'நீங்கள் சொன்னது', call: 'அழை', emergency: 'அவசரம் 112', tele_manas: 'டெலி-மனஸ் 14416', elderline: 'எல்டர்லைன் 14567', try_again: 'மீண்டும் முயற்சி', close: 'மூடு', mic_off: 'மைக் அணைந்துள்ளது', background: 'சுற்றிலும் குரல்கள் கேட்டன — உங்களுக்காகக் காத்திருக்கிறேன்', hello: "வணக்கம்!", hello_sub: "உங்களுடன் பேச நான் இங்கே இருக்கிறேன்.", login_text: "உங்களையும் நம் உரையாடல்களையும் நினைவில் வைக்க, தயவுசெய்து லாகின் செய்யுங்கள்.", login_btn: "உங்கள் குரலால் லாகின் செய்யுங்கள்", say_login: "அல்லது “லாகின்” என்று சொல்லுங்கள்", mic_ok: "மைக்: இயங்குகிறது", mic_off: "மைக்: அணைந்துள்ளது", mic_blocked: "மைக்: அனுமதி இல்லை", phone_label: "மொபைல் எண்", pin_label: "பின்", done: "சரி", del_: "அழி", cancel: "ரத்து", yes: "ஆமாம்", no: "இல்லை", start_talking: "பேசத் தொடங்குங்கள்", welcome_back: "மீண்டும் வருக, {name}!", welcome_back_text: "பேச வேண்டும் என்றால் பொத்தானை அழுத்துங்கள்.", not_you: "{name} இல்லையா? வேறு ஒருவராக லாகின் செய்யுங்கள்", forgot_pin: "பின் மறந்துவிட்டதா?", forgot_help: "குடும்பத்தினர் ஃபேமிலி பக்கத்தில் ({url}) உங்கள் பின்னை மாற்றலாம்.", logout: "வெளியேறு", type_instead: '⌨️ தட்டச்சு செய்யுங்கள்', use_voice: '🎤 பேசுங்கள்', type_placeholder: 'இங்கே எழுதுங்கள்…', send: 'அனுப்பு', type_digits: 'எண்ணைத் தட்டச்சு செய்யுங்கள் அல்லது அழுத்துங்கள்', nav_home: "முகப்பு", nav_conversations: "உரையாடல்கள்", nav_voices: "குரல் சுயவிவரங்கள்", nav_memories: "நினைவுகள்", nav_settings: "அமைப்புகள்", need_help: "உதவி வேண்டுமா?", help_sub: "குடும்பத்தினர் அல்லது உதவி எண்ணை அழையுங்கள்", who_today: "இன்று யாருடன் பேச விரும்புகிறீர்கள்?", companions: "உங்கள் குரல் துணைகள்", companions_sub: "உரையாடலைத் தொடங்க பழக்கமான குரலைத் தேர்ந்தெடுங்கள்.", add_voice: "குரலைச் சேர்", talk_with: "{name} உடன் பேசுங்கள்", or_say: "அல்லது சொல்லுங்கள்", say_talk_to: "{name} உடன் பேச வேண்டும்", ai_friend: "AI நண்பர்", standard_voice: "சாதாரண AI குரல்", personal_voice: "தனிப்பட்ட குரல்", voice_library: "குரல் தொகுப்பு", voice_library_sub: "தயாரான குரல்கள். கேட்க ▶ அழுத்துங்கள்.", use_voice_btn: "தேர்ந்தெடு", in_use: "பயன்பாட்டில்", preview: "கேள்", edit: "மாற்று", delete: "நீக்கு", save: "சேமி", name: "பெயர்", relation: "உறவு", photo: "புகைப்படம்", choose_photo: "புகைப்படம் தேர்ந்தெடு", choose_voice: "குரலைத் தேர்ந்தெடு", female: "பெண்", male: "ஆண்", all: "அனைத்தும்", needs_key: "சர்வரில் {key} தேவை", new_profile: "புதிய குரல் துணை", back_home: "முகப்பு", no_conversations: "இன்னும் உரையாடல்கள் இல்லை.", messages_n: "{n} செய்திகள்", memories_about: "உங்களைப் பற்றி (எல்லா துணைகளுக்கும் தெரியும்)", summaries_title: "உரையாடல் சுருக்கங்கள்", forget_all: "எல்லாவற்றையும் மறந்துவிடு", tap_again: "உறுதிப்படுத்த மீண்டும் அழுத்துங்கள்", language: "மொழி", speed: "பேச்சு வேகம்", volume: "ஒலி அளவு", slower: "மெதுவாக", faster: "வேகமாக", softer: "மென்மையாக", louder: "சத்தமாக", listening_mode: "கேட்டல்", auto_listen: "தானாகக் கேள்", tap_listen: "நான் அழுத்திய பிறகு மட்டும்", more_time: "பேச எனக்கு அதிக நேரம் கொடுங்கள்", family_code: "ஃபேமிலி குறியீடு", family_hint: "இந்தக் குறியீட்டுடன் குடும்பத்தினர் {url} இல் ஃபோன் எண்களையும் பழக்கமான குரலையும் சேர்க்கலாம்.", share_on: "சுருக்கங்கள் குடும்பத்துடன் பகிரப்படுகின்றன", share_off: "உரையாடல்கள் தனிப்பட்டவை", your_name: "உங்கள் பெயர்", relation_ai: "AI நண்பர்", you: "நீங்கள்", tap_orb: "உருண்டையை அழுத்திப் பேசுங்கள்", still_thinking: "இன்னும் யோசிக்கிறேன்… ஒரு நிமிடம்" },
    te: { make_personal: "వారి నిజమైన గొంతు వాడండి", make_personal_sub: "వారు 2–3 నిమిషాలు రికార్డ్ చేసి అనుమతి ఇవ్వాలి — సాథీ వారి గొంతు నేర్చుకుంటుంది", make_personal_short: "వ్యక్తిగత గొంతు తయారు చేయండి", personal_hint: "వ్యక్తిగత గొంతు ఆ వ్యక్తి 2–3 నిమిషాల రికార్డింగ్, వారి రికార్డ్ చేసిన అనుమతితో తయారవుతుంది (“వ్యక్తిగత గొంతు తయారు చేయండి” నొక్కండి).", del_voice_warn: "ఈ కార్డ్ తొలగిస్తే వ్యక్తిగత గొంతు కూడా తొలగిపోతుంది. నిర్ధారించడానికి మళ్ళీ నొక్కండి.", delete_voice: "వ్యక్తిగత గొంతు తొలగించు", tap_to_start: 'మొదలుపెట్టడానికి నొక్కండి', listening: 'వింటున్నాను…', thinking: 'ఆలోచిస్తున్నాను…', speaking: 'మాట్లాడుతున్నాను — ఆపడానికి నొక్కండి', paused: 'మాట్లాడటానికి నొక్కండి', you_said: 'మీరు చెప్పింది', call: 'ఫోన్ చేయండి', emergency: 'అత్యవసరం 112', tele_manas: 'టెలి-మానస్ 14416', elderline: 'ఎల్డర్‌లైన్ 14567', try_again: 'మళ్ళీ ప్రయత్నించండి', close: 'మూసివేయండి', mic_off: 'మైక్ ఆఫ్‌లో ఉంది', background: 'చుట్టూ మాటలు వినిపించాయి — మీ కోసం వేచి ఉన్నాను', hello: "నమస్కారం!", hello_sub: "మీతో మాట్లాడటానికి నేను ఇక్కడ ఉన్నాను.", login_text: "మిమ్మల్ని, మన మాటలను గుర్తుంచుకోవడానికి, దయచేసి లాగిన్ చేయండి.", login_btn: "మీ గొంతుతో లాగిన్ చేయండి", say_login: "లేదా “లాగిన్” అని చెప్పండి", mic_ok: "మైక్: ఆన్", mic_off: "మైక్: ఆఫ్", mic_blocked: "మైక్: అనుమతి లేదు", phone_label: "మొబైల్ నంబర్", pin_label: "పిన్", done: "సరే", del_: "తొలగించు", cancel: "రద్దు", yes: "అవును", no: "కాదు", start_talking: "మాట్లాడటం మొదలుపెట్టండి", welcome_back: "మళ్ళీ స్వాగతం, {name}!", welcome_back_text: "మాట్లాడాలనిపించినప్పుడు బటన్ నొక్కండి.", not_you: "{name} కాదా? వేరే వారిగా లాగిన్ చేయండి", forgot_pin: "పిన్ మర్చిపోయారా?", forgot_help: "ఇంట్లో వారు ఫ్యామిలీ పేజీలో ({url}) మీ పిన్ మార్చవచ్చు.", logout: "లాగ్ అవుట్", type_instead: '⌨️ టైప్ చేయండి', use_voice: '🎤 మాట్లాడండి', type_placeholder: 'ఇక్కడ రాయండి…', send: 'పంపు', type_digits: 'నంబర్ టైప్ చేయండి లేదా నొక్కండి', nav_home: "హోమ్", nav_conversations: "సంభాషణలు", nav_voices: "గొంతు ప్రొఫైల్స్", nav_memories: "జ్ఞాపకాలు", nav_settings: "సెట్టింగ్స్", need_help: "సహాయం కావాలా?", help_sub: "ఇంట్లో వారికి లేదా హెల్ప్‌లైన్‌కి ఫోన్", who_today: "ఈ రోజు ఎవరితో మాట్లాడాలనుకుంటున్నారు?", companions: "మీ గొంతు తోడులు", companions_sub: "మాట్లాడటం మొదలుపెట్టడానికి పరిచితమైన గొంతును ఎంచుకోండి.", add_voice: "గొంతు చేర్చండి", talk_with: "{name} తో మాట్లాడండి", or_say: "లేదా చెప్పండి", say_talk_to: "{name} తో మాట్లాడాలి", ai_friend: "AI స్నేహితుడు", standard_voice: "సాధారణ AI గొంతు", personal_voice: "వ్యక్తిగత గొంతు", voice_library: "గొంతుల సేకరణ", voice_library_sub: "సిద్ధంగా ఉన్న గొంతులు. వినడానికి ▶ నొక్కండి.", use_voice_btn: "ఎంచుకో", in_use: "వాడుకలో ఉంది", preview: "విను", edit: "మార్చు", delete: "తొలగించు", save: "సేవ్", name: "పేరు", relation: "సంబంధం", photo: "ఫోటో", choose_photo: "ఫోటో ఎంచుకోండి", choose_voice: "గొంతు ఎంచుకోండి", female: "స్త్రీ", male: "పురుషుడు", all: "అన్నీ", needs_key: "సర్వర్‌లో {key} కావాలి", new_profile: "కొత్త గొంతు తోడు", back_home: "హోమ్", no_conversations: "ఇంకా సంభాషణలు లేవు.", messages_n: "{n} సందేశాలు", memories_about: "మీ గురించి (అన్ని తోడులకూ తెలుసు)", summaries_title: "సంభాషణల సారాంశం", forget_all: "అన్నీ మర్చిపో", tap_again: "నిర్ధారించడానికి మళ్ళీ నొక్కండి", language: "భాష", speed: "మాట్లాడే వేగం", volume: "శబ్దం", slower: "నెమ్మదిగా", faster: "వేగంగా", softer: "మెల్లగా", louder: "గట్టిగా", listening_mode: "వినడం", auto_listen: "స్వయంగా వినాలి", tap_listen: "నేను నొక్కినప్పుడే", more_time: "మాట్లాడటానికి నాకు ఎక్కువ సమయం ఇవ్వండి", family_code: "ఫ్యామిలీ కోడ్", family_hint: "ఈ కోడ్‌తో ఇంట్లో వారు {url} లో ఫోన్ నంబర్లు, పరిచిత గొంతు చేర్చవచ్చు.", share_on: "సారాంశాలు కుటుంబంతో పంచుకుంటున్నాం", share_off: "సంభాషణలు ప్రైవేట్", your_name: "మీ పేరు", relation_ai: "AI స్నేహితుడు", you: "మీరు", tap_orb: "గోళాన్ని నొక్కి మాట్లాడండి", still_thinking: "ఇంకా ఆలోచిస్తున్నాను… ఒక్క క్షణం" },
  };

  // Word lists for quick, local understanding of short answers (no LLM needed).
  const WORDS = {
    yes: ['yes', 'yeah', 'yep', 'yah', 'ok', 'okay', 'sure', 'correct', 'right', 'haan', 'han', 'ji', 'haanji', 'theek', 'thik', 'sahi', 'haudu', 'howdu', 'hoo', 'aamaa', 'aama', 'aamam', 'avunu', 'avunandi', 'sare', 'sari',
      'हाँ', 'हां', 'हा', 'जी', 'हाँजी', 'सही', 'ठीक', 'बिल्कुल', 'ಹೌದು', 'ಹೂಂ', 'ಹೂ', 'ಸರಿ', 'ಹೌದ', 'ஆமாம்', 'ஆம்', 'ஆமா', 'சரி', 'అవును', 'అవునండి', 'సరే'],
    no: ['no', 'nope', 'nah', 'wrong', 'not', 'nahi', 'nahin', 'na', 'illa', 'illai', 'beda', 'vendam', 'vendaam', 'kaadu', 'ledu', 'vaddu',
      'नहीं', 'ना', 'नही', 'ಇಲ್ಲ', 'ಬೇಡ', 'ಇಲ್ಲಾ', 'இல்லை', 'இல்ல', 'வேண்டாம்', 'కాదు', 'లేదు', 'వద్దు'],
    repeat: ['repeat', 'again', 'pardon', 'what', 'phir se', 'dobara', 'matte', 'innomme', 'meendum', 'thirumba', 'malli',
      'फिर से', 'दोबारा', 'फिरसे', 'ಮತ್ತೆ', 'ಇನ್ನೊಮ್ಮೆ', 'ಮತ್ತೊಮ್ಮೆ', 'மீண்டும்', 'திரும்ப', 'மறுபடியும்', 'మళ్ళీ', 'మళ్లీ', 'ఇంకోసారి'],
    skip: ['skip', 'next', 'leave it', "don't know", 'dont know', 'no idea', 'chhodo', 'chodo', 'aage', 'bidi', 'gottilla', 'theriyadhu', 'teliyadu',
      'छोड़ो', 'छोड़िए', 'छोडो', 'आगे', 'पता नहीं', 'ಬಿಡಿ', 'ಮುಂದೆ', 'ಗೊತ್ತಿಲ್ಲ', 'விடுங்கள்', 'விடு', 'அடுத்து', 'தெரியாது', 'వదిలేయండి', 'వదిలేయ్', 'తర్వాత', 'తెలియదు'],
    back: ['go back', 'back', 'change', 'previous', 'badlo', 'badalna', 'badalisi', 'maatru', 'maarchu',
      'बदलो', 'बदलना', 'पीछे', 'ಬದಲಿಸಿ', 'ಬದಲಾಯಿಸಿ', 'ಹಿಂದೆ', 'மாற்று', 'மாற்றுங்கள்', 'பின்னால்', 'మార్చు', 'మార్చండి', 'వెనక్కి'],
    female: ['woman', 'female', 'lady', 'ladies', 'girl', 'mahila', 'aurat', 'ladki', 'hengasu', 'hennu', 'pen', 'aada', 'aadavari',
      'महिला', 'औरत', 'लड़की', 'स्त्री', 'ಹೆಂಗಸು', 'ಹೆಂಗಸಿನ', 'ಹೆಣ್ಣು', 'ಮಹಿಳೆ', 'பெண்', 'பெண்குரல்', 'ఆడ', 'ఆడవారి', 'స్త్రీ'],
    male: ['man', 'male', 'gents', 'boy', 'purush', 'aadmi', 'ladka', 'gandasu', 'gandu', 'aan', 'maga', 'magavari',
      'पुरुष', 'आदमी', 'लड़का', 'ಗಂಡಸು', 'ಗಂಡಸಿನ', 'ಗಂಡು', 'ಪುರುಷ', 'ஆண்', 'ஆண்குரல்', 'మగ', 'మగవారి', 'పురుష'],
    slow: ['slow', 'slower', 'slowly', 'dheere', 'dheeme', 'nidhana', 'methuva', 'nemmadi',
      'धीरे', 'धीमे', 'धीमा', 'ನಿಧಾನ', 'ನಿಧಾನವಾಗಿ', 'மெதுவா', 'மெதுவாக', 'మెల్లగా', 'నెమ్మది', 'నెమ్మదిగా'],
  };

  WORDS.login = ['log in', 'login', 'sign in', 'log on', 'लॉग इन', 'लॉगिन', 'लॉग-इन', 'ಲಾಗ್ ಇನ್', 'ಲಾಗಿನ್', 'லாகின்', 'லாக் இன்', 'లాగిన్', 'లాగ్ ఇన్'];

  // Spoken digits in all five languages (plus native numerals), so phone numbers and PINs can be said aloud.
  const DIGIT_WORDS = {
    0: ['zero', 'oh', 'shunya', 'sunya', 'sonne', 'sunna', 'poojyam', 'शून्य', 'ज़ीरो', 'जीरो', 'ಸೊನ್ನೆ', 'ಸೊನ್ನ', 'ಜೀರೋ', 'பூஜ்ஜியம்', 'பூஜ்யம்', 'ஜீரோ', 'సున్నా', 'జీరో'],
    1: ['one', 'ek', 'ondu', 'onnu', 'okati', 'एक', 'ಒಂದು', 'ಒನ್', 'ஒன்று', 'ஒண்ணு', 'ஒன்', 'ఒకటి', 'వన్'],
    2: ['two', 'do', 'eradu', 'rendu', 'दो', 'ಎರಡು', 'ಟೂ', 'இரண்டு', 'ரெண்டு', 'டூ', 'రెండు', 'టూ'],
    3: ['three', 'tree', 'teen', 'tin', 'mooru', 'moonu', 'moodu', 'तीन', 'ಮೂರು', 'ತ್ರೀ', 'மூன்று', 'மூணு', 'த்ரீ', 'మూడు', 'త్రీ'],
    4: ['four', 'char', 'chaar', 'naalku', 'naalu', 'naalugu', 'चार', 'ನಾಲ್ಕು', 'ಫೋರ್', 'நான்கு', 'நாலு', 'ஃபோர்', 'నాలుగు', 'ఫోర్'],
    5: ['five', 'paanch', 'panch', 'aidu', 'anju', 'aindhu', 'पांच', 'पाँच', 'ಐದು', 'ಫೈವ್', 'ஐந்து', 'அஞ்சு', 'ஃபைவ்', 'ఐదు', 'ఫైవ్'],
    6: ['six', 'chhe', 'che', 'chah', 'aaru', 'aru', 'छह', 'छः', 'छे', 'छै', 'ಆರು', 'ಸಿಕ್ಸ್', 'ஆறு', 'சிக்ஸ்', 'ఆరు', 'సిక్స్'],
    7: ['seven', 'saat', 'elu', 'ezhu', 'edu', 'सात', 'ಏಳು', 'ಸೆವೆನ್', 'ஏழு', 'செவன்', 'ఏడు', 'సెవెన్'],
    8: ['eight', 'aath', 'aat', 'entu', 'ettu', 'enimidi', 'आठ', 'ಎಂಟು', 'ಎಯ್ಟ್', 'எட்டு', 'எய்ட்', 'ఎనిమిది', 'ఎయిట్'],
    9: ['nine', 'nau', 'ombattu', 'onbadhu', 'tommidi', 'नौ', 'ಒಂಬತ್ತು', 'ನೈನ್', 'ஒன்பது', 'நைன்', 'తొమ్మిది', 'నైన్'],
  };
  const WORD_TO_DIGIT = {};
  for (const [d, list] of Object.entries(DIGIT_WORDS)) for (const w of list) WORD_TO_DIGIT[w] = d;
  const REPEATERS = { double: 2, 'डबल': 2, 'ಡಬಲ್': 2, 'டபுள்': 2, 'డబుల్': 2, triple: 3, 'ट्रिपल': 3, 'ಟ್ರಿಪಲ್': 3, 'ட்ரிபிள்': 3, 'ట్రిపుల్': 3 };
  const NATIVE_DIGITS = '०१२३४५६७८९೦೧೨೩೪೫೬೭೮೯௦௧௨௩௪௫௬௭௮௯౦౧౨౩౪౫౬౭౮౯';

  /** "nine eight double four 5 ೦ ..." → "98445 0..." (digits only). */
  function parseDigits(text) {
    let t = String(text || '').toLowerCase();
    t = t.replace(/[०-९೦-೯௦-௯౦-౯]/g, (c) => String(NATIVE_DIGITS.indexOf(c) % 10));
    const toks = t.replace(/[.,!?।;:"'()\-–—+]/g, ' ').split(/\s+/).filter(Boolean);
    let out = ''; let rep = 1;
    for (const tok of toks) {
      if (REPEATERS[tok]) { rep = REPEATERS[tok]; continue; }
      let d = null;
      if (/^\d+$/.test(tok)) d = tok;
      else if (WORD_TO_DIGIT[tok] !== undefined) d = WORD_TO_DIGIT[tok];
      else { // Indic words often carry a suffix: ಒಂಬತ್ತು → ಒಂಬತ್ತೂ
        const hit = Object.keys(WORD_TO_DIGIT).find((w) => w.length >= 3 && !/[a-z]/.test(w) && tok.startsWith(w) && tok.length - w.length <= 3);
        if (hit) d = WORD_TO_DIGIT[hit];
      }
      if (d === null) { rep = 1; continue; }
      out += d.length === 1 ? d.repeat(rep) : d; rep = 1;
    }
    return out;
  }
  /** Indian mobile number: 10 digits starting 6-9 (a leading 91 / 0 is removed). */
  function normalizePhone(digits) {
    let d = String(digits || '').replace(/\D/g, '');
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
    if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
    return /^[6-9]\d{9}$/.test(d) ? d : null;
  }
  const spacedDigits = (d) => String(d).split('').join(', ');

  const LANG_ALIASES = {
    kn: ['kannada', 'kanada', 'ಕನ್ನಡ', 'कन्नड़', 'कन्नड', 'கன்னடம்', 'కన్నడ'],
    hi: ['hindi', 'हिंदी', 'हिन्दी', 'ಹಿಂದಿ', 'இந்தி', 'హిందీ'],
    ta: ['tamil', 'thamizh', 'தமிழ்', 'तमिल', 'ತಮಿಳು', 'తమిళం', 'తమిళ'],
    te: ['telugu', 'తెలుగు', 'तेलुगु', 'तेलुगू', 'ತೆಲುಗು', 'தெலுங்கு'],
    en: ['english', 'inglish', 'इंग्लिश', 'अंग्रेज़ी', 'अंग्रेजी', 'ಇಂಗ್ಲಿಷ್', 'ಇಂಗ್ಲೀಷ್', 'ஆங்கிலம்', 'இங்கிலீஷ்', 'ఇంగ్లీష్', 'ఆంగ్లం'],
  };

  function phrase(lang, key, vars) {
    const table = P[lang] || P.en;
    let s = table[key] || P.en[key] || key;
    if (vars) for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(vars[k] == null ? '' : vars[k]);
    return s;
  }
  function ui(lang, key) { return (UI[lang] || UI.en)[key] || UI.en[key] || key; }

  function tokens(text) {
    return String(text || '').toLowerCase().replace(/[.,!?।॥;:"'()\-–—…]/g, ' ').split(/\s+/).filter(Boolean);
  }
  // True if any word/phrase in list occurs in text. Multi-word phrases use substring match,
  // single words use token match (prefix match for longer words so Indic suffixes still match).
  function hasAny(text, list) {
    const t = ' ' + tokens(text).join(' ') + ' ';
    const toks = tokens(text);
    for (const w of list) {
      const lw = tokens(w).join(' ');
      if (!lw) continue;
      if (lw.includes(' ')) { if (t.includes(' ' + lw + ' ') || t.includes(' ' + lw)) return true; continue; }
      for (const tok of toks) {
        if (tok === lw) return true;
        const latin = /[a-z]/.test(lw);
        // Indic words take long suffixes (ಕನ್ನಡದಲ್ಲಿ); Latin words only short ones (slowly).
        if (latin ? (lw.length >= 4 && tok.startsWith(lw) && tok.length - lw.length <= 3)
                  : (lw.length >= 3 && tok.startsWith(lw) && tok.length - lw.length <= 10)) return true;
      }
    }
    return false;
  }
  function detectLanguageName(text) {
    const found = [];
    for (const [code, list] of Object.entries(LANG_ALIASES)) if (hasAny(text, list)) found.push(code);
    return found.length === 1 ? found[0] : null;
  }
  // Guess language from script when the speech recogniser doesn't tell us.
  function scriptLang(text) {
    const s = String(text || '');
    if (/[ಀ-೿]/.test(s)) return 'kn';
    if (/[஀-௿]/.test(s)) return 'ta';
    if (/[ఀ-౿]/.test(s)) return 'te';
    if (/[ऀ-ॿ]/.test(s)) return 'hi';
    if (/[a-z]/i.test(s)) return 'en';
    return null;
  }
  function yesNo(text) {
    const y = hasAny(text, WORDS.yes), n = hasAny(text, WORDS.no);
    if (y && !n) return 'yes';
    if (n && !y) return 'no';
    return null;
  }

  return { LANGS, P, UI, WORDS, LANG_ALIASES, phrase, ui, tokens, hasAny, detectLanguageName, scriptLang, yesNo, parseDigits, normalizePhone, spacedDigits };
});
