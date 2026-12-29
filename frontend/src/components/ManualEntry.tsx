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
import { WeightUnit, ExtractedTransactionFields } from '../types/api';
import {
  MAJOR_CROPS,
  OTHER_CROPS,
  getLocalizedCropName,
  resolveCropFamilyId
} from '../data/cropFamilies';
import { BackToHomeButton } from './BackToHomeButton';

interface ManualEntryProps {
  t: TranslationDictionary;
  uiLanguage?: string;
  initialValues?: Partial<ExtractedTransactionFields>;
  onSubmit: (fields: ExtractedTransactionFields) => void;
  onCancel?: () => void;
  onBackToHome?: () => void;
}

export const ManualEntry: React.FC<ManualEntryProps> = ({
  t: _t,
  uiLanguage = 'te',
  initialValues,
  onSubmit,
  onCancel,
  onBackToHome,
}) => {
  const [viewMode, setViewMode] = useState<'guided' | 'full'>('guided');
  const [activeStep, setActiveStep] = useState<number>(1);

  // Form State (shared identically between guided & full mode)
  const initialResolved = resolveCropFamilyId(initialValues?.crop_name);
  const [selectedCropId, setSelectedCropId] = useState<string>(initialResolved.id);
  const [isOtherCrop, setIsOtherCrop] = useState<boolean>(initialResolved.isOther);
  const [customCropName, setCustomCropName] = useState<string>(initialResolved.customName);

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

  const getLoc = (teStr: string, enStr: string, hiStr?: string) => {
    if (uiLanguage === 'hi') return hiStr || enStr;
    if (uiLanguage === 'en') return enStr;
    return teStr;
  };

  // Sync crop if initialValues changes externally
  useEffect(() => {
    if (initialValues?.crop_name) {
      const res = resolveCropFamilyId(initialValues.crop_name);
      setSelectedCropId(res.id);
      setIsOtherCrop(res.isOther);
      setCustomCropName(res.customName);
    }
  }, [initialValues?.crop_name]);

  const effectiveCropName = isOtherCrop ? customCropName.trim() : getLocalizedCropName(selectedCropId, uiLanguage);

  // Step Validation
  const validateStep = (step: number): boolean => {
    setStepError(null);
    if (step === 1) {
      if (!effectiveCropName) {
        setStepError(getLoc('దయచేసి పంటను ఎంచుకోండి లేదా నమోదు చేయండి.', 'Please select or enter a crop name.', 'कृपया फसल का चयन करें या नाम दर्ज करें।'));
        return false;
      }
    }
    if (step === 2) {
      const gw = parseFloat(grossWeight);
      if (isNaN(gw) || gw <= 0) {
        setStepError(getLoc('దయచేసి సరైన మొత్తం బరువును నమోదు చేయండి (> 0).', 'Please enter a valid gross weight (> 0).', 'कृपया मान्य कुल वजन दर्ज करें (> 0)।'));
        return false;
      }
      if (grossWeightUnit === 'bag') {
        const kpb = parseFloat(kgPerBag);
        if (isNaN(kpb) || kpb <= 0) {
          setStepError(getLoc('బస్తా యూనిట్‌కు బస్తా బరువు (కిలోల్లో) తప్పనిసరి.', 'Bag weight in kg is mandatory when unit is bag.', 'बोरी इकाई के लिए बोरी का वजन (किलो में) अनिवार्य है।'));
          return false;
        }
      }
    }
    if (step === 3) {
      if (weightDeduction === '') {
        setStepError(
          getLoc(
            'తూకం కోత లేదా తరుగు నమోదు చేయండి. తరుగు లేకపోతే "తరుగు లేదు (0)" బటన్ నొక్కండి.',
            'Enter weight deduction. If none, click "No Deduction (0)".',
            'वजन कटौती दर्ज करें। यदि कोई कटौती नहीं है, तो "कटौती नहीं (0)" बटन दबाएं।'
          )
        );
        return false;
      }
      const wd = parseFloat(weightDeduction);
      if (isNaN(wd) || wd < 0) {
        setStepError(getLoc('తరుగు కోత 0 లేదా అంతకంటే ఎక్కువ ఉండాలి.', 'Weight deduction must be 0 or greater.', 'वजन कटौती 0 या अधिक होनी चाहिए।'));
        return false;
      }
      if (grossWeight) {
        const gw = parseFloat(grossWeight);
        if (!isNaN(gw) && gw > 0) {
          let gwInKg = gw;
          if (grossWeightUnit === 'quintal') gwInKg = gw * 100;
          else if (grossWeightUnit === 'metric_ton') gwInKg = gw * 1000;
          else if (grossWeightUnit === 'bag' && kgPerBag) gwInKg = gw * parseFloat(kgPerBag);

          let wdInKg = wd;
          if (weightDeductionUnit === 'quintal') wdInKg = wd * 100;
          else if (weightDeductionUnit === 'metric_ton') wdInKg = wd * 1000;

          if (wdInKg >= gwInKg) {
            setStepError(
              getLoc(
                'తూకం కోత మొత్తం బరువుకు సమానంగా లేదా అంతకంటే ఎక్కువగా ఉండకూడదు.',
                'Weight deduction cannot equal or exceed gross weight.',
                'वजन कटौती कुल वजन के बराबर या उससे अधिक नहीं हो सकती।'
              )
            );
            return false;
          }
        }
      }
    }
    if (step === 4) {
      const ar = parseFloat(agreedRate);
      if (isNaN(ar) || ar <= 0) {
        setStepError(getLoc('దయచేసి సరైన క్వింటాలు ధరను నమోదు చేయండి (> 0).', 'Please enter a valid agreed price (> 0).', 'कृपया मान्य क्विंटल दर दर्ज करें (> 0)।'));
        return false;
      }
    }
    if (step === 5) {
      if (additionalCharges === '') {
        setStepError(
          getLoc(
            'హమాలీ/ఖర్చులు నమోదు చేయండి. ఖర్చులు లేకపోతే "ఖర్చులు లేవు (₹0)" బటన్ నొక్కండి.',
            'Enter charges. If none, click "No Charges (₹0)".',
            'हम्माली/शुल्क दर्ज करें। यदि कोई नहीं है तो "कोई शुल्क नहीं (₹0)" पर क्लिक करें।'
          )
        );
        return false;
      }
      const ac = parseFloat(additionalCharges);
      if (isNaN(ac) || ac < 0) {
        setStepError(getLoc('హమాలీ ఖర్చులు 0 లేదా అంతకంటే ఎక్కువ ఉండాలి.', 'Charges must be 0 or greater.', 'शुल्क 0 या अधिक होना चाहिए।'));
        return false;
      }
    }
    if (step === 6) {
      if (receivedPayment === '') {
        setStepError(
          getLoc(
            'అందిన మొత్తం తప్పనిసరిగా నమోదు చేయాలి. ఏమీ అందకపోతే "ఏమీ అందలేదు (₹0)" బటన్ నొక్కండి.',
            'Received payment is mandatory. If none received, click "None Received (₹0)".',
            'प्राप्त भुगतान दर्ज करें। यदि कुछ नहीं मिला है तो "कुछ नहीं मिला (₹0)" पर क्लिक करें।'
          )
        );
        return false;
      }
      const rp = parseFloat(receivedPayment);
      if (isNaN(rp) || rp < 0) {
        setStepError(getLoc('అందిన మొత్తం సరైన సంఖ్య (>= 0) అయి ఉండాలి.', 'Received payment must be a valid number (>= 0).', 'प्राप्त राशि मान्य संख्या (>= 0) होनी चाहिए।'));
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
              {getLoc('వివరాలు నమోదు', 'Manual Transaction Entry', 'विवरण दर्ज करें')}
            </h2>
            <p className="text-xs sm:text-sm text-contrast-muted font-medium">
              {getLoc('ఖచ్చితమైన లావాదేవీల నమోదు', 'Precise step-by-step transaction details', 'सटीक चरण-दर-चरण लेन-देन विवरण')}
            </p>
          </div>
        </div>

        {/* Actions Area: View Mode Toggle & Standardized Back to Home Button */}
        <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end flex-wrap gap-2.5">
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
              <span>{getLoc('దశలవారీ', 'Guided Steps', 'चरणबद्ध')}</span>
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
              <span>{getLoc('పూర్తి ఫారమ్', 'Full Form', 'पूर्ण फॉर्म')}</span>
            </button>
          </div>

          {(onBackToHome || onCancel) && (
            <BackToHomeButton
              onBackToHome={onBackToHome || onCancel!}
              uiLanguage={uiLanguage}
              hasUnsavedChanges={
                grossWeight.trim() !== '' ||
                agreedRate.trim() !== '' ||
                receivedPayment.trim() !== '' ||
                weightDeduction.trim() !== '' ||
                additionalCharges.trim() !== ''
              }
              warningMessage={
                uiLanguage === 'te'
                  ? 'నమోదు చేసిన లావాదేవీ వివరాలు సేవ్ చేయబడవు. మీరు ఖచ్చితంగా హోమ్‌కి తిరిగి వెళ్లాలనుకుంటున్నారా?'
                  : uiLanguage === 'hi'
                  ? 'दर्ज किए गए लेन-देन विवरण सहेजे नहीं जाएंगे। क्या आप होम पर वापस जाना चाहते हैं?'
                  : 'Entered transaction details will not be saved. Are you sure you want to go back to Home?'
              }
            />
          )}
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
            <span>{getLoc('దశ', 'Step', 'चरण')} {activeStep} / 6: {
              activeStep === 1 ? getLoc('పంట ఎంపిక', 'Crop Selection', 'फसल चयन') :
              activeStep === 2 ? getLoc('మొత్తం బరువు', 'Gross Weight', 'कुल वजन') :
              activeStep === 3 ? getLoc('తూకం కోత / తరుగు', 'Tare Deduction', 'वजन कटौती') :
              activeStep === 4 ? getLoc('క్వింటాలు ధర', 'Agreed Rate', 'तय दर') :
              activeStep === 5 ? getLoc('హమాలీ చార్జీలు', 'Additional Charges', 'हम्माली शुल्क') :
              getLoc('అందిన మొత్తం', 'Received Amount', 'प्राप्त राशि')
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
              {getLoc('1. పంటను ఎంచుకోండి', '1. Select Crop', '1. फसल चुनें')} <span className="text-red-600">*</span>
            </label>

            {/* 4 Equal Photographic Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {MAJOR_CROPS.map((crop) => {
                const isSelected = !isOtherCrop && selectedCropId === crop.id;
                const localizedName = getLocalizedCropName(crop.id, uiLanguage);
                return (
                  <button
                    type="button"
                    key={crop.id}
                    onClick={() => {
                      setSelectedCropId(crop.id);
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
                      <img src={crop.image} alt={localizedName} className="w-full h-full object-cover" />
                    </div>
                    <span className="text-xs sm:text-sm font-black text-contrast">{localizedName}</span>
                  </button>
                );
              })}
            </div>

            {/* Complete Crop Catalogue Dropdown & Other Option */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-bold text-contrast-muted mb-1">
                  {getLoc('అధికారిక పంటల జాబితా', 'Official Crop Catalog', 'आधिकारिक फसल सूची')}
                </label>
                <select
                  value={isOtherCrop ? '__other__' : selectedCropId}
                  onChange={(e) => {
                    if (e.target.value === '__other__') {
                      setIsOtherCrop(true);
                    } else {
                      setIsOtherCrop(false);
                      setSelectedCropId(e.target.value);
                    }
                    setStepError(null);
                  }}
                  className="touch-target w-full px-4 py-3 rounded-xl border-2 border-parrot bg-white font-bold text-contrast"
                >
                  <optgroup label={getLoc('ప్రధాన పంటలు', 'Major Crops', 'प्रमुख फसलें')}>
                    {MAJOR_CROPS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {getLocalizedCropName(c.id, uiLanguage)}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={getLoc('ఇతర అధికారిక పంటలు', 'Other Official Crops', 'अन्य आधिकारिक फसलें')}>
                    {OTHER_CROPS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {getLocalizedCropName(c.id, uiLanguage)}
                      </option>
                    ))}
                  </optgroup>
                  <option value="__other__">{getLoc('ఇతర పంట / జాబితాలో లేదు', 'Other / Not Listed', 'अन्य फसल / सूची में नहीं')}</option>
                </select>
              </div>

              {isOtherCrop && (
                <div>
                  <label className="block text-xs font-bold text-contrast-muted mb-1">
                    {getLoc('పంట పేరు నమోదు చేయండి', 'Enter Custom Crop Name', 'फसल का नाम दर्ज करें')}
                  </label>
                  <input
                    type="text"
                    value={customCropName}
                    onChange={(e) => {
                      setCustomCropName(e.target.value);
                      setStepError(null);
                    }}
                    placeholder={getLoc('ఉదా: మిరప, పసుపు, నువ్వులు', 'e.g. Chilli, Turmeric, Sesame', 'उदा: मिर्च, हल्दी, तिल')}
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
              {getLoc('2. మొత్తం బరువు', '2. Gross Weight', '2. कुल वजन')} <span className="text-red-600">*</span>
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
                    {unit === 'quintal' ? getLoc('క్వింటాలు', 'quintal', 'क्विंटल') : unit === 'kg' ? getLoc('కిలో', 'kg', 'किलो') : unit === 'bag' ? getLoc('బస్తా', 'bag', 'बोरी') : getLoc('టన్ను', 'ton', 'टन')}
                  </button>
                ))}
              </div>
            </div>

            {/* If unit is 'bag', prompt kg_per_bag */}
            {grossWeightUnit === 'bag' && (
              <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl space-y-1.5">
                <label className="block text-xs font-black text-amber-900">
                  {getLoc('ఒక్కో బస్తా బరువు ఎంత?', 'What is the weight of each bag?', 'प्रत्येक बोरी का वजन कितना है?')} <span className="text-red-600">*</span>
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
                  <span className="text-xs font-bold text-amber-800">{getLoc('కిలోలు / బస్తా', 'kg / bag', 'किलो / बोरी')}</span>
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
                {getLoc('3. తూకం కోత / తరుగు', '3. Tare Deduction', '3. वजन कटौती')} <span className="text-red-600">*</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setWeightDeduction('0');
                  setStepError(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-action-light border border-parrot text-action font-extrabold text-xs hover:bg-action hover:text-white transition-all"
              >
                {getLoc('తరుగు లేదు (0)', 'Zero Deduction (0)', 'कोई कटौती नहीं (0)')}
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
                    {unit === 'kg' ? getLoc('కిలోలు', 'kg', 'किलो') : getLoc('క్వింటాళ్లు', 'quintal', 'क्विंटल')}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs text-contrast-muted font-medium">
              {getLoc('* తరుగు లేదా తేమ లేకపోతే ఖచ్చితంగా 0 అని నమోదు చేయండి లేదా బటన్ నొక్కండి.', '* If there is no deduction or moisture cut, enter 0 or tap the button.', '* यदि कोई कटौती या नमी की छूट नहीं है, तो 0 दर्ज करें या बटन दबाएं।')}
            </p>
          </div>
        )}

        {/* STEP 4: AGREED RATE */}
        {(viewMode === 'full' || activeStep === 4) && (
          <div className="p-5 border-2 border-parrot/60 rounded-2xl bg-cream-surface space-y-4">
            <label className="block text-base font-black text-contrast">
              {getLoc('4. అంగీకరించిన ధర', '4. Agreed Mandi Price', '4. तय मंडी भाव')} <span className="text-red-600">*</span>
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
                    {unit === 'quintal' ? getLoc('క్వింటాలుకు', 'per quintal', 'प्रति क्विंटल') : unit === 'kg' ? getLoc('కిలోకు', 'per kg', 'प्रति किलो') : unit === 'bag' ? getLoc('బస్తాకు', 'per bag', 'प्रति बोरी') : getLoc('టన్నుకు', 'per ton', 'प्रति टन')}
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
                {getLoc('5. హమాలీ / ఇతర చార్జీలు', '5. Additional Charges (Hamali)', '5. हम्माली / अन्य शुल्क')} <span className="text-red-600">*</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setAdditionalCharges('0');
                  setStepError(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-action-light border border-parrot text-action font-extrabold text-xs hover:bg-action hover:text-white transition-all"
              >
                {getLoc('ఖర్చులు లేవు (₹0)', 'Zero Charges (₹0)', 'कोई शुल्क नहीं (₹0)')}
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
              {getLoc('* హమాలీ, కాటా చార్జీలు ఏమీ లేకపోతే ₹0 అని నమోదు చేయండి.', '* If there are no hamali or weighing charges, enter ₹0.', '* यदि कोई हम्माली या तौल शुल्क नहीं है, तो ₹0 दर्ज करें।')}
            </p>
          </div>
        )}

        {/* STEP 6: RECEIVED PAYMENT */}
        {(viewMode === 'full' || activeStep === 6) && (
          <div className="p-5 border-2 border-parrot/60 rounded-2xl bg-cream-surface space-y-4">
            <div className="flex items-center justify-between">
              <label className="block text-base font-black text-contrast">
                {getLoc('6. అందిన మొత్తం', '6. Received Amount', '6. प्राप्त भुगतान')} <span className="text-red-600">*</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setReceivedPayment('0');
                  setStepError(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-action-light border border-parrot text-action font-extrabold text-xs hover:bg-action hover:text-white transition-all"
              >
                {getLoc('ఏమీ అందలేదు (₹0)', 'Zero Received (₹0)', 'कुछ नहीं मिला (₹0)')}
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
              {getLoc('* వ్యాపారి ఇప్పటివరకు చెల్లించిన మొత్తం తప్పనిసరి. ఏమీ ఇవ్వకపోతే ₹0 అని నమోదు చేయండి.', '* The amount paid by the trader so far is required. If unpaid, enter ₹0.', '* व्यापारी द्वारा अब तक भुगतान की गई राशि अनिवार्य है। यदि कुछ नहीं दिया गया, तो ₹0 दर्ज करें।')}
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
              <span>{getLoc('వెనుకకు', 'Back', 'पीछे')}</span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="touch-target px-6 py-3.5 rounded-2xl bg-action hover:bg-action-hover text-white font-black text-base sm:text-lg flex items-center gap-2 border-2 border-parrot shadow-md transition-all active:scale-95"
            >
              <span>{activeStep === 6 ? getLoc('సమీక్షకు వెళ్లండి', 'Go to Review', 'समीक्षा पर जाएं') : getLoc('తదుపరి', 'Next', 'आगे बढ़ें')}</span>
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
              <span>{getLoc('వివరాలను సమీక్షించండి', 'Review Details', 'विवरण की समीक्षा करें')}</span>
              <ArrowRight className="w-6 h-6" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
