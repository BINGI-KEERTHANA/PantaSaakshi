import paddyImg from '../assets/paddy.webp';
import cottonImg from '../assets/cotton.webp';
import groundnutImg from '../assets/groundnut.webp';
import maizeImg from '../assets/maize.webp';

export interface CropFamily {
  id: string;
  nameTe: string;
  nameEn: string;
  nameHi: string;
  image?: string;
  isMajor?: boolean;
}

export const CROP_FAMILIES: Record<string, CropFamily> = {
  // 4 Major Agricultural Crops with Photographs
  paddy: { id: 'paddy', nameTe: 'వరి', nameEn: 'Paddy', nameHi: 'धान', image: paddyImg, isMajor: true },
  cotton: { id: 'cotton', nameTe: 'పత్తి', nameEn: 'Cotton', nameHi: 'कपास', image: cottonImg, isMajor: true },
  groundnut: { id: 'groundnut', nameTe: 'వేరుశనగ', nameEn: 'Groundnut', nameHi: 'मूंगफली', image: groundnutImg, isMajor: true },
  maize: { id: 'maize', nameTe: 'మొక్కజొన్న', nameEn: 'Maize', nameHi: 'मक्का', image: maizeImg, isMajor: true },

  // 20 Other Official Notified Crop Families
  jowar: { id: 'jowar', nameTe: 'జొన్న', nameEn: 'Jowar', nameHi: 'ज्वार' },
  bajra: { id: 'bajra', nameTe: 'సజ్జ', nameEn: 'Bajra', nameHi: 'बाजरा' },
  ragi: { id: 'ragi', nameTe: 'రాగి', nameEn: 'Ragi', nameHi: 'रागी' },
  tur_arhar: { id: 'tur_arhar', nameTe: 'కందులు', nameEn: 'Tur / Arhar', nameHi: 'अरहर / तूर' },
  moong: { id: 'moong', nameTe: 'పెసలు', nameEn: 'Moong', nameHi: 'मूंग' },
  urad: { id: 'urad', nameTe: 'మినుములు', nameEn: 'Urad', nameHi: 'उड़द' },
  soybean_yellow: { id: 'soybean_yellow', nameTe: 'సోయాబీన్', nameEn: 'Soybean', nameHi: 'सोयाबीन' },
  sunflower_seed: { id: 'sunflower_seed', nameTe: 'పొద్దుతిరుగుడు', nameEn: 'Sunflower Seed', nameHi: 'सूरजमुखी' },
  sesamum: { id: 'sesamum', nameTe: 'నువ్వులు', nameEn: 'Sesame', nameHi: 'तिल' },
  nigerseed: { id: 'nigerseed', nameTe: 'గురగింజలు', nameEn: 'Nigerseed', nameHi: 'रामतिल' },
  wheat: { id: 'wheat', nameTe: 'గోధుమలు', nameEn: 'Wheat', nameHi: 'गेहूं' },
  barley: { id: 'barley', nameTe: 'బార్లీ', nameEn: 'Barley', nameHi: 'जौ' },
  gram_chana: { id: 'gram_chana', nameTe: 'శనగలు', nameEn: 'Gram (Chana)', nameHi: 'चना' },
  lentil_masur: { id: 'lentil_masur', nameTe: 'ఎర్ర కందులు', nameEn: 'Lentil (Masur)', nameHi: 'मसूर' },
  rapeseed_mustard: { id: 'rapeseed_mustard', nameTe: 'ఆవాలు', nameEn: 'Rapeseed & Mustard', nameHi: 'सरसों' },
  safflower: { id: 'safflower', nameTe: 'కుసుమలు', nameEn: 'Safflower', nameHi: 'कुसुम' },
  raw_jute_td3: { id: 'raw_jute_td3', nameTe: 'జనపనార', nameEn: 'Raw Jute', nameHi: 'कच्चा जूट' },
  copra: { id: 'copra', nameTe: 'కొబ్బరి', nameEn: 'Copra', nameHi: 'खोपरा' },
  red_chili: { id: 'red_chili', nameTe: 'ఎండు మిరప', nameEn: 'Red Chili', nameHi: 'लाल मिर्च' },
  turmeric: { id: 'turmeric', nameTe: 'పసుపు', nameEn: 'Turmeric', nameHi: 'हल्दी' },
};

export const MAJOR_CROPS: CropFamily[] = Object.values(CROP_FAMILIES).filter((c) => c.isMajor);
export const OTHER_CROPS: CropFamily[] = Object.values(CROP_FAMILIES).filter((c) => !c.isMajor);
export const ALL_CROP_FAMILIES: CropFamily[] = Object.values(CROP_FAMILIES);

export const getCropFamilyId = (cropId: string): string => {
  if (cropId.startsWith('paddy_')) return 'paddy';
  if (cropId.startsWith('jowar_')) return 'jowar';
  if (cropId.startsWith('cotton_')) return 'cotton';
  if (cropId.startsWith('copra_')) return 'copra';
  return cropId;
};

export const getLocalizedCropName = (cropId: string, lang?: string): string => {
  const family = CROP_FAMILIES[cropId];
  if (!family) return cropId;
  if (lang === 'hi') return family.nameHi;
  if (lang === 'en') return family.nameEn;
  return family.nameTe;
};

const CROP_ALIAS_MAP: Record<string, string> = {
  // Paddy
  'paddy': 'paddy',
  'paddy_common': 'paddy',
  'paddy_grade_a': 'paddy',
  'వరి': 'paddy',
  'వరి (paddy)': 'paddy',
  'dhan': 'paddy',
  'धान': 'paddy',
  'rice': 'paddy',
  'వడ్లు': 'paddy',
  'బియ్యం': 'paddy',

  // Cotton
  'cotton': 'cotton',
  'cotton_medium_staple': 'cotton',
  'cotton_long_staple': 'cotton',
  'పత్తి': 'cotton',
  'పత్తి (cotton)': 'cotton',
  'कपास': 'cotton',
  'kapas': 'cotton',

  // Groundnut
  'groundnut': 'groundnut',
  'వేరుశనగ': 'groundnut',
  'వేరుశనగ (groundnut)': 'groundnut',
  'మూంగఫలీ': 'groundnut',
  'मूंगफली': 'groundnut',
  'palli': 'groundnut',
  'పల్లీ': 'groundnut',

  // Maize
  'maize': 'maize',
  'మొక్కజొన్న': 'maize',
  'మొక్కజొన్న (maize)': 'maize',
  'मक्का': 'maize',
  'corn': 'maize',

  // Jowar
  'jowar': 'jowar',
  'jowar_hybrid': 'jowar',
  'jowar_maldandi': 'jowar',
  'జొన్న': 'jowar',
  'ज्वार': 'jowar',
  'sorghum': 'jowar',

  // Bajra
  'bajra': 'bajra',
  'సజ్జ': 'bajra',
  'बाजरा': 'bajra',
  'pearl millet': 'bajra',

  // Ragi
  'ragi': 'ragi',
  'రాగి': 'ragi',
  'रागी': 'ragi',
  'finger millet': 'ragi',

  // Tur / Arhar
  'tur': 'tur_arhar',
  'arhar': 'tur_arhar',
  'tur_arhar': 'tur_arhar',
  'కందులు': 'tur_arhar',
  'अरहर': 'tur_arhar',
  'तूर': 'tur_arhar',
  'red gram': 'tur_arhar',

  // Moong
  'moong': 'moong',
  'పెసలు': 'moong',
  'मूंग': 'moong',
  'green gram': 'moong',

  // Urad
  'urad': 'urad',
  'మినుములు': 'urad',
  'उड़द': 'urad',
  'black gram': 'urad',

  // Soybean
  'soybean': 'soybean_yellow',
  'soyabean': 'soybean_yellow',
  'soybean_yellow': 'soybean_yellow',
  'సోయాబీన్': 'soybean_yellow',
  'सोयाबीन': 'soybean_yellow',

  // Sunflower Seed
  'sunflower': 'sunflower_seed',
  'sunflower_seed': 'sunflower_seed',
  'పొద్దుతిరుగుడు': 'sunflower_seed',
  'सूरजमुखी': 'sunflower_seed',

  // Sesamum / Til
  'sesamum': 'sesamum',
  'sesame': 'sesamum',
  'నువ్వులు': 'sesamum',
  'तिल': 'sesamum',
  'til': 'sesamum',

  // Nigerseed
  'nigerseed': 'nigerseed',
  'గురగింజలు': 'nigerseed',
  'रामतिल': 'nigerseed',

  // Wheat
  'wheat': 'wheat',
  'గోధుమలు': 'wheat',
  'गेहूं': 'wheat',
  'gehu': 'wheat',

  // Barley
  'barley': 'barley',
  'బార్లీ': 'barley',
  'जौ': 'barley',
  'jau': 'barley',

  // Gram / Chana
  'gram': 'gram_chana',
  'chana': 'gram_chana',
  'gram_chana': 'gram_chana',
  'శనగలు': 'gram_chana',
  'चना': 'gram_chana',
  'bengal gram': 'gram_chana',

  // Lentil / Masur
  'lentil': 'lentil_masur',
  'masur': 'lentil_masur',
  'lentil_masur': 'lentil_masur',
  'ఎర్ర కందులు': 'lentil_masur',
  'मसूर': 'lentil_masur',

  // Rapeseed & Mustard
  'mustard': 'rapeseed_mustard',
  'rapeseed': 'rapeseed_mustard',
  'rapeseed_mustard': 'rapeseed_mustard',
  'ఆవాలు': 'rapeseed_mustard',
  'सरसों': 'rapeseed_mustard',
  'sarson': 'rapeseed_mustard',

  // Safflower
  'safflower': 'safflower',
  'కుసుమలు': 'safflower',
  'कुसुम': 'safflower',

  // Raw Jute
  'jute': 'raw_jute_td3',
  'raw_jute': 'raw_jute_td3',
  'raw_jute_td3': 'raw_jute_td3',
  'జనపనార': 'raw_jute_td3',
  'कच्चा जूट': 'raw_jute_td3',

  // Copra
  'copra': 'copra',
  'copra_milling': 'copra',
  'copra_ball': 'copra',
  'కొబ్బరి': 'copra',
  'खोपरा': 'copra',
  'coconut': 'copra',

  // Red Chili
  'chili': 'red_chili',
  'chilli': 'red_chili',
  'red_chili': 'red_chili',
  'red_chilli': 'red_chili',
  'మిర్చి': 'red_chili',
  'ఎండు మిరప': 'red_chili',
  'लाल मिर्च': 'red_chili',

  // Turmeric
  'turmeric': 'turmeric',
  'పసుపు': 'turmeric',
  'हल्दी': 'turmeric',
  'haldi': 'turmeric',
};

export interface ResolvedCrop {
  id: string;
  isOther: boolean;
  customName: string;
}

export const resolveCropFamilyId = (cropName?: string | null): ResolvedCrop => {
  if (!cropName || !cropName.trim()) {
    return { id: 'paddy', isOther: false, customName: '' };
  }
  const clean = cropName.trim();
  const lower = clean.toLowerCase();

  // 1. Direct family ID match
  if (CROP_FAMILIES[lower]) {
    return { id: lower, isOther: false, customName: '' };
  }

  // 2. Direct alias map match
  if (CROP_ALIAS_MAP[lower]) {
    return { id: CROP_ALIAS_MAP[lower], isOther: false, customName: '' };
  }

  // 3. Exact or substring match against Telugu, English, Hindi names
  for (const fam of Object.values(CROP_FAMILIES)) {
    if (
      fam.nameTe === clean ||
      fam.nameEn.toLowerCase() === lower ||
      fam.nameHi === clean ||
      clean.includes(fam.nameTe) ||
      lower.includes(fam.nameEn.toLowerCase()) ||
      clean.includes(fam.nameHi)
    ) {
      return { id: fam.id, isOther: false, customName: '' };
    }
  }

  // 4. If unrecognized among official families, treat as custom crop
  return { id: 'paddy', isOther: true, customName: clean };
};
