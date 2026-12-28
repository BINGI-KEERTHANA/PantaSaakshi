import { TranslationDictionary } from '../types/localization';

export const hi: TranslationDictionary = {
  appName: 'पंटासाक्षी (PantaSaakshi)',
  tagline: 'किसान की फसल बिक्री का डिजिटल साक्षी — पाई-पाई का सटीक हिसाब',
  languageSelect: 'भाषा बदलें',
  telugu: 'तेलुगु (डिफ़ॉल्ट)',
  english: 'अंग्रेज़ी',
  backendStatus: 'सर्वर स्थिति',
  connected: 'संबद्ध (सक्रिय)',
  disconnected: 'असंबद्ध (ऑफ़लाइन)',
  checking: 'जाँच हो रही है...',
  healthEndpoint: 'स्वास्थ्य एंडपॉइंट',
  phaseZeroBadge: 'चरण 0: आधारशिला',
  phaseZeroTitle: 'पंटासाक्षी परियोजना नींव आरंभ',
  phaseZeroSubtitle: 'गूगल जेमिनी 4 स्प्रिंट्स हैदराबाद के लिए निर्मित।',

  // Navigation (strictly 4 destinations)
  navHome: 'होम',
  navReceipt: 'रसीद फोटो',
  navManual: 'विवरण दर्ज करें',
  navMsp: 'न्यूनतम समर्थन मूल्य (MSP)',

  // Hero Section
  heroVoiceTitle: 'अपनी फसल बिक्री का विवरण बोलकर बताएं',
  heroVoiceSubtitle: 'अपनी कुल तौल, तय मूल्य, तौल कटौती और प्राप्त राशि को अपनी स्थानीय भाषा में सहजता से बोलें।',
  heroVoiceButton: 'आवाज़ रिकॉर्ड करें (बोलने के लिए दबाएं)',
  heroVoiceRecordingState: 'सुन रहे हैं... कृपया अब बोलें',
  heroChooseRecordingTitle: 'रिकॉर्डिंग चुनें',
  heroChooseRecordingSubtitle: 'फ़ोन या व्हाट्सएप से पूर्व-रिकॉर्डेड ऑडियो अपलोड करें (WAV, MP3, M4A, OGG)।',
  heroChooseRecordingButton: 'ऑडियो फ़ाइल चुनें',

  // Three Core Feature Cards
  cardReceiptTitle: 'रसीद फोटो (स्कैन करें)',
  cardReceiptSubtitle: 'हस्तलिखित या मुद्रित मंडी रसीद की फोटो लें। वजन, भाव और कटौतियों को सटीकता से पहचानता है।',
  cardReceiptAction: 'रसीद स्कैन करें',

  cardManualTitle: 'चरणबद्ध विवरण (मैनुअल एंट्री)',
  cardManualSubtitle: 'कुल वजन, क्विंटल भाव, तौल कटौती और मंडी खर्च चरण-दर-चरण दर्ज करें।',
  cardManualAction: 'विवरण दर्ज करें',

  cardMspTitle: 'सरकारी समर्थन मूल्य (MSP दरें)',
  cardMspSubtitle: 'अपनी निजी मंडी बिक्री दर की तुलना भारत सरकार के आधिकारिक न्यूनतम समर्थन मूल्य से करें।',
  cardMspAction: 'आधिकारिक MSP देखें',

  // Principles & Guardrails
  principlesTitle: 'मुख्य वास्तुकला सिद्धांत व सुरक्षा उपाय',
  principle1Title: 'कोई मूक शून्य प्रतिस्थापन नहीं',
  principle1Desc: 'यदि रसीद या बातचीत में कोई कटौती या संख्या छोड़ दी गई है, तो प्रणाली उसे कभी भी चुपचाप शून्य नहीं मानती। किसान से स्पष्ट पुष्टि मांगती है।',
  principle2Title: 'किसान पुष्टि अनिवार्य',
  principle2Desc: 'जब तक किसान सभी आंकड़ों की समीक्षा करके स्पष्ट पुष्टि नहीं करता, कोई अंतिम वित्तीय गणना सत्यापित नहीं होती।',
  principle3Title: 'सटीक दशमलव गणित',
  principle3Desc: 'फ्लोट अंकगणित वर्जित है; सभी गणनाएँ पाई-पाई की शुद्धता के साथ पायथन डेसिमल (ROUND_HALF_UP) का उपयोग करती हैं।',
  principle4Title: 'बैकएंड में सुरक्षित कुंजियाँ',
  principle4Desc: 'एपीआई कुंजियाँ केवल बैकएंड वातावरण में सुरक्षित हैं, ब्राउज़र बंडल में कभी प्रदर्शित नहीं होतीं।',

  confirmationNoticeTitle: 'किसान पुष्टि सुरक्षा तंत्र सक्रिय',
  confirmationNoticeBody: 'सभी मानों के सत्यापन तक गणनाएँ लंबित रहती हैं। किसान पुष्टि के बाद ही सत्यापित परिणाम लॉक होते हैं।',
  unconfirmedStateBadge: 'पुष्टि प्रतीक्षारत (अपुष्ट)',
  confirmedStateBadge: 'किसान द्वारा पुष्ट (सत्यापित)',

  regressionTitle: 'अनिवार्य आधारभूत परीक्षण स्थिति',
  regressionDesc: '10 क्विंटल सकल, 20 किग्रा कटौती, ₹2,400 तय दर, ₹200 हम्माली शुल्क, ₹22,500 प्राप्त भुगतान:',
  grossWeight: 'सकल वजन',
  weightDeduction: 'वजन कटौती',
  netWeight: 'शुद्ध वजन',
  ratePerQuintal: 'तय दर प्रति क्विंटल',
  additionalCharges: 'अतिरिक्त शुल्क (हम्माली)',
  receivedPayment: 'प्राप्त भुगतान',
  expectedPayment: 'देय राशि (अपेक्षित)',
  differenceAmount: 'अंतर राशि',
  statusShortfall: 'किसान की शेष बकाया राशि',

  startVerification: 'सत्यापन शुरू करें',
  speakPrompt: 'विवरण बोलें (आवाज़)',
  uploadReceipt: 'रसीद फोटो लें',
  uploadAudio: 'ऑडियो नोट अपलोड करें',
  manualEntry: 'सीधे विवरण भरें',
  readyForPhase1: 'सत्यापित — उपयोग के लिए तैयार',

  // Footer
  footerRights: 'सर्वाधिकार सुरक्षित',
  footerNote: 'भारतीय किसानों के लिए निष्पक्ष मंडी व्यापार और पारदर्शिता का सशक्त साथी।',
};
