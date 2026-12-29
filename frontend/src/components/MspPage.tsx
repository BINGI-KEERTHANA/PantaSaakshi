import React, { useState, useEffect, useRef } from 'react';
import {
  Scale,
  ExternalLink,
  AlertCircle,
  Loader2,
  Info,
  TrendingDown,
  TrendingUp,
  Volume2,
  Square,
  RotateCcw
} from 'lucide-react';
import { TranslationDictionary } from '../types/localization';
import { MSPCropDetail, MSPComparisonResponse } from '../types/api';
import { api } from '../services/api';
import {
  CROP_FAMILIES,
  getCropFamilyId,
  resolveCropFamilyId,
  getLocalizedCropName
} from '../data/cropFamilies';
import { BackToHomeButton } from './BackToHomeButton';

interface MspPageProps {
  t: TranslationDictionary;
  uiLanguage?: string;
  prefillCrop?: string;
  prefillNetWeight?: string | number;
  prefillAgreedRate?: string | number;
  onBackToHome: () => void;
}

const getLocalizedVariety = (variety: string | undefined | null, getLoc: (te: string, en: string, hi?: string) => string) => {
  if (!variety || variety === 'FAQ') {
    return getLoc('సాధారణ రకం (FAQ)', 'Common / FAQ', 'सामान्य किस्म (FAQ)');
  }
  if (variety === 'Common') {
    return getLoc('సాధారణ రకం', 'Common', 'सामान्य किस्म');
  }
  if (variety === 'Grade A') {
    return getLoc('గ్రేడ్-ఎ', 'Grade A', 'ग्रेड-ए');
  }
  if (variety === 'Hybrid') {
    return getLoc('హైబ్రిడ్', 'Hybrid', 'हाइब्रिड');
  }
  if (variety === 'Maldandi') {
    return getLoc('మాల్దండి', 'Maldandi', 'मालदंडी');
  }
  if (variety === 'Medium Staple') {
    return getLoc('మీడియం స్టేపుల్', 'Medium Staple', 'मध्यम रेशा');
  }
  if (variety === 'Long Staple') {
    return getLoc('లాంగ్ స్టేపుల్', 'Long Staple', 'लंबा रेशा');
  }
  if (variety === 'Milling FAQ') {
    return getLoc('మిల్లింగ్', 'Milling FAQ', 'मिलिंग');
  }
  if (variety === 'Ball') {
    return getLoc('బాల్', 'Ball', 'बॉल');
  }
  if (variety === 'In-shell') {
    return getLoc('కాయ (ఇన్-షెల్)', 'In-shell', 'फली (इन-शेल)');
  }
  if (variety === 'Yellow') {
    return getLoc('పసుపు రకం', 'Yellow', 'पीला');
  }
  if (variety === 'TD-3') {
    return getLoc('TD-3 గ్రేడ్', 'TD-3 Grade', 'TD-3 ग्रेड');
  }
  if (variety === 'Standard Commercial') {
    return getLoc('వాణిజ్య రకం', 'Standard Commercial', 'व्यावसायिक किस्म');
  }
  return variety;
};

export const MspPage: React.FC<MspPageProps> = ({
  t: _t,
  uiLanguage = 'te',
  prefillCrop,
  prefillNetWeight,
  prefillAgreedRate,
  onBackToHome,
}) => {
  const [crops, setCrops] = useState<MSPCropDetail[]>([]);
  const [datasetVersion, setDatasetVersion] = useState<string>('v2026.12.1');
  const [isLoadingCatalog, setIsLoadingCatalog] = useState<boolean>(true);

  // Hierarchical Form State: Family -> Variety (Crop ID) -> Season
  const [selectedFamily, setSelectedFamily] = useState<string>('paddy');
  const [selectedCropId, setSelectedCropId] = useState<string>('paddy_common');
  const [selectedVariety, setSelectedVariety] = useState<string>('Common');
  const [selectedSeason, setSelectedSeason] = useState<string>('KMS 2026-27');
  const [agreedRate, setAgreedRate] = useState<string>(prefillAgreedRate ? prefillAgreedRate.toString() : '');
  const [netWeight, setNetWeight] = useState<string>(prefillNetWeight ? prefillNetWeight.toString() : '');

  // Result state
  const [comparisonResult, setComparisonResult] = useState<MSPComparisonResponse | null>(null);
  const [isComparing, setIsComparing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Audio State & Caching
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Record<string, string>>({});

  const getLoc = (teStr: string, enStr: string, hiStr?: string) => {
    if (uiLanguage === 'hi') return hiStr || enStr;
    if (uiLanguage === 'en') return enStr;
    return teStr;
  };

  // Stop audio if UI language changes
  useEffect(() => {
    if (audioElementRef.current) {
      audioElementRef.current.pause();
      audioElementRef.current.currentTime = 0;
    }
    setIsPlayingAudio(false);
    setAudioError(null);
  }, [uiLanguage]);

  // Load MSP crops catalogue
  useEffect(() => {
    let mounted = true;
    setIsLoadingCatalog(true);
    api.getMspCatalogue()
      .then((cat) => {
        if (mounted && cat) {
          setCrops(cat.crops || []);
          setDatasetVersion(cat.dataset_version || 'v2026.12.1');
          setIsLoadingCatalog(false);

          // If prefilled crop was passed, find matching crop & family
          if (prefillCrop) {
            const resolved = resolveCropFamilyId(prefillCrop);
            if (CROP_FAMILIES[resolved.id]) {
              const matchedFamilyId = resolved.id;
              setSelectedFamily(matchedFamilyId);
              const matchingCrop = (cat.crops || []).find((c) => getCropFamilyId(c.crop_id) === matchedFamilyId);
              if (matchingCrop) {
                setSelectedCropId(matchingCrop.crop_id);
                setSelectedVariety(matchingCrop.variety || 'Common');
              }
            } else {
              const lower = prefillCrop.toLowerCase();
              const found = (cat.crops || []).find((c) =>
                c.crop_id.toLowerCase().includes(lower) ||
                c.canonical_name_en.toLowerCase().includes(lower) ||
                c.canonical_name_te.includes(prefillCrop)
              );
              if (found) {
                const famId = getCropFamilyId(found.crop_id);
                setSelectedFamily(famId);
                setSelectedCropId(found.crop_id);
                setSelectedVariety(found.variety || 'Common');
              }
            }
          }
        }
      })
      .catch((err) => {
        if (mounted) {
          setIsLoadingCatalog(false);
          console.warn('Failed to load MSP catalogue:', err);
        }
      });
    return () => { mounted = false; };
  }, [prefillCrop]);

  // Crops belonging to the currently selected family
  const familyCrops = crops.filter((c) => getCropFamilyId(c.crop_id) === selectedFamily);
  const currentCrop = familyCrops.find((c) => c.crop_id === selectedCropId) || familyCrops[0] || crops[0];

  // Available seasons for selected crop
  const availableSeasons = currentCrop?.seasons ? Object.keys(currentCrop.seasons) : ['KMS 2026-27'];

  // Keep selectedSeason valid when crop changes
  useEffect(() => {
    if (availableSeasons.length > 0 && !availableSeasons.includes(selectedSeason)) {
      setSelectedSeason(availableSeasons[0]);
    }
  }, [availableSeasons, selectedSeason]);

  // Current season detail for standalone lookup
  const currentSeasonDetail = currentCrop?.seasons?.[selectedSeason] || (currentCrop?.seasons ? Object.values(currentCrop.seasons)[0] : null);

  // Handle Family Change: clears rate/weight unless coming from prefill
  const handleFamilyChange = (newFam: string) => {
    setSelectedFamily(newFam);
    const newFamCrops = crops.filter((c) => getCropFamilyId(c.crop_id) === newFam);
    const defaultCrop = newFamCrops[0];
    if (defaultCrop) {
      setSelectedCropId(defaultCrop.crop_id);
      setSelectedVariety(defaultCrop.variety || 'FAQ');
      const newSeasons = defaultCrop.seasons ? Object.keys(defaultCrop.seasons) : ['KMS 2026-27'];
      if (newSeasons.length > 0) {
        setSelectedSeason(newSeasons[0]);
      }
    }
    // Changing crop family clears previous transaction-derived rate and weight
    setAgreedRate('');
    setNetWeight('');
    setComparisonResult(null);
    setErrorMessage(null);
  };

  // Handle Variety Change: clears rate/weight
  const handleVarietyChange = (newCropId: string) => {
    const targetCrop = familyCrops.find((c) => c.crop_id === newCropId);
    if (targetCrop) {
      setSelectedCropId(targetCrop.crop_id);
      setSelectedVariety(targetCrop.variety || 'FAQ');
      const newSeasons = targetCrop.seasons ? Object.keys(targetCrop.seasons) : ['KMS 2026-27'];
      if (newSeasons.length > 0 && !newSeasons.includes(selectedSeason)) {
        setSelectedSeason(newSeasons[0]);
      }
    }
    // Changing variety clears previous transaction-derived rate and weight
    setAgreedRate('');
    setNetWeight('');
    setComparisonResult(null);
    setErrorMessage(null);
  };

  // Auto-compare ONLY if explicitly opened with prefilled agreed rate and net weight from verified result
  useEffect(() => {
    if (crops.length > 0 && prefillAgreedRate && !comparisonResult) {
      handleCompare();
    }
  }, [crops, prefillAgreedRate]);

  // Handle MSP comparison
  const handleCompare = async () => {
    setErrorMessage(null);
    setAudioError(null);
    const ar = parseFloat(agreedRate);
    const nw = netWeight.trim() ? parseFloat(netWeight) : 1.0; // Default to 1.0 qtl if net weight is omitted for unit comparison

    if (isNaN(ar) || ar <= 0) {
      setErrorMessage(getLoc('దయచేసి సరైన మండి రేటును నమోదు చేయండి (> 0).', 'Please enter a valid mandi rate (> 0).', 'कृपया मान्य मंडी भाव दर्ज करें (> 0)।'));
      return;
    }
    if (netWeight.trim() && (isNaN(nw) || nw <= 0)) {
      setErrorMessage(getLoc('దయచేసి సరైన నికర బరువును నమోదు చేయండి (> 0).', 'Please enter a valid net weight (> 0).', 'कृपया मान्य शुद्ध वजन दर्ज करें (> 0)।'));
      return;
    }

    setIsComparing(true);
    try {
      const response = await api.compareMsp({
        crop_name_or_id: selectedCropId,
        variety: selectedVariety || undefined,
        confirmed_season: selectedSeason || undefined,
        agreed_rate_per_quintal: ar,
        net_weight_quintals: nw,
      });
      setComparisonResult(response);
      setIsComparing(false);
    } catch (err: any) {
      setIsComparing(false);
      console.error('MSP compare error:', err);
      setErrorMessage(err.message || 'MSP comparison failed.');
    }
  };

  // Audio explanation text
  const explanationText = comparisonResult
    ? (uiLanguage === 'hi'
        ? (comparisonResult.explanation_hindi || comparisonResult.explanation_english)
        : (uiLanguage === 'en' ? comparisonResult.explanation_english : comparisonResult.explanation_telugu))
    : '';

  const cacheKey = comparisonResult
    ? `${comparisonResult.crop_id}_${comparisonResult.agreed_rate_per_quintal}_${comparisonResult.resolved_season || selectedSeason}_${uiLanguage}`
    : '';

  const isAudioCached = !!(cacheKey && audioCacheRef.current[cacheKey]);

  // Handle Audio Play / Stop
  const handleToggleAudio = async () => {
    setAudioError(null);

    // If currently playing, stop
    if (isPlayingAudio) {
      if (audioElementRef.current) {
        audioElementRef.current.pause();
        audioElementRef.current.currentTime = 0;
      }
      setIsPlayingAudio(false);
      return;
    }

    // Replay from cache if available
    if (isAudioCached && audioElementRef.current) {
      try {
        audioElementRef.current.src = audioCacheRef.current[cacheKey];
        audioElementRef.current.currentTime = 0;
        await audioElementRef.current.play();
        setIsPlayingAudio(true);
        return;
      } catch (err) {
        console.warn('Replay of cached MSP audio failed, regenerating:', err);
      }
    }

    // Request speech synthesis
    if (!explanationText) return;
    setIsLoadingAudio(true);
    try {
      const assistantResp = await api.requestSpeechForText(explanationText, uiLanguage);
      setIsLoadingAudio(false);

      if (assistantResp.audio_base64 && assistantResp.audio_mime_type) {
        const byteCharacters = atob(assistantResp.audio_base64);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: assistantResp.audio_mime_type });
        const url = URL.createObjectURL(blob);
        audioCacheRef.current[cacheKey] = url;

        if (audioElementRef.current) {
          audioElementRef.current.src = url;
          audioElementRef.current.currentTime = 0;
          await audioElementRef.current.play();
          setIsPlayingAudio(true);
        }
      } else {
        setAudioError(getLoc('ఆడియో అందుబాటులో లేదు.', 'Audio unavailable.', 'ऑडियो उपलब्ध नहीं है।'));
      }
    } catch (err: any) {
      setIsLoadingAudio(false);
      console.warn('MSP audio error:', err);
      setAudioError(getLoc('ఆడియో అందుబాటులో లేదు. దయచేసి మళ్ళీ ప్రయత్నించండి.', 'Audio unavailable. Please retry.', 'ऑडियो उपलब्ध नहीं है। कृपया पुनः प्रयास करें।'));
    }
  };

  return (
    <div className="bg-white border-2 border-parrot rounded-3xl p-6 sm:p-8 shadow-farmer space-y-8 max-w-4xl mx-auto">
      {/* Hidden Audio Element for Natural Voice Playback */}
      <audio
        ref={audioElementRef}
        onEnded={() => setIsPlayingAudio(false)}
        onError={() => {
          setIsPlayingAudio(false);
          setAudioError(getLoc('ఆడియో ప్లేబ్యాక్ విఫలమైంది.', 'Audio playback failed.', 'ऑडियो प्लेबैक विफल रहा।'));
        }}
        className="hidden"
      />

      {/* Title & Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b-2 border-parrot/20 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-action-light border-2 border-parrot rounded-2xl flex items-center justify-center text-action">
            <Scale className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-contrast">
              {getLoc('అధికారిక కనీస మద్దతు ధర (MSP)', 'Official MSP Benchmark', 'आधिकारिक न्यूनतम समर्थन मूल्य (MSP)')}
            </h2>
            <p className="text-xs sm:text-sm text-contrast-muted font-medium">
              {getLoc(
                `కేంద్ర ప్రభుత్వ అధికారిక PIB విడుదలల డేటాసెట్ (${datasetVersion}) ఆధారంగా`,
                `Based on official Government of India PIB releases (${datasetVersion})`,
                `भारत सरकार के आधिकारिक पीआईबी डेटासेट (${datasetVersion}) पर आधारित`
              )}
            </p>
          </div>
        </div>

        <div className="w-full sm:w-auto flex justify-end">
          <BackToHomeButton
            onBackToHome={onBackToHome}
            uiLanguage={uiLanguage}
            hasUnsavedChanges={false}
            onBeforeNavigate={() => {
              if (audioElementRef.current) {
                audioElementRef.current.pause();
                audioElementRef.current.currentTime = 0;
              }
              setIsPlayingAudio(false);
            }}
          />
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="bg-red-50 border-2 border-red-300 text-red-800 rounded-2xl p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
          <div className="text-sm font-bold">{errorMessage}</div>
        </div>
      )}

      {/* Standalone Official MSP Lookup Filters */}
      <div className="space-y-4">
        <h3 className="text-sm sm:text-base font-black text-contrast">
          {getLoc('పంట మరియు సీజన్ ఎంపిక', 'Crop & Season Selection', 'फसल और सत्र चयन')}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5 rounded-2xl bg-cream-surface border-2 border-parrot/60">
          {/* 1. Hierarchical Crop Family Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-black text-contrast">
              {getLoc('పంట వర్గం', 'Crop Family', 'फसल वर्ग')}
            </label>
            <select
              value={selectedFamily}
              onChange={(e) => handleFamilyChange(e.target.value)}
              className="touch-target w-full px-3.5 py-2.5 rounded-xl border-2 border-parrot bg-white font-bold text-contrast text-sm"
              disabled={isLoadingCatalog}
            >
              {Object.values(CROP_FAMILIES).map((fam) => (
                <option key={fam.id} value={fam.id}>
                  {uiLanguage === 'hi'
                    ? fam.nameHi
                    : uiLanguage === 'en'
                    ? fam.nameEn
                    : fam.nameTe}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Dependent Variety Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-black text-contrast">
              {getLoc('రకం / వెరైటీ', 'Variety', 'किस्म / वैरायटी')}
            </label>
            <select
              value={selectedCropId}
              onChange={(e) => handleVarietyChange(e.target.value)}
              className="touch-target w-full px-3.5 py-2.5 rounded-xl border-2 border-parrot bg-white font-bold text-contrast text-sm"
              disabled={isLoadingCatalog}
            >
              {familyCrops.map((c) => (
                <option key={c.crop_id} value={c.crop_id}>
                  {getLocalizedVariety(c.variety, getLoc)}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Dependent Season Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-black text-contrast">
              {getLoc('మార్కెటింగ్ సీజన్', 'Marketing Season', 'विपणन सत्र')}
            </label>
            <select
              value={selectedSeason}
              onChange={(e) => {
                setSelectedSeason(e.target.value);
                setComparisonResult(null);
              }}
              className="touch-target w-full px-3.5 py-2.5 rounded-xl border-2 border-parrot bg-white font-bold text-contrast text-sm"
            >
              {availableSeasons.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Standalone Official MSP Benchmark Display Card */}
      {currentCrop && (
        <div id="msp-benchmark-card" className="p-5 rounded-2xl bg-action-light border-2 border-parrot shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-extrabold text-contrast-muted">
              {getLoc('ప్రభుత్వ అధికారిక కనీస మద్దతు ధర సూచిక', 'Official Government MSP Benchmark', 'आधिकारिक सरकारी न्यूनतम समर्थन मूल्य')}
            </span>
            {currentSeasonDetail && (
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-black uppercase ${
                currentSeasonDetail.status === 'CURRENTLY_APPLICABLE'
                  ? 'bg-action text-white'
                  : 'bg-amber-600 text-white'
              }`}>
                {currentSeasonDetail.status === 'CURRENTLY_APPLICABLE'
                  ? getLoc('ప్రస్తుత అమలులో ఉన్న సీజన్', 'Currently Applicable Season', 'वर्तमान लागू सत्र')
                  : getLoc('ప్రకటించిన భవిష్యత్ సీజన్', 'Announced Future Season', 'घोषित भविष्य सत्र')}
              </span>
            )}
          </div>

          {currentCrop.has_msp && currentSeasonDetail ? (
            <div className="space-y-2">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl sm:text-4xl font-black text-action">
                  ₹{Number(currentSeasonDetail.msp_inr_per_quintal).toLocaleString('en-IN')}
                </span>
                <span className="text-sm sm:text-base font-extrabold text-contrast">
                  {getLoc('/ క్వింటాల్', '/ Quintal', '/ क्विंटल')}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-contrast-muted font-medium">
                {uiLanguage === 'hi'
                  ? `${getLocalizedCropName(selectedFamily, 'hi')}${currentCrop.variety ? ` (${getLocalizedVariety(currentCrop.variety, getLoc)})` : ''}`
                  : uiLanguage === 'en'
                  ? currentCrop.canonical_name_en
                  : currentCrop.canonical_name_te}{' '}
                ({selectedSeason})
              </p>
              {currentSeasonDetail.source_url && (
                <div className="pt-2 flex items-center gap-2 text-xs">
                  <span className="font-bold text-contrast">PIB PRID {currentSeasonDetail.pib_release_id}</span>
                  {currentSeasonDetail.publication_date && (
                    <span className="text-contrast-muted">({currentSeasonDetail.publication_date})</span>
                  )}
                  <a
                    href={currentSeasonDetail.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-action hover:underline inline-flex items-center gap-1 ml-auto"
                  >
                    <span>{getLoc('PIB పోర్టల్‌లో చూడండి', 'View on PIB Portal', 'पीआईबी पोर्टल पर देखें')}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          ) : (
            <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 text-xs sm:text-sm font-bold">
              {getLoc(
                'ఈ పంటకు (ఉదా: మామిడి, మిరప, టమోటా) కేంద్ర ప్రభుత్వం కనీస మద్దతు ధర (MSP) నిర్ణయించలేదు. మార్కెట్ డిమాండ్ లేదా e-NAM ఆధారంగా లావాదేవీ జరుగుతుంది.',
                'Official MSP is not mandated by the Government of India for this commodity. Pricing is determined by market demand or e-NAM.',
                'इस फसल के लिए केंद्र सरकार द्वारा न्यूनतम समर्थन मूल्य (MSP) निर्धारित नहीं है। मूल्य निर्धारण बाज़ार मांग या ई-नाम पर आधारित होता है।'
              )}
            </div>
          )}
        </div>
      )}

      {/* Optional Mandi Price Comparison Section */}
      <div className="space-y-4 pt-2">
        <div>
          <h3 className="text-sm sm:text-base font-black text-contrast">
            {getLoc('మండి ధరతో సరిపోల్చండి (ఐచ్ఛికం)', 'Compare with your Mandi Rate (Optional)', 'मंडी भाव से तुलना करें (वैकल्पिक)')}
          </h3>
          <p className="text-xs text-contrast-muted">
            {getLoc(
              'మీరు పొందిన మండి రేటును నమోదు చేసి అధికారిక MSP రేటుతో సరిచూడండి.',
              'Enter your mandi rate to compare against the official MSP benchmark.',
              'आधिकारिक MSP दर से तुलना करने के लिए अपना मंडी भाव दर्ज करें।'
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5 rounded-2xl bg-cream-surface border-2 border-parrot/60">
          {/* Mandi Agreed Rate */}
          <div className="space-y-1.5">
            <label className="block text-xs font-black text-contrast">
              {getLoc('మండి రేటు (₹ / క్వింటాల్)', 'Mandi Rate (₹ / Quintal)', 'मंडी भाव (₹ / क्विंटल)')}
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-contrast-muted">₹</span>
              <input
                type="number"
                step="any"
                min="0"
                value={agreedRate}
                onChange={(e) => {
                  setAgreedRate(e.target.value);
                  setComparisonResult(null);
                }}
                placeholder={getLoc('ఉదా: 2400', 'e.g. 2400', 'उदा: 2400')}
                className="touch-target w-full pl-8 pr-3 py-2.5 rounded-xl border-2 border-parrot bg-white font-black text-contrast text-sm"
              />
            </div>
          </div>

          {/* Net Weight (Optional) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-black text-contrast">
              {getLoc('నికర బరువు (క్వింటాళ్లలో - ఐచ్ఛికం)', 'Net Weight (Quintals - Optional)', 'शुद्ध वजन (क्विंटल में - वैकल्पिक)')}
            </label>
            <input
              type="number"
              step="any"
              min="0"
              value={netWeight}
              onChange={(e) => {
                setNetWeight(e.target.value);
                setComparisonResult(null);
              }}
              placeholder={getLoc('ఉదా: 9.80', 'e.g. 9.80', 'उदा: 9.80')}
              className="touch-target w-full px-3.5 py-2.5 rounded-xl border-2 border-parrot bg-white font-black text-contrast text-sm"
            />
          </div>

          {/* Compare Button */}
          <div className="flex items-end">
            <button
              onClick={handleCompare}
              disabled={isComparing || !agreedRate.trim()}
              className="touch-target w-full py-2.5 px-4 rounded-xl bg-action hover:bg-action-hover text-white font-black text-sm flex items-center justify-center gap-2 border-2 border-parrot shadow-sm transition-all disabled:opacity-50"
            >
              {isComparing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-parrot" />
                  <span>{getLoc('పోలుస్తోంది...', 'Comparing...', 'तुलना हो रही है...')}</span>
                </>
              ) : (
                <>
                  <Scale className="w-4 h-4 text-parrot" />
                  <span>{getLoc('MSPతో సరిచూడండి', 'Compare with MSP', 'MSP से तुलना करें')}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Comparison Results Section */}
      {comparisonResult && (
        <div className="space-y-6 animate-fadeIn">

          {/* Main 3 Benchmark Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

            {/* 1. Official MSP Rate */}
            <div className="p-5 rounded-2xl bg-action-light border-2 border-parrot shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-sm font-bold text-contrast-muted">
                  {getLoc('అధికారిక MSP రేటు', 'Official MSP Benchmark', 'आधिकारिक MSP दर')}
                </span>
                {comparisonResult.season_status && (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    comparisonResult.season_status === 'CURRENTLY_APPLICABLE'
                      ? 'bg-action text-white'
                      : 'bg-amber-600 text-white'
                  }`}>
                    {comparisonResult.season_status === 'CURRENTLY_APPLICABLE'
                      ? getLoc('ప్రస్తుత సీజన్', 'Current Season', 'वर्तमान सत्र')
                      : getLoc('ప్రకటించిన సీజన్', 'Announced Season', 'घोषित सत्र')}
                  </span>
                )}
              </div>
              <div className="text-2xl sm:text-3xl font-black text-action mt-2">
                {comparisonResult.msp_benchmark_rate_per_quintal !== null
                  ? `₹${Number(comparisonResult.msp_benchmark_rate_per_quintal).toLocaleString('en-IN')}`
                  : 'N/A'}
              </div>
              <span className="text-xs font-semibold text-contrast-subtle mt-1">
                {comparisonResult.resolved_season || selectedSeason}
              </span>
            </div>

            {/* 2. Agreed Mandi Rate */}
            <div className="p-5 rounded-2xl bg-cream-surface border-2 border-parrot/60 shadow-sm flex flex-col justify-between">
              <span className="text-xs sm:text-sm font-bold text-contrast-muted">
                {getLoc('మీ మండి రేటు', 'Your Agreed Mandi Rate', 'आपका मंडी भाव')}
              </span>
              <div className="text-2xl sm:text-3xl font-black text-contrast mt-2">
                ₹{Number(comparisonResult.agreed_rate_per_quintal).toLocaleString('en-IN')}
              </div>
              <span className="text-xs font-semibold text-contrast-subtle mt-1">
                {getLoc('క్వింటాలుకు లభించిన రేటు', 'Rate received per quintal', 'प्रति क्विंटल प्राप्त दर')}
              </span>
            </div>

            {/* 3. Rate Difference per Quintal */}
            <div className={`p-5 rounded-2xl border-2 shadow-sm flex flex-col justify-between ${
              comparisonResult.is_below_msp
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-emerald-50 border-emerald-300 text-emerald-900'
            }`}>
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-sm font-bold">
                  {comparisonResult.is_below_msp
                    ? getLoc('MSP కంటే తక్కువ', 'Below Official MSP', 'MSP से कम')
                    : getLoc('MSP కంటే ఎక్కువ / సమానం', 'At or Above MSP', 'MSP के बराबर या अधिक')}
                </span>
                {comparisonResult.is_below_msp ? (
                  <TrendingDown className="w-5 h-5 text-amber-700" />
                ) : (
                  <TrendingUp className="w-5 h-5 text-emerald-700" />
                )}
              </div>
              <div className={`text-2xl sm:text-3xl font-black mt-2 ${
                comparisonResult.is_below_msp ? 'text-amber-800' : 'text-emerald-800'
              }`}>
                {comparisonResult.rate_difference_per_quintal !== null
                  ? `₹${Math.abs(Number(comparisonResult.rate_difference_per_quintal)).toLocaleString('en-IN')}`
                  : '—'}
              </div>
              <span className="text-xs font-semibold mt-1">
                {getLoc('క్వింటాలుకు తేడా', 'Difference per quintal', 'प्रति क्विंटल अंतर')}
                {netWeight.trim() && comparisonResult.value_difference_inr !== null && (
                  <> ({getLoc('మొత్తం తేడా', 'Total Difference', 'कुल अंतर')}: ₹{Math.abs(Number(comparisonResult.value_difference_inr)).toFixed(2)})</>
                )}
              </span>
            </div>

          </div>

          {/* Localized Plain Language Explanation & Audio Player */}
          <div className="p-5 rounded-2xl bg-action-light border-2 border-parrot text-contrast space-y-4">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-action flex-shrink-0 mt-0.5" />
              <div className="flex-1 space-y-1">
                <p className="text-sm sm:text-base font-black">
                  {uiLanguage === 'hi'
                    ? (comparisonResult.explanation_hindi || comparisonResult.explanation_english)
                    : (uiLanguage === 'en' ? comparisonResult.explanation_english : comparisonResult.explanation_telugu)}
                </p>
              </div>
            </div>

            {/* Audio Explanation Button (Natural Voice) */}
            <div className="pt-2 border-t border-parrot/40 flex flex-wrap items-center gap-3">
              <button
                onClick={handleToggleAudio}
                disabled={isLoadingAudio}
                className={`touch-target px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 border shadow-sm transition-all ${
                  isPlayingAudio
                    ? 'bg-red-50 hover:bg-red-100 text-red-800 border-red-300'
                    : 'bg-white hover:bg-action-light text-action border-parrot'
                }`}
              >
                {isLoadingAudio ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-action" />
                    <span>{getLoc('ఆడియో సిద్ధమవుతోంది...', 'Preparing Audio...', 'ऑडियो तैयार हो रहा है...')}</span>
                  </>
                ) : isPlayingAudio ? (
                  <>
                    <Square className="w-4 h-4 text-red-600 fill-current" />
                    <span>{getLoc('ఆపండి', 'Stop Audio', 'रोकें')}</span>
                  </>
                ) : isAudioCached ? (
                  <>
                    <RotateCcw className="w-4 h-4 text-action" />
                    <span>{getLoc('మళ్ళీ వినండి', 'Replay Explanation', 'फिर से सुनें')}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 text-action" />
                    <span>{getLoc('వివరణ వినండి', 'Listen to Explanation', 'विवरण सुनें')}</span>
                  </>
                )}
              </button>

              {audioError && (
                <span className="text-xs font-bold text-red-600">
                  {audioError}
                </span>
              )}
            </div>
          </div>

          {/* Official PIB Source Link */}
          {comparisonResult.source_url && (
            <div className="p-4 rounded-2xl bg-white border-2 border-parrot/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-contrast">
                  {getLoc('అధికారిక ఆధార ప్రచురణ:', 'Official Source Publication:', 'आधिकारिक स्रोत प्रकाशन:')}
                </span>
                <span className="font-mono text-action font-black">PIB PRID {comparisonResult.pib_release_id || '2269182'}</span>
                {comparisonResult.publication_date && (
                  <span className="text-contrast-muted">({comparisonResult.publication_date})</span>
                )}
              </div>
              <a
                href={comparisonResult.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-action hover:underline inline-flex items-center gap-1"
              >
                <span>{getLoc('PIB పోర్టల్‌లో చూడండి', 'View on PIB Portal', 'पीआईबी पोर्टल पर देखें')}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {/* Statutory Disclaimer Card */}
          <div className="p-4 rounded-2xl bg-cream-surface border border-parrot/30 text-xs text-contrast-subtle text-center italic space-y-1">
            <p>
              {getLoc(
                'గమనిక: అధికారిక కనీస మద్దతు ధర అనేది ప్రభుత్వ కొనుగోలు సూచిక మాత్రమే. ఇది ప్రతి ప్రైవేట్ వ్యాపారి తప్పనిసరిగా చెల్లించాల్సిన చట్టబద్ధమైన గ్యారంటీ ధర కాదు.',
                'Note: Official MSP benchmark is a statutory procurement indicator, not a guaranteed minimum amount owed by every private trader.',
                'नोट: आधिकारिक न्यूनतम समर्थन मूल्य (MSP) केवल सरकारी खरीद का एक संकेतक है, प्रत्येक निजी व्यापारी द्वारा देय अनिवार्य कानूनी गारंटीकृत मूल्य नहीं।'
              )}
            </p>
          </div>

        </div>
      )}
    </div>
  );
};
