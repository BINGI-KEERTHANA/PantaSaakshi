import React, { useState, useEffect } from 'react';
import { 
  ClipboardList, 
  ArrowLeft, 
  ArrowRight, 
  AlertCircle, 
  LayoutList, 
  ListOrdered
} from 'lucide-react';
import { TranslationDictionary } from '../types/localization';
import { WeightUnit, ExtractedTransactionFields, MSPCropDetail } from '../types/api';
import { api } from '../services/api';

import paddyImg from '../assets/paddy.webp';
import cottonImg from '../assets/cotton.webp';
import groundnutImg from '../assets/groundnut.webp';
import maizeImg from '../assets/maize.webp';

interface ManualEntryProps {
  t: TranslationDictionary;
  uiLanguage?: string;
  initialValues?: Partial<ExtractedTransactionFields>;
  onSubmit: (fields: ExtractedTransactionFields) => void;
  onCancel?: () => void;
}

const POPULAR_CROPS = [
  { id: 'paddy', nameTe: 'వరి (Paddy)', nameEn: 'Paddy', image: paddyImg },
  { id: 'cotton', nameTe: 'పత్తి (Cotton)', nameEn: 'Cotton', image: cottonImg },
  { id: 'groundnut', nameTe: 'వేరుశనగ (Groundnut)', nameEn: 'Groundnut', image: groundnutImg },
  { id: 'maize', nameTe: 'మొక్కజొన్న (Maize)', nameEn: 'Maize', image: maizeImg },
];

export const ManualEntry: React.FC<ManualEntryProps> = ({
  t: _t,
  uiLanguage = 'te',
  initialValues,
  onSubmit,
  onCancel: _onCancel,
}) => {
  const [viewMode, setViewMode] = useState<'guided' | 'full'>('guided');
  const [activeStep, setActiveStep] = useState<number>(1);

  // Form State (shared identically between guided & full mode)
  const [cropName, setCropName] = useState<string>(initialValues?.crop_name || 'వరి (Paddy)');
  const [isOtherCrop, setIsOtherCrop] = useState<boolean>(false);
  const [customCropName, setCustomCropName] = useState<string>('');
  
  const [grossWeight, setGrossWeight] = useState<string>(initialValues?.gross_weight?.toString() || '');
  const [grossWeightUnit, setGrossWeightUnit] = useState<WeightUnit>(initialValues?.gross_weight_unit || 'quintal');
  const [kgPerBag, setKgPerBag] = useState<string>(initialValues?.kg_per_bag?.toString() || '50');

  const [weightDeduction, setWeightDeduction] = useState<string>(
    initialValues?.weight_deduction !== undefined && initialValues?.weight_deduction !== null 
      ? initialValues.weight_deduction.toString() 
      : ''
  );
  const [weightDeductionUnit, setWeightDeductionUnit] = useState<WeightUnit>(initialValues?.weight_deduction_unit || 'kg');

  const [agreedRate, setAgreedRate] = useState<string>(initialValues?.agreed_rate?.toString() || '');
  const [rateUnit, setRateUnit] = useState<WeightUnit>(initialValues?.rate_unit || 'quintal');
  const [additionalCharges, setAdditionalCharges] = useState<string>(
    initialValues?.additional_charges !== undefined && initialValues?.additional_charges !== null
      ? initialValues.additional_charges.toString()
      : ''
  );

  const [receivedPayment, setReceivedPayment] = useState<string>(
    initialValues?.received_payment !== undefined && initialValues?.received_payment !== null
      ? initialValues.received_payment.toString()
      : ''
  );

  const [stepError, setStepError] = useState<string | null>(null);
  const [catalogueCrops, setCatalogueCrops] = useState<MSPCropDetail[]>([]);

  // Fetch all 34 notified crops for dropdown
  useEffect(() => {
    let mounted = true;
    api.getMspCatalogue()
      .then((cat) => {
        if (mounted && cat?.crops) {
          setCatalogueCrops(cat.crops);
        }
      })
      .catch((err) => console.warn('Could not load MSP catalogue for dropdown:', err));
    return () => { mounted = false; };
  }, []);

  const effectiveCropName = isOtherCrop ? customCropName.trim() : cropName;

  // Step Validation
  const validateStep = (step: number): boolean => {
    setStepError(null);
    if (step === 1) {
      if (!effectiveCropName) {
        setStepError(uiLanguage === 'te' ? 'దయచేసి పంటను ఎంచుకోండి లేదా నమోదు చేయండి.' : 'Please select or enter a crop name.');
        return false;
      }
    }
    if (step === 2) {
      const gw = parseFloat(grossWeight);
      if (isNaN(gw) || gw <= 0) {
        setStepError(uiLanguage === 'te' ? 'దయచేసి సరైన మొత్తం బరువును నమోదు చేయండి (> 0).' : 'Please enter a valid gross weight (> 0).');
        return false;
      }
      if (grossWeightUnit === 'bag') {
        const kpb = parseFloat(kgPerBag);
        if (isNaN(kpb) || kpb <= 0) {
          setStepError(uiLanguage === 'te' ? 'బస్తా యూనిట్‌కు బస్తా బరువు (కిలోల్లో) తప్పనిసరి.' : 'Bag weight in kg is mandatory when unit is bag.');
          return false;
        }
      }
    }
    if (step === 3) {
      if (weightDeduction === '') {
        setStepError(
          uiLanguage === 'te' 
            ? 'తూకం కోత లేదా తరుగు నమోదు చేయండి. తరుగు లేకపోతే "తరుగు లేదు (0)" బటన్ నొక్కండి.' 
            : 'Enter weight deduction. If none, click "No Deduction (0)".'
        );
        return false;
      }
      const wd = parseFloat(weightDeduction);
      if (isNaN(wd) || wd < 0) {
        setStepError(uiLanguage === 'te' ? 'తరుగు కోత 0 లేదా అంతకంటే ఎక్కువ ఉండాలి.' : 'Weight deduction must be 0 or greater.');
        return false;
      }
    }
    if (step === 4) {
      const ar = parseFloat(agreedRate);
      if (isNaN(ar) || ar <= 0) {
        setStepError(uiLanguage === 'te' ? 'దయచేసి సరైన క్వింటాలు ధరను నమోదు చేయండి (> 0).' : 'Please enter a valid agreed price (> 0).');
        return false;
      }
    }
    if (step === 5) {
      if (additionalCharges === '') {
        setStepError(
          uiLanguage === 'te'
            ? 'హమాలీ/ఖర్చులు నమోదు చేయండి. ఖర్చులు లేకపోతే "ఖర్చులు లేవు (₹0)" బటన్ నొక్కండి.'
            : 'Enter charges. If none, click "No Charges (₹0)".'
        );
        return false;
      }
      const ac = parseFloat(additionalCharges);
      if (isNaN(ac) || ac < 0) {
        setStepError(uiLanguage === 'te' ? 'హమాలీ ఖర్చులు 0 లేదా అంతకంటే ఎక్కువ ఉండాలి.' : 'Charges must be 0 or greater.');
        return false;
      }
    }
    if (step === 6) {
      if (receivedPayment === '') {
        setStepError(
          uiLanguage === 'te'
            ? 'అందిన మొత్తం తప్పనిసరిగా నమోదు చేయాలి. ఏమీ అందకపోతే "ఏమీ అందలేదు (₹0)" బటన్ నొక్కండి.'
            : 'Received payment is mandatory. If none received, click "None Received (₹0)".'
        );
        return false;
      }
      const rp = parseFloat(receivedPayment);
      if (isNaN(rp) || rp < 0) {
        setStepError(uiLanguage === 'te' ? 'అందిన మొత్తం సరైన సంఖ్య (>= 0) అయి ఉండాలి.' : 'Received payment must be a valid number (>= 0).');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (validateStep(activeStep)) {
      if (activeStep < 6) {
        setActiveStep(activeStep + 1);
      } else {
        handleFinalSubmit();
      }
    }
  };

  const handleBack = () => {
    setStepError(null);
    if (activeStep > 1) {
      setActiveStep(activeStep - 1);
    }
  };

  const handleFinalSubmit = () => {
    // Validate all steps
    for (let s = 1; s <= 6; s++) {
      if (!validateStep(s)) {
        setActiveStep(s);
        return;
      }
    }

    const payload: ExtractedTransactionFields = {
      crop_name: effectiveCropName,
      gross_weight: grossWeight,
      gross_weight_unit: grossWeightUnit,
      kg_per_bag: grossWeightUnit === 'bag' ? kgPerBag : null,
      weight_deduction: weightDeduction,
      weight_deduction_unit: weightDeductionUnit,
      agreed_rate: agreedRate,
      rate_unit: rateUnit,
      additional_charges: additionalCharges,
      received_payment: receivedPayment,
    };

    onSubmit(payload);
  };

  return (
    <div className="bg-white border-2 border-parrot rounded-3xl p-6 sm:p-8 shadow-farmer space-y-6 max-w-4xl mx-auto">
      {/* Header with Guided vs Full Form Mode Toggle */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b-2 border-parrot/20 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-action-light border-2 border-parrot rounded-2xl flex items-center justify-center text-action">
            <ClipboardList className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-contrast">
              {uiLanguage === 'te' ? 'వివరాలు నమోదు (Manual Entry)' : 'Manual Transaction Entry'}
            </h2>
            <p className="text-xs sm:text-sm text-contrast-muted font-medium">
              {uiLanguage === 'te' ? 'ఖచ్చితమైన లావాదేవీల నమోదు' : 'Precise step-by-step transaction details'}
            </p>
          </div>
        </div>

        {/* View Mode Toggle: Guided Steps vs Full Form */}
        <div className="inline-flex rounded-xl bg-action-light p-1 border-2 border-parrot">
          <button
            type="button"
            onClick={() => setViewMode('guided')}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-black flex items-center gap-1.5 transition-all ${
              viewMode === 'guided'
                ? 'bg-action text-white shadow-sm'
                : 'text-contrast-muted hover:text-contrast'
            }`}
          >
            <ListOrdered className="w-4 h-4" />
            <span>{uiLanguage === 'te' ? 'దశలవారీ (Guided)' : 'Guided Steps'}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('full')}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-black flex items-center gap-1.5 transition-all ${
              viewMode === 'full'
                ? 'bg-action text-white shadow-sm'
                : 'text-contrast-muted hover:text-contrast'
            }`}
          >
            <LayoutList className="w-4 h-4" />
            <span>{uiLanguage === 'te' ? 'పూర్తి ఫారమ్ (Full Form)' : 'Full Form'}</span>
          </button>
        </div>
      </div>

      {/* Step Error Alert */}
      {stepError && (
        <div className="bg-red-50 border-2 border-red-300 text-red-800 rounded-2xl p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
          <div className="text-sm font-bold">{stepError}</div>
        </div>
      )}

      {/* Guided Steps Progress Bar */}
      {viewMode === 'guided' && (
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-black text-contrast-muted">
            <span>దశ {activeStep} / 6: {
              activeStep === 1 ? 'పంట ఎంపిక' :
              activeStep === 2 ? 'మొత్తం బరువు' :
              activeStep === 3 ? 'తూకం కోత / తరుగు' :
              activeStep === 4 ? 'క్వింటాలు ధర' :
              activeStep === 5 ? 'హమాలీ చార్జీలు' : 'అందిన మొత్తం'
            }</span>
            <span>{Math.round((activeStep / 6) * 100)}%</span>
          </div>
          <div className="w-full bg-cream-surface border border-parrot/40 h-3 rounded-full overflow-hidden">
            <div 
              className="bg-action h-full transition-all duration-300 rounded-full"
              style={{ width: `${(activeStep / 6) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Form Content */}
      <div className="space-y-6">
        
        {/* STEP 1: CROP SELECTION */}
        {(viewMode === 'full' || activeStep === 1) && (
          <div className="p-5 border-2 border-parrot/60 rounded-2xl bg-cream-surface space-y-4">
            <label className="block text-base font-black text-contrast">
              1. పంటను ఎంచుకోండి (Crop Name) <span className="text-red-600">*</span>
            </label>

            {/* 4 Equal Photographic Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {POPULAR_CROPS.map((crop) => {
                const isSelected = !isOtherCrop && cropName === crop.nameTe;
                return (
                  <button
                    type="button"
                    key={crop.id}
                    onClick={() => {
                      setCropName(crop.nameTe);
                      setIsOtherCrop(false);
                      setStepError(null);
                    }}
                    className={`p-3 rounded-2xl border-2 flex flex-col items-center text-center transition-all touch-target ${
                      isSelected
                        ? 'border-action bg-action-light shadow-md scale-102 ring-2 ring-action'
                        : 'border-parrot/60 bg-white hover:border-parrot'
                    }`}
                  >
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden mb-2 bg-cream">
                      <img src={crop.image} alt={crop.nameTe} className="w-full h-full object-cover" />
                    </div>
                    <span className="text-xs sm:text-sm font-black text-contrast">{crop.nameTe}</span>
                  </button>
                );
              })}
            </div>

            {/* Complete Crop Catalogue Dropdown & Other Option */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-bold text-contrast-muted mb-1">
                  అధికారిక పంటల జాబితా (Full Catalog)
                </label>
                <select
                  value={isOtherCrop ? '__other__' : cropName}
                  onChange={(e) => {
                    if (e.target.value === '__other__') {
                      setIsOtherCrop(true);
                    } else {
                      setIsOtherCrop(false);
                      setCropName(e.target.value);
                    }
                  }}
                  className="touch-target w-full px-4 py-3 rounded-xl border-2 border-parrot bg-white font-bold text-contrast"
                >
                  <optgroup label="ప్రధాన పంటలు (Common)">
                    {POPULAR_CROPS.map((c) => (
                      <option key={c.id} value={c.nameTe}>{c.nameTe}</option>
                    ))}
                  </optgroup>
                  {catalogueCrops.length > 0 && (
                    <optgroup label="34 నోటిఫైడ్ పంటలు (MSP Catelogue)">
                      {catalogueCrops.map((c) => (
                        <option key={c.crop_id} value={`${c.canonical_name_te} (${c.canonical_name_en})`}>
                          {c.canonical_name_te} ({c.canonical_name_en})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <option value="__other__">ఇతర పంట / జాబితాలో లేదు (Other / Not Listed)</option>
                </select>
              </div>

              {isOtherCrop && (
                <div>
                  <label className="block text-xs font-bold text-contrast-muted mb-1">
                    పంట పేరు రాయండి (Custom Crop Name)
                  </label>
                  <input
                    type="text"
                    value={customCropName}
                    onChange={(e) => setCustomCropName(e.target.value)}
                    placeholder="ఉదా: మిరప, పసుపు, నువ్వులు"
                    className="touch-target w-full px-4 py-3 rounded-xl border-2 border-parrot bg-white font-bold text-contrast"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 2: GROSS WEIGHT */}
        {(viewMode === 'full' || activeStep === 2) && (
          <div className="p-5 border-2 border-parrot/60 rounded-2xl bg-cream-surface space-y-4">
            <label className="block text-base font-black text-contrast">
              2. మొత్తం బరువు (Gross Weight) <span className="text-red-600">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={grossWeight}
                  onChange={(e) => setGrossWeight(e.target.value)}
                  placeholder="ఉదా: 10"
                  className="touch-target w-full px-4 py-3.5 text-lg font-black rounded-xl border-2 border-parrot bg-white text-contrast"
                />
              </div>

              <div className="flex gap-2">
                {(['quintal', 'kg', 'bag', 'metric_ton'] as WeightUnit[]).map((unit) => (
                  <button
                    type="button"
                    key={unit}
                    onClick={() => setGrossWeightUnit(unit)}
                    className={`flex-1 touch-target px-2 py-3 rounded-xl border-2 font-black text-xs sm:text-sm ${
                      grossWeightUnit === unit
                        ? 'bg-action text-white border-action shadow-sm'
                        : 'bg-white text-contrast border-parrot/60 hover:bg-action-light'
                    }`}
                  >
                    {unit === 'quintal' ? 'క్వింటాలు' : unit === 'kg' ? 'కిలో' : unit === 'bag' ? 'బస్తా' : 'టన్ను'}
                  </button>
                ))}
              </div>
            </div>

            {/* If unit is 'bag', prompt kg_per_bag */}
            {grossWeightUnit === 'bag' && (
              <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl space-y-1.5">
                <label className="block text-xs font-black text-amber-900">
                  ఒక్కో బస్తా బరువు ఎంత? (kg per bag) <span className="text-red-600">*</span>
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    step="any"
                    min="1"
                    value={kgPerBag}
                    onChange={(e) => setKgPerBag(e.target.value)}
                    placeholder="50 లేదా 75"
                    className="touch-target w-32 px-3 py-2 text-base font-black rounded-lg border-2 border-amber-400 bg-white text-contrast"
                  />
                  <span className="text-xs font-bold text-amber-800">కిలోలు / బస్తా</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 3: DEDUCTION */}
        {(viewMode === 'full' || activeStep === 3) && (
          <div className="p-5 border-2 border-parrot/60 rounded-2xl bg-cream-surface space-y-4">
            <div className="flex items-center justify-between">
              <label className="block text-base font-black text-contrast">
                3. తూకం కోత / తరుగు (Tare Deduction) <span className="text-red-600">*</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setWeightDeduction('0');
                  setStepError(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-action-light border border-parrot text-action font-extrabold text-xs hover:bg-action hover:text-white transition-all"
              >
                తరుగు లేదు (0)
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={weightDeduction}
                  onChange={(e) => setWeightDeduction(e.target.value)}
                  placeholder="ఉదా: 20 లేదా 0"
                  className="touch-target w-full px-4 py-3.5 text-lg font-black rounded-xl border-2 border-parrot bg-white text-contrast"
                />
              </div>

              <div className="flex gap-2">
                {(['kg', 'quintal'] as WeightUnit[]).map((unit) => (
                  <button
                    type="button"
                    key={unit}
                    onClick={() => setWeightDeductionUnit(unit)}
                    className={`flex-1 touch-target px-2 py-3 rounded-xl border-2 font-black text-xs sm:text-sm ${
                      weightDeductionUnit === unit
                        ? 'bg-action text-white border-action shadow-sm'
                        : 'bg-white text-contrast border-parrot/60 hover:bg-action-light'
                    }`}
                  >
                    {unit === 'kg' ? 'కిలోలు (kg)' : 'క్వింటాళ్లు (quintal)'}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs text-contrast-muted font-medium">
              * తరుగు లేదా తేమ లేకపోతే ఖచ్చితంగా 0 అని నమోదు చేయండి లేదా బటన్ నొక్కండి.
            </p>
          </div>
        )}

        {/* STEP 4: AGREED RATE */}
        {(viewMode === 'full' || activeStep === 4) && (
          <div className="p-5 border-2 border-parrot/60 rounded-2xl bg-cream-surface space-y-4">
            <label className="block text-base font-black text-contrast">
              4. అంగీకరించిన ధర (Agreed Mandi Price) <span className="text-red-600">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-xl text-contrast-muted">₹</span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={agreedRate}
                  onChange={(e) => setAgreedRate(e.target.value)}
                  placeholder="ఉదా: 2400"
                  className="touch-target w-full pl-10 pr-4 py-3.5 text-lg font-black rounded-xl border-2 border-parrot bg-white text-contrast"
                />
              </div>

              {/* Price Unit Selector */}
              <div className="flex gap-1.5">
                {(['quintal', 'kg', 'bag', 'metric_ton'] as WeightUnit[]).map((unit) => (
                  <button
                    type="button"
                    key={unit}
                    onClick={() => setRateUnit(unit)}
                    className={`flex-1 touch-target px-1.5 py-2.5 rounded-xl border-2 font-black text-xs ${
                      rateUnit === unit
                        ? 'bg-action text-white border-action shadow-sm'
                        : 'bg-white text-contrast border-parrot/60 hover:bg-action-light'
                    }`}
                  >
                    {unit === 'quintal' ? 'క్వింటాలుకు' : unit === 'kg' ? 'కిలోకు' : unit === 'bag' ? 'బస్తాకు' : 'టన్నుకు'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 5: CHARGES */}
        {(viewMode === 'full' || activeStep === 5) && (
          <div className="p-5 border-2 border-parrot/60 rounded-2xl bg-cream-surface space-y-4">
            <div className="flex items-center justify-between">
              <label className="block text-base font-black text-contrast">
                5. హమాలీ / ఇతర చార్జీలు (Additional Charges) <span className="text-red-600">*</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setAdditionalCharges('0');
                  setStepError(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-action-light border border-parrot text-action font-extrabold text-xs hover:bg-action hover:text-white transition-all"
              >
                ఖర్చులు లేవు (₹0)
              </button>
            </div>

            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-xl text-contrast-muted">₹</span>
              <input
                type="number"
                step="any"
                min="0"
                value={additionalCharges}
                onChange={(e) => setAdditionalCharges(e.target.value)}
                placeholder="ఉదా: 200 లేదా 0"
                className="touch-target w-full pl-10 pr-4 py-3.5 text-lg font-black rounded-xl border-2 border-parrot bg-white text-contrast"
              />
            </div>
            <p className="text-xs text-contrast-muted font-medium">
              * హమాలీ, కాటా చార్జీలు ఏమీ లేకపోతే ₹0 అని నమోదు చేయండి.
            </p>
          </div>
        )}

        {/* STEP 6: RECEIVED PAYMENT */}
        {(viewMode === 'full' || activeStep === 6) && (
          <div className="p-5 border-2 border-parrot/60 rounded-2xl bg-cream-surface space-y-4">
            <div className="flex items-center justify-between">
              <label className="block text-base font-black text-contrast">
                6. అందిన మొత్తం (Received Amount) <span className="text-red-600">*</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setReceivedPayment('0');
                  setStepError(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-action-light border border-parrot text-action font-extrabold text-xs hover:bg-action hover:text-white transition-all"
              >
                ఏమీ అందలేదు (₹0)
              </button>
            </div>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-xl text-contrast-muted">₹</span>
              <input
                type="number"
                step="any"
                min="0"
                value={receivedPayment}
                onChange={(e) => setReceivedPayment(e.target.value)}
                placeholder="ఉదా: 22500 లేదా 0"
                className="touch-target w-full pl-10 pr-4 py-3.5 text-lg font-black rounded-xl border-2 border-parrot bg-white text-contrast"
              />
            </div>
            <p className="text-xs text-contrast-muted font-medium">
              * వ్యాపారి ఇప్పటివరకు చెల్లించిన మొత్తం తప్పనిసరి. ఏమీ ఇవ్వకపోతే ₹0 అని నమోదు చేయండి.
            </p>
          </div>
        )}

      </div>

      {/* Navigation Buttons: Large (>= 44px) Touch Targets */}
      <div className="flex items-center justify-between pt-4 border-t-2 border-parrot/20">
        {viewMode === 'guided' ? (
          <>
            <button
              type="button"
              onClick={handleBack}
              disabled={activeStep === 1}
              className="touch-target px-5 py-3 rounded-2xl border-2 border-parrot bg-white hover:bg-action-light text-contrast font-black text-sm sm:text-base flex items-center gap-2 disabled:opacity-40"
            >
              <ArrowLeft className="w-5 h-5 text-action" />
              <span>{uiLanguage === 'te' ? 'వెనుకకు (Back)' : 'Back'}</span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="touch-target px-6 py-3.5 rounded-2xl bg-action hover:bg-action-hover text-white font-black text-base sm:text-lg flex items-center gap-2 border-2 border-parrot shadow-md transition-all active:scale-95"
            >
              <span>{activeStep === 6 ? (uiLanguage === 'te' ? 'సమీక్షకు వెళ్లండి (Review)' : 'Go to Review') : (uiLanguage === 'te' ? 'తదుపరి (Next)' : 'Next')}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </>
        ) : (
          <div className="w-full flex justify-end">
            <button
              type="button"
              onClick={handleFinalSubmit}
              className="touch-target w-full sm:w-auto px-8 py-4 rounded-2xl bg-action hover:bg-action-hover text-white font-black text-lg flex items-center justify-center gap-3 border-2 border-parrot shadow-md transition-all active:scale-95"
            >
              <span>{uiLanguage === 'te' ? 'వివరాలను సమీక్షించండి (Review Details)' : 'Review Details'}</span>
              <ArrowRight className="w-6 h-6" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
