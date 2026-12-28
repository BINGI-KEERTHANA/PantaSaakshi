import { TranslationDictionary } from '../types/localization';

export const te: TranslationDictionary = {
  appName: 'పంటసాక్షి (PantaSaakshi)',
  tagline: 'రైతు పంట అమ్మకాల డిజిటల్ సాక్షి — పైసా పైసా సరైన లెక్క',
  languageSelect: 'భాషను మార్చుకోండి',
  telugu: 'తెలుగు (Default)',
  english: 'English',
  backendStatus: 'బ్యాకెండ్ సర్వర్ స్థితి',
  connected: 'కనెక్ట్ అయింది (సజావుగా నడుస్తోంది)',
  disconnected: 'కనెక్ట్ కాలేదు (ఆఫ్‌లైన్)',
  checking: 'పరిశీలిస్తోంది...',
  healthEndpoint: 'ఆరోగ్య పరీక్షా పాయింట్ (Health Endpoint)',
  phaseZeroBadge: 'దశ 0: పునాది స్థాపన (Phase 0 Foundation)',
  phaseZeroTitle: 'పంటసాక్షి ప్రాజెక్ట్ పునాది పూర్తయింది',
  phaseZeroSubtitle: 'జెమిని 4 స్ప్రింట్స్ హైదరాబాద్ కోసం స్వచ్ఛమైన స్క్రాచ్ ఆర్కిటెక్చర్ నిర్మించబడింది.',

  // Navigation (strictly 4 destinations)
  navHome: 'హోమ్',
  navReceipt: 'రశీదు ఫోటో',
  navManual: 'వివరాలు నమోదు',
  navMsp: 'కనీస మద్దతు ధర (MSP)',

  // Hero Section
  heroVoiceTitle: 'మీ పంట అమ్మకం మాట్లాడి చెప్పండి',
  heroVoiceSubtitle: 'బరువు, క్వింటాలు ధర, తరుగు కోత, అందిన డబ్బులు మీ సొంత మాటల్లో సులభంగా చెప్పండి.',
  heroVoiceButton: 'వాయిస్ ద్వారా చెప్పండి (మాట్లాడండి)',
  heroVoiceRecordingState: 'వినబడుతోంది... మాట్లాడండి',
  heroChooseRecordingTitle: 'రికార్డింగ్ ఎంచుకోండి',
  heroChooseRecordingSubtitle: 'ఫోన్ లేదా వాట్సాప్ వాయిస్ నోట్ ఆడియో ఫైల్ (WAV, MP3, M4A) అప్‌లోడ్ చేయండి.',
  heroChooseRecordingButton: 'ఆడియో ఫైల్ ఎంచుకోండి',

  // Three Core Feature Cards
  cardReceiptTitle: 'రశీదు ఫోటో (Scan Receipt)',
  cardReceiptSubtitle: 'చేతిరాత లేదా ప్రింటెడ్ మండి రశీదు ఫోటో తీయండి. క్షణాల్లో బరువు, ధర లెక్కలను గుర్తిస్తుంది.',
  cardReceiptAction: 'రశీదు స్కాన్ చేయండి',

  cardManualTitle: 'వివరాలు నమోదు (Enter Details)',
  cardManualSubtitle: 'బరువు, క్వింటాలు ధర, తరుగు కోత మరియు హమాలీ ఖర్చులను దశలవారీగా సులభంగా నమోదు చేయండి.',
  cardManualAction: 'వివరాలు నమోదు చేయండి',

  cardMspTitle: 'కనీస మద్దతు ధర (Check MSP)',
  cardMspSubtitle: 'కేంద్ర ప్రభుత్వ అధికారిక MSP మద్దతు ధరతో మీ మండి రేటును సరిచూసి తేడాను తెలుసుకోండి.',
  cardMspAction: 'MSP ధరలు చూడండి',

  // Principles & Guardrails
  principlesTitle: 'ప్రధాన ఆర్కిటెక్చరల్ రక్షణ నియమాలు (Guardrails)',
  principle1Title: 'సున్నాగా మార్చరాదు (No Silent Zero Replacement)',
  principle1Desc: 'రైతు అమ్మకంలో ఏదేని సంఖ్య లేదా తగ్గింపు ఖచ్చితంగా లేకపోతే దాన్ని ఏఐ కానీ సిస్టమ్ కానీ స్వయంచాలకంగా సున్నాగా మార్చదు. అది నేరుగా రైతు నిర్ధారణ కోసం పంపుతుంది.',
  principle2Title: 'రైతు నిర్ధారణ తప్పనిసరి (Farmer Confirmation Required)',
  principle2Desc: 'ఏఐ రాసిన లెక్కలను రైతు స్వయంగా సరిచూసి నిర్ధారించేవరకు ఎటువంటి తుది ఆర్థిక లెక్కలు ఖరారు కావు.',
  principle3Title: 'పైథాన్ డెసిమల్ గణనలు (Deterministic Decimal Math)',
  principle3Desc: 'ఫ్లోటింగ్ పాయింట్ రౌండింగ్ తప్పులకు తావులేకుండా పైథాన్ డెసిమల్ (ROUND_HALF_UP) ద్వారా పైసా తేడా లేకుండా లెక్కించబడుతుంది.',
  principle4Title: 'సురక్షిత బ్యాకెండ్ కీలు (Backend-Only Confidential Keys)',
  principle4Desc: 'జెమిని ఏపీఐ కీలు క్లయింట్ బ్రౌజర్‌లో ఎక్కడా బయటపడవు. గూగుల్ క్లౌడ్ సీక్రెట్ మేనేజర్ ద్వారా మాత్రమే బ్యాకెండ్‌లో భద్రపరచబడతాయి.',

  confirmationNoticeTitle: 'రైతు ఆమోద రక్షణ కవచం',
  confirmationNoticeBody: 'అస్పష్టమైన వివరాలు ఉన్నప్పుడు లెక్కలు వెంటనే చేయబడవు. రైతు దృవీకరించిన తర్వాతే నమ్మకమైన లెక్కింపు జరుగుతుంది.',
  unconfirmedStateBadge: 'నిర్ధారణ వేచి ఉంది (Unconfirmed)',
  confirmedStateBadge: 'రైతు ఆమోదించారు (Confirmed)',

  regressionTitle: 'నిర్దేశిత గణన ప్రమాణం (Mandatory Regression Baseline)',
  regressionDesc: 'నిబంధనల ప్రకారం 10 క్వింటాళ్ల సరుకు, 20 కిలోల కోత, క్వింటాలుకు ₹2,400 ధర, ₹200 హమాలీ చార్జీలు, ₹22,500 అందిన లెక్క:',
  grossWeight: 'మొత్తం బరువు (Gross Weight)',
  weightDeduction: 'తూకం కోత / తరుగు (Deduction)',
  netWeight: 'నికర బరువు (Net Weight)',
  ratePerQuintal: 'క్వింటాలు ధర (Agreed Rate)',
  additionalCharges: 'అదనపు చార్జీలు/హమాలీ (Charges)',
  receivedPayment: 'అందిన మొత్తం (Received Payment)',
  expectedPayment: 'రావలసిన మొత్తం (Expected Payment)',
  differenceAmount: 'తేడా మొత్తం (Difference Amount)',
  statusShortfall: 'రైతుకు రావాల్సిన బకాయి (Shortfall)',

  startVerification: 'ధృవీకరణ ప్రారంభించండి',
  speakPrompt: 'నోటితో మాట్లాడండి (Voice)',
  uploadReceipt: 'రసీదు ఫోటో తీయండి (Receipt Photo)',
  uploadAudio: 'ఆడియో అప్‌లోడ్ (Audio Note)',
  manualEntry: 'నేరుగా వివరాలు నమోదు (Manual)',
  readyForPhase1: 'దశ 0 ఆమోదించబడింది — దశ 1కి సిద్ధంగా ఉంది',

  // Footer
  footerRights: '© 2026 PantaSaakshi (పంటసాక్షి) — Google Gemini 4 Sprints Hyderabad',
  footerNote: 'రైతు ఆమోదం & పైథాన్ డెసిమల్ గణనలతో నిజాయితీ మరియు పారదర్శకతకు డిజిటల్ సాక్షి.',
};
