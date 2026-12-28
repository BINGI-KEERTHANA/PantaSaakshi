import React, { useState, useEffect } from 'react';
import { 
  Scale, 
  ArrowLeft, 
  ExternalLink, 
  AlertCircle, 
  Loader2, 
  Info,
  TrendingDown,
  TrendingUp
} from 'lucide-react';
import { TranslationDictionary } from '../types/localization';
import { MSPCropDetail, MSPComparisonResponse } from '../types/api';
import { api } from '../services/api';

interface MspPageProps {
  t: TranslationDictionary;
  uiLanguage?: string;
  prefillCrop?: string;
  prefillNetWeight?: string | number;
  prefillAgreedRate?: string | number;
  onBackToHome: () => void;
}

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
  const [_isLoadingCatalog, setIsLoadingCatalog] = useState<boolean>(true);

  // Form State
  const [selectedCropId, setSelectedCropId] = useState<string>('paddy');
  const [selectedVariety, setSelectedVariety] = useState<string>('Common');
  const [selectedSeason, setSelectedSeason] = useState<string>('KMS 2026-27');
  const [agreedRate, setAgreedRate] = useState<string>(prefillAgreedRate ? prefillAgreedRate.toString() : '2400');
  const [netWeight, setNetWeight] = useState<string>(prefillNetWeight ? prefillNetWeight.toString() : '9.80');

  // Result state
  const [comparisonResult, setComparisonResult] = useState<MSPComparisonResponse | null>(null);
  const [isComparing, setIsComparing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Load 34 MSP crops catalogue
  useEffect(() => {
    let mounted = true;
    setIsLoadingCatalog(true);
    api.getMspCatalogue()
      .then((cat) => {
        if (mounted && cat) {
          setCrops(cat.crops || []);
          setDatasetVersion(cat.dataset_version || 'v2026.12.1');
          setIsLoadingCatalog(false);

          // If prefilled crop was passed, find matching crop
          if (prefillCrop) {
            const lower = prefillCrop.toLowerCase();
            const found = cat.crops.find((c) => 
              c.crop_id.toLowerCase().includes(lower) || 
              c.canonical_name_en.toLowerCase().includes(lower) ||
              c.canonical_name_te.includes(prefillCrop)
            );
            if (found) {
              setSelectedCropId(found.crop_id);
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

  const uniqueCrops = Array.from(new Map(crops.map((c) => [c.crop_id, c])).values());
  const currentCrop = uniqueCrops.find((c) => c.crop_id === selectedCropId);

  // Available seasons for selected crop
  const availableSeasons = currentCrop?.seasons ? Object.keys(currentCrop.seasons) : ['KMS 2026-27'];

  // Handle MSP comparison
  const handleCompare = async () => {
    setErrorMessage(null);
    const ar = parseFloat(agreedRate);
    const nw = parseFloat(netWeight);

    if (isNaN(ar) || ar <= 0) {
      setErrorMessage(uiLanguage === 'te' ? 'దయచేసి సరైన మండి రేటును నమోదు చేయండి (> 0).' : 'Please enter a valid mandi rate (> 0).');
      return;
    }
    if (isNaN(nw) || nw <= 0) {
      setErrorMessage(uiLanguage === 'te' ? 'దయచేసి సరైన నికర బరువును నమోదు చేయండి (> 0).' : 'Please enter a valid net weight (> 0).');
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

  // Run initial comparison automatically once catalogue loads
  useEffect(() => {
    if (crops.length > 0 && !comparisonResult) {
      handleCompare();
    }
  }, [crops]);

  return (
    <div className="bg-white border-2 border-parrot rounded-3xl p-6 sm:p-8 shadow-farmer space-y-8 max-w-4xl mx-auto">
      {/* Title & Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b-2 border-parrot/20 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-action-light border-2 border-parrot rounded-2xl flex items-center justify-center text-action">
            <Scale className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-contrast">
              {uiLanguage === 'te' ? 'కనీస మద్దతు ధర (Official MSP Benchmark)' : 'Official MSP Benchmark'}
            </h2>
            <p className="text-xs sm:text-sm text-contrast-muted font-medium">
              కేంద్ర ప్రభుత్వ అధికారిక PIB విడుదలల డేటాసెట్ ({datasetVersion}) ఆధారంగా
            </p>
          </div>
        </div>

        <button
          onClick={onBackToHome}
          className="px-4 py-2 rounded-xl border border-parrot bg-cream-surface hover:bg-action-light text-contrast font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all"
        >
          <ArrowLeft className="w-4 h-4 text-action" />
          <span>{uiLanguage === 'te' ? 'హోమ్‌కు వెళ్ళండి (Home)' : 'Back to Home'}</span>
        </button>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="bg-red-50 border-2 border-red-300 text-red-800 rounded-2xl p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
          <div className="text-sm font-bold">{errorMessage}</div>
        </div>
      )}

      {/* Input Form for MSP Comparison */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-5 rounded-2xl bg-cream-surface border-2 border-parrot/60">
        
        {/* Crop Selector */}
        <div className="space-y-1.5">
          <label className="block text-xs font-black text-contrast">
            పంట ఎంపిక (Select Crop)
          </label>
          <select
            value={selectedCropId}
            onChange={(e) => {
              setSelectedCropId(e.target.value);
              setComparisonResult(null);
            }}
            className="touch-target w-full px-3.5 py-2.5 rounded-xl border-2 border-parrot bg-white font-bold text-contrast text-sm"
          >
            {uniqueCrops.map((c) => (
              <option key={c.crop_id} value={c.crop_id}>
                {c.canonical_name_te} ({c.canonical_name_en})
              </option>
            ))}
          </select>
        </div>

        {/* Variety Selector */}
        <div className="space-y-1.5">
          <label className="block text-xs font-black text-contrast">
            రకం / వెరైటీ (Variety)
          </label>
          <select
            value={selectedVariety}
            onChange={(e) => {
              setSelectedVariety(e.target.value);
              setComparisonResult(null);
            }}
            className="touch-target w-full px-3.5 py-2.5 rounded-xl border-2 border-parrot bg-white font-bold text-contrast text-sm"
          >
            <option value="Common">సాధారణ రకం (Common)</option>
            <option value="Grade A">గ్రేడ్-ఎ (Grade A)</option>
            <option value="Hybrid">హైబ్రిడ్ (Hybrid)</option>
            <option value="Maldandi">మాల్దండి (Maldandi)</option>
            <option value="Medium Staple">మీడియం స్టేపుల్ (Medium Staple)</option>
            <option value="Long Staple">లాంగ్ స్టేపుల్ (Long Staple)</option>
          </select>
        </div>

        {/* Season Selector */}
        <div className="space-y-1.5">
          <label className="block text-xs font-black text-contrast">
            మార్కెటింగ్ సీజన్ (Marketing Season)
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

        {/* Mandi Agreed Rate */}
        <div className="space-y-1.5">
          <label className="block text-xs font-black text-contrast">
            మండి రేటు (Mandi Rate ₹ / Quintal)
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-contrast-muted">₹</span>
            <input
              type="number"
              step="any"
              min="0"
              value={agreedRate}
              onChange={(e) => setAgreedRate(e.target.value)}
              placeholder="ఉదా: 2400"
              className="touch-target w-full pl-8 pr-3 py-2.5 rounded-xl border-2 border-parrot bg-white font-black text-contrast text-sm"
            />
          </div>
        </div>

        {/* Net Weight */}
        <div className="space-y-1.5">
          <label className="block text-xs font-black text-contrast">
            నికర బరువు (Net Weight in Quintals)
          </label>
          <input
            type="number"
            step="any"
            min="0"
            value={netWeight}
            onChange={(e) => setNetWeight(e.target.value)}
            placeholder="ఉదా: 9.80"
            className="touch-target w-full px-3.5 py-2.5 rounded-xl border-2 border-parrot bg-white font-black text-contrast text-sm"
          />
        </div>

        {/* Compare Button */}
        <div className="flex items-end">
          <button
            onClick={handleCompare}
            disabled={isComparing}
            className="touch-target w-full py-2.5 px-4 rounded-xl bg-action hover:bg-action-hover text-white font-black text-sm flex items-center justify-center gap-2 border-2 border-parrot shadow-sm transition-all disabled:opacity-50"
          >
            {isComparing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-parrot" />
                <span>పోలుస్తోంది...</span>
              </>
            ) : (
              <>
                <Scale className="w-4 h-4 text-parrot" />
                <span>సరిచూడండి (Compare)</span>
              </>
            )}
          </button>
        </div>

      </div>

      {/* Comparison Results Card */}
      {comparisonResult && (
        <div className="space-y-6">
          
          {/* Main 3 Benchmark Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            
            {/* 1. Official MSP Rate */}
            <div className="p-5 rounded-2xl bg-action-light border-2 border-parrot shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-sm font-bold text-contrast-muted">
                  {uiLanguage === 'te' ? 'అధికారిక MSP రేటు' : 'Official MSP Benchmark'}
                </span>
                {comparisonResult.season_status && (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    comparisonResult.season_status === 'CURRENTLY_APPLICABLE'
                      ? 'bg-action text-white'
                      : 'bg-amber-500 text-white'
                  }`}>
                    {comparisonResult.season_status === 'CURRENTLY_APPLICABLE' ? 'ప్రస్తుత సీజన్' : 'ప్రకటించిన సీజన్'}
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
                {uiLanguage === 'te' ? 'మీ మండి రేటు' : 'Your Agreed Mandi Rate'}
              </span>
              <div className="text-2xl sm:text-3xl font-black text-contrast mt-2">
                ₹{Number(comparisonResult.agreed_rate_per_quintal).toLocaleString('en-IN')}
              </div>
              <span className="text-xs font-semibold text-contrast-subtle mt-1">
                క్వింటాలుకు లభించిన రేటు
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
                    ? (uiLanguage === 'te' ? 'MSP కంటే తక్కువ' : 'Below Official MSP')
                    : (uiLanguage === 'te' ? 'MSP కంటే ఎక్కువ / సమానం' : 'At or Above MSP')}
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
                క్వింటాలుకు తేడా ({comparisonResult.value_difference_inr !== null ? `మొత్తం తేడా: ₹${Math.abs(Number(comparisonResult.value_difference_inr)).toFixed(2)}` : ''})
              </span>
            </div>

          </div>

          {/* Localized Plain Language Explanation */}
          <div className="p-5 rounded-2xl bg-action-light border-2 border-parrot text-contrast space-y-2">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-action flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm sm:text-base font-black">
                  {uiLanguage === 'te' ? comparisonResult.explanation_telugu : comparisonResult.explanation_english}
                </p>
                <p className="text-xs text-contrast-muted mt-1">
                  {uiLanguage === 'te' ? comparisonResult.explanation_english : comparisonResult.explanation_telugu}
                </p>
              </div>
            </div>
          </div>

          {/* Official PIB Source Link */}
          {comparisonResult.source_url && (
            <div className="p-4 rounded-2xl bg-white border-2 border-parrot/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-contrast">అధికారిక ఆధార ప్రచురణ:</span>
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
                <span>PIB పోర్టల్‌లో చూడండి</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {/* Statutory Disclaimer Card */}
          <div className="p-4 rounded-2xl bg-cream-surface border border-parrot/30 text-xs text-contrast-subtle text-center italic space-y-1">
            <p>{comparisonResult.statutory_disclaimer}</p>
          </div>

        </div>
      )}
    </div>
  );
};
