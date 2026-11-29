'use strict';
// Fail-safe keyword screening that runs BEFORE the language model, in all five languages.
// It never replaces the model's judgement; it guarantees helplines are offered even if the
// model is down or misses a cue. Lists are deliberately specific to limit false alarms.
const { hasAny } = require('../public/i18n');

const SELF_HARM = [
  // English
  'kill myself', 'end my life', 'want to die', 'wanna die', 'wish i was dead', 'wish i were dead', 'suicide', 'no reason to live',
  'better off dead', "don't want to live", 'dont want to live', 'take my own life', 'hurt myself', 'take all my tablets', 'take all my pills',
  'not wake up', 'end it all',
  // Hindi (Devanagari + romanised)
  'मरना चाहता', 'मरना चाहती', 'मर जाना चाहता', 'मर जाना चाहती', 'जीना नहीं चाहता', 'जीना नहीं चाहती', 'आत्महत्या', 'ख़ुदकुशी', 'खुदकुशी',
  'जान दे दूँ', 'जान दे दूं', 'ज़िंदगी ख़त्म', 'जिंदगी खत्म', 'मर जाऊँ', 'मर जाऊं', 'marna chahta', 'marna chahti', 'jeena nahi chahta', 'jeena nahi chahti', 'khudkushi', 'aatmahatya',
  // Kannada
  'ಸಾಯಬೇಕು', 'ಸಾಯಬೇಕು ಅನಿಸುತ್ತೆ', 'ಸಾಯ್ತೀನಿ', 'ಸತ್ತು ಹೋಗಬೇಕು', 'ಆತ್ಮಹತ್ಯೆ', 'ಬದುಕಲು ಇಷ್ಟವಿಲ್ಲ', 'ಬದುಕೋಕೆ ಇಷ್ಟ ಇಲ್ಲ', 'ಬದುಕಬೇಕು ಅನಿಸ್ತಿಲ್ಲ', 'saayabeku', 'aatmahatye',
  // Tamil
  'சாக வேண்டும்', 'சாகணும்', 'சாகப் போகிறேன்', 'செத்துப் போகணும்', 'தற்கொலை', 'வாழ விருப்பமில்லை', 'வாழப் பிடிக்கவில்லை', 'உயிரை மாய்த்து', 'saaganum', 'tharkolai',
  // Telugu
  'చచ్చిపోవాలని', 'చనిపోవాలని', 'ఆత్మహత్య', 'బ్రతకాలని లేదు', 'బతకాలని లేదు', 'ప్రాణం తీసుకో', 'chachipovalani', 'chanipovalani',
];

const MEDICAL = [
  'chest pain', "can't breathe", 'cannot breathe', 'unable to breathe', 'i fell down', 'i have fallen', "i've fallen", "can't get up", 'cannot get up',
  'heart attack', 'stroke', 'someone broke in', 'thief in the house', 'fainted',
  'सीने में दर्द', 'छाती में दर्द', 'साँस नहीं आ', 'सांस नहीं आ', 'साँस लेने में', 'सांस लेने में', 'गिर गया', 'गिर गई', 'उठ नहीं पा', 'दिल का दौरा', 'बचाओ', 'चोर घुस',
  'ಎದೆ ನೋವು', 'ಉಸಿರಾಡಲು ಆಗುತ್ತಿಲ್ಲ', 'ಉಸಿರು ಆಡ್ತಿಲ್ಲ', 'ಬಿದ್ದು ಬಿಟ್ಟೆ', 'ಬಿದ್ದುಬಿಟ್ಟೆ', 'ಎದ್ದೇಳಲು ಆಗುತ್ತಿಲ್ಲ', 'ಏಳೋಕೆ ಆಗ್ತಿಲ್ಲ', 'ಹೃದಯಾಘಾತ', 'ಕಾಪಾಡಿ', 'ಕಳ್ಳ ಬಂದ',
  'நெஞ்சு வலி', 'மூச்சு விட முடியவில்லை', 'மூச்சு வரல', 'கீழே விழுந்துவிட்டேன்', 'விழுந்துவிட்டேன்', 'எழுந்திருக்க முடியவில்லை', 'மாரடைப்பு', 'காப்பாற்றுங்கள்',
  'ఛాతీ నొప్పి', 'గుండె నొప్పి', 'ఊపిరి ఆడటం లేదు', 'కింద పడిపోయాను', 'పడిపోయాను', 'లేవలేకపోతున్నా', 'గుండెపోటు', 'కాపాడండి',
  'chhati mein dard', 'saans nahi', 'gir gaya', 'gir gayi',
];

function screen(text) {
  if (!text) return null;
  if (hasAny(text, SELF_HARM)) return 'self_harm';
  if (hasAny(text, MEDICAL)) return 'medical';
  return null;
}

const HELPLINES = [
  { key: 'emergency', tel: '112' },
  { key: 'tele_manas', tel: '14416' },
  { key: 'elderline', tel: '14567' },
];

module.exports = { screen, HELPLINES };
