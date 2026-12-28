import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  AlertTriangle, 
  ArrowLeft, 
  ArrowRight, 
  HelpCircle,
  Loader2
} from 'lucide-react';
import { TranslationDictionary } from '../types/localization';
import { 
  WeightUnit, 
  ExtractedTransactionFields, 
  CalculationRequest, 
  CalculationResponse, 
  TransactionValidationResponse,
  ClarificationQuestion 
} from '../types/api';
import { api } from '../services/api';

interface TransactionReviewProps {
  t: TranslationDictionary;
  uiLanguage?: string;
  initialFields: ExtractedTransactionFields;
  clarificationQuestions?: ClarificationQuestion[];
  onBack: () => void;
  onVerified: (result: CalculationResponse, verifiedFields: CalculationRequest) => void;
}

export const TransactionReview: React.FC<TransactionReviewProps> = ({
  t: _t,
  uiLanguage = 'te',
  initialFields,
  clarificationQuestions = [],
  onBack,
  onVerified,
}) => {
  // Editable fields
  const [cropName, setCropName] = useState<string>(initialFields.crop_name || 'వరి (Paddy)');
  const [grossWeight, setGrossWeight] = useState<string>(initialFields.gross_weight?.toString() || '');
  const [grossWeightUnit, setGrossWeightUnit] = useState<WeightUnit>(initialFields.gross_weight_unit || 'quintal');
  const [kgPerBag, setKgPerBag] = useState<string>(initialFields.kg_per_bag?.toString() || '');

  const [weightDeduction, setWeightDeduction] = useState<string>(
    initialFields.weight_deduction !== undefined && initialFields.weight_deduction !== null
      ? initialFields.weight_deduction.toString()
      : ''
  );
  const [weightDeductionUnit, setWeightDeductionUnit] = useState<WeightUnit>(initialFields.weight_deduction_unit || 'kg');

  const [agreedRate, setAgreedRate] = useState<string>(initialFields.agreed_rate?.toString() || '');
  const [rateUnit, setRateUnit] = useState<WeightUnit>(initialFields.rate_unit || 'quintal');
  const [additionalCharges, setAdditionalCharges] = useState<string>(
    initialFields.additional_charges !== undefined && initialFields.additional_charges !== null
      ? initialFields.additional_charges.toString()
      : ''
  );
  const [receivedPayment, setReceivedPayment] = useState<string>(
    initialFields.received_payment !== undefined && initialFields.received_payment !== null
      ? initialFields.received_payment.toString()
      : ''
  );

  // Single Farmer Confirmation Gate Checkbox
  const [confirmedByFarmer, setConfirmedByFarmer] = useState<boolean>(false);
  
  // Validation state
  const [validationResponse, setValidationResponse] = useState<TransactionValidationResponse | null>(null);
  const [_isValidating, setIsValidating] = useState<boolean>(false);
  const [isCalculating, setIsCalculating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // INVARIANT: Modifying any field immediately resets the farmer confirmation checkbox!
  const resetConfirmationOnChange = () => {
    if (confirmedByFarmer) {
      setConfirmedByFarmer(false);
    }
  };

  // Run live validation whenever fields change
  useEffect(() => {
    let active = true;
    setIsValidating(true);
    setErrorMessage(null);

    const gwNum = parseFloat(grossWeight);
    const wdNum = weightDeduction !== '' ? parseFloat(weightDeduction) : null;
    const arNum = parseFloat(agreedRate);
    const acNum = additionalCharges !== '' ? parseFloat(additionalCharges) : null;
    const rpNum = receivedPayment !== '' ? parseFloat(receivedPayment) : null;
    const kpbNum = kgPerBag !== '' ? parseFloat(kgPerBag) : null;

    api.validateTransaction({
      crop_name: cropName || null,
      gross_weight: isNaN(gwNum) ? null : gwNum,
      gross_weight_unit: grossWeightUnit,
      kg_per_bag: isNaN(kpbNum!) ? null : kpbNum,
      weight_deduction: wdNum !== null && !isNaN(wdNum) ? wdNum : null,
      weight_deduction_unit: weightDeductionUnit,
      agreed_rate: isNaN(arNum) ? null : arNum,
      rate_unit: rateUnit,
      additional_charges: acNum !== null && !isNaN(acNum) ? acNum : null,
      received_payment: rpNum !== null && !isNaN(rpNum) ? rpNum : null,
      confirmed_by_farmer: confirmedByFarmer,
    })
      .then((res) => {
        if (active) {
          setValidationResponse(res);
          setIsValidating(false);
        }
      })
      .catch((err) => {
        if (active) {
          setIsValidating(false);
          console.warn('Validation error:', err);
        }
      });

    return () => {
      active = false;
    };
  }, [
    cropName,
    grossWeight,
    grossWeightUnit,
    kgPerBag,
    weightDeduction,
    weightDeductionUnit,
    agreedRate,
    additionalCharges,
    receivedPayment,
    confirmedByFarmer,
  ]);

  // Handle final verification calculation
  const handleVerify = async () => {
    setErrorMessage(null);

    if (!confirmedByFarmer) {
      setErrorMessage(
        uiLanguage === 'te'
          ? 'దయచేసి కింద ఉన్న "రైతు నిర్ధారణ" చెక్‌బాక్స్‌ను ఎంచుకోండి.'
          : 'Please select the "Farmer Confirmation" checkbox to proceed.'
      );
      return;
    }

    // Check mandatory fields
    if (!cropName.trim()) {
      setErrorMessage(uiLanguage === 'te' ? 'పంట పేరు తప్పనిసరి.' : 'Crop name is mandatory.');
      return;
    }

    const gw = parseFloat(grossWeight);
    if (isNaN(gw) || gw <= 0) {
      setErrorMessage(uiLanguage === 'te' ? 'మొత్తం బరువు తప్పనిసరి మరియు 0 కంటే ఎక్కువ ఉండాలి.' : 'Gross weight must be greater than 0.');
      return;
    }

    if (grossWeightUnit === 'bag') {
      const kpb = parseFloat(kgPerBag);
      if (isNaN(kpb) || kpb <= 0) {
        setErrorMessage(uiLanguage === 'te' ? 'బస్తా బరువు (kg per bag) తప్పనిసరి.' : 'Bag weight (kg per bag) is mandatory.');
        return;
      }
    }

    if (weightDeduction === '') {
      setErrorMessage(uiLanguage === 'te' ? 'తూకం కోత లేదా తరుగు తప్పనిసరి (తరుగు లేకపోతే 0).' : 'Deduction is mandatory (enter 0 if none).');
      return;
    }

    const ar = parseFloat(agreedRate);
    if (isNaN(ar) || ar <= 0) {
      setErrorMessage(uiLanguage === 'te' ? 'క్వింటాలు ధర తప్పనిసరి మరియు 0 కంటే ఎక్కువ ఉండాలి.' : 'Agreed price must be greater than 0.');
      return;
    }

    if (additionalCharges === '') {
      setErrorMessage(uiLanguage === 'te' ? 'హమాలీ ఖర్చులు తప్పనిసరి (ఖర్చులు లేకపోతే 0).' : 'Charges are mandatory (enter 0 if none).');
      return;
    }

    if (receivedPayment === '') {
      setErrorMessage(
        uiLanguage === 'te' 
          ? 'అందిన మొత్తం తప్పనిసరి. వ్యాపారి ఏమీ ఇవ్వకపోతే "ఏమీ అందలేదు (₹0)" నమోదు చేయండి.' 
          : 'Received payment is mandatory. If none received, enter "0".'
      );
      return;
    }

    const rp = parseFloat(receivedPayment);
    if (isNaN(rp) || rp < 0) {
      setErrorMessage(uiLanguage === 'te' ? 'అందిన మొత్తం సరైన సంఖ్య (>= 0) అయి ఉండాలి.' : 'Received payment must be >= 0.');
      return;
    }

    setIsCalculating(true);

    const calcRequest: CalculationRequest = {
      crop_name: cropName.trim(),
      gross_weight: gw,
      gross_weight_unit: grossWeightUnit,
      kg_per_bag: grossWeightUnit === 'bag' ? parseFloat(kgPerBag) : null,
      weight_deduction: parseFloat(weightDeduction),
      weight_deduction_unit: weightDeductionUnit,
      agreed_rate: ar,
      rate_unit: rateUnit,
      additional_charges: parseFloat(additionalCharges),
      received_payment: rp,
      confirmed_by_farmer: true,
    };

    try {
      const result = await api.verifyTransaction(calcRequest);
      setIsCalculating(false);
      onVerified(result, calcRequest);
    } catch (err: any) {
      setIsCalculating(false);
      console.error('Verification error:', err);
      setErrorMessage(
        err.message || 
        (uiLanguage === 'te' 
          ? 'చెల్లింపు లెక్కింపు విఫలమైంది. దయచేసి వివరాలను పరిశీలించండి.' 
          : 'Payment calculation failed. Please check your inputs.')
      );
    }
  };

  return (
    <div className="bg-white border-2 border-parrot rounded-3xl p-6 sm:p-8 shadow-farmer space-y-8 max-w-4xl mx-auto">
      {/* Title & Badge */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b-2 border-parrot/20 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-action-light border-2 border-parrot rounded-2xl flex items-center justify-center text-action">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-contrast">
              {uiLanguage === 'te' ? 'లావాదేవీ వివరాల సమీక్ష (Transaction Review)' : 'Transaction Review & Audit'}
            </h2>
            <p className="text-xs sm:text-sm text-contrast-muted font-medium">
              {uiLanguage === 'te'
                ? 'రైతు నిర్ధారించేవరకు ఏ లెక్కలూ ఖరారు కావు. అంకెలన్నీ సరిచూసుకోండి.'
                : 'No calculation is finalized without farmer confirmation. Verify all numbers.'}
            </p>
          </div>
        </div>

        <button
          onClick={onBack}
          className="px-4 py-2 rounded-xl border border-parrot bg-cream-surface hover:bg-action-light text-contrast font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all"
        >
          <ArrowLeft className="w-4 h-4 text-action" />
          <span>{uiLanguage === 'te' ? 'సవరించండి (Back)' : 'Back / Edit'}</span>
        </button>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="bg-red-50 border-2 border-red-300 text-red-800 rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
          <div className="text-sm font-bold">{errorMessage}</div>
        </div>
      )}

      {/* Missing Fields Warning Banner */}
      {validationResponse && validationResponse.missing_fields.length > 0 && (
        <div className="bg-amber-50 border-2 border-amber-300 text-amber-900 rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-600" />
          <div className="space-y-1 text-xs sm:text-sm">
            <span className="font-black block">
              {uiLanguage === 'te' ? 'అసంపూర్ణ లేదా అస్పష్ట వివరాలు:' : 'Incomplete or Missing Information:'}
            </span>
            <p>{validationResponse.missing_fields.join(', ')}</p>
            <p className="text-xs text-amber-800 font-medium">
              {uiLanguage === 'te'
                ? 'ఆర్కిటెక్చరల్ రూల్: ఇవి స్వయంచాలకంగా సున్నాగా మారవు. రైతు నమోదు చేసి నిర్ధారించాలి.'
                : 'Zero-Guessing Rule: These are never assumed as zero. Please enter or confirm them.'}
            </p>
          </div>
        </div>
      )}

      {/* Clarification Questions from Multimodal Model with Direct One-Click Resolution */}
      {clarificationQuestions.length > 0 && (
        <div className="bg-action-light border-2 border-parrot rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-action font-black text-sm sm:text-base">
            <HelpCircle className="w-5 h-5 text-action" />
            <span>{uiLanguage === 'te' ? 'అస్పష్ట వివరాల పరిష్కారం (Direct Resolution):' : 'Uncertainty Resolution:'}</span>
          </div>
          {clarificationQuestions.map((q, idx) => (
            <div key={idx} className="bg-white p-3.5 rounded-xl border border-parrot/40 space-y-2">
              <p className="text-xs sm:text-sm text-contrast font-medium">
                <span className="font-black text-action mr-1">{idx + 1}.</span>
                {uiLanguage === 'te' ? q.question_telugu : q.question_english}
              </p>
              {/* Quick Resolution Buttons */}
              <div className="flex flex-wrap gap-2 pt-1">
                {q.field === 'weight_deduction' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setWeightDeduction('20');
                        setWeightDeductionUnit('kg');
                        resetConfirmationOnChange();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-action-light hover:bg-action hover:text-white border border-parrot text-action font-black text-xs transition-all"
                    >
                      ✓ 20 కిలోల తరుగు (20 kg)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWeightDeduction('0');
                        resetConfirmationOnChange();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-cream hover:bg-action-light border border-parrot/60 text-contrast font-bold text-xs transition-all"
                    >
                      ✓ తరుగు లేదు (0)
                    </button>
                  </>
                )}
                {q.field === 'additional_charges' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setAdditionalCharges('200');
                        resetConfirmationOnChange();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-action-light hover:bg-action hover:text-white border border-parrot text-action font-black text-xs transition-all"
                    >
                      ✓ ₹200 చార్జీలు
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAdditionalCharges('0');
                        resetConfirmationOnChange();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-cream hover:bg-action-light border border-parrot/60 text-contrast font-bold text-xs transition-all"
                    >
                      ✓ ఖర్చులు లేవు (₹0)
                    </button>
                  </>
                )}
                {q.field === 'received_payment' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setReceivedPayment('22500');
                        resetConfirmationOnChange();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-action-light hover:bg-action hover:text-white border border-parrot text-action font-black text-xs transition-all"
                    >
                      ✓ ₹22,500 అందినది
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReceivedPayment('0');
                        resetConfirmationOnChange();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-cream hover:bg-action-light border border-parrot/60 text-contrast font-bold text-xs transition-all"
                    >
                      ✓ ఏమీ అందలేదు (₹0)
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Numerical Review Grid with Editable Inputs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        
        {/* Crop Name */}
        <div className="p-4 rounded-2xl bg-cream-surface border-2 border-parrot/60 space-y-2">
          <label className="block text-xs sm:text-sm font-black text-contrast">
            పంట పేరు (Crop Name) <span className="text-red-600">*</span>
          </label>
          <input
            type="text"
            value={cropName}
            onChange={(e) => {
              setCropName(e.target.value);
              resetConfirmationOnChange();
            }}
            className="touch-target w-full px-4 py-3 rounded-xl border-2 border-parrot bg-white font-black text-contrast text-base"
          />
        </div>

        {/* Gross Weight & Unit */}
        <div className="p-4 rounded-2xl bg-cream-surface border-2 border-parrot/60 space-y-2">
          <label className="block text-xs sm:text-sm font-black text-contrast">
            మొత్తం బరువు (Gross Weight) <span className="text-red-600">*</span>
          </label>
          <div className="flex gap-2">
            <input
              type="number"
              step="any"
              value={grossWeight}
              onChange={(e) => {
                setGrossWeight(e.target.value);
                resetConfirmationOnChange();
              }}
              placeholder="ఉదా: 10"
              className="touch-target flex-1 px-4 py-3 rounded-xl border-2 border-parrot bg-white font-black text-contrast text-base"
            />
            <select
              value={grossWeightUnit}
              onChange={(e) => {
                setGrossWeightUnit(e.target.value as WeightUnit);
                resetConfirmationOnChange();
              }}
              className="touch-target px-3 py-3 rounded-xl border-2 border-parrot bg-white font-black text-contrast text-sm"
            >
              <option value="quintal">క్వింటాలు</option>
              <option value="kg">కిలో</option>
              <option value="bag">బస్తా</option>
              <option value="metric_ton">టన్ను</option>
            </select>
          </div>
          {grossWeightUnit === 'bag' && (
            <div className="pt-2 flex items-center gap-2">
              <span className="text-xs font-bold text-contrast-muted">బస్తా బరువు:</span>
              <input
                type="number"
                step="any"
                value={kgPerBag}
                onChange={(e) => {
                  setKgPerBag(e.target.value);
                  resetConfirmationOnChange();
                }}
                placeholder="కిలోలు"
                className="w-24 px-2 py-1.5 rounded-lg border-2 border-parrot bg-white font-black text-xs"
              />
              <span className="text-xs font-bold text-contrast-muted">కిలోలు / బస్తా</span>
            </div>
          )}
        </div>

        {/* Tare Deduction & Unit */}
        <div className="p-4 rounded-2xl bg-cream-surface border-2 border-parrot/60 space-y-2">
          <div className="flex justify-between items-center">
            <label className="block text-xs sm:text-sm font-black text-contrast">
              తూకం కోత / తరుగు (Deduction) <span className="text-red-600">*</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setWeightDeduction('0');
                resetConfirmationOnChange();
              }}
              className="text-xs font-black text-action underline hover:text-action-hover"
            >
              తరుగు లేదు (0)
            </button>
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              step="any"
              value={weightDeduction}
              onChange={(e) => {
                setWeightDeduction(e.target.value);
                resetConfirmationOnChange();
              }}
              placeholder="ఉదా: 20 లేదా 0"
              className="touch-target flex-1 px-4 py-3 rounded-xl border-2 border-parrot bg-white font-black text-contrast text-base"
            />
            <select
              value={weightDeductionUnit}
              onChange={(e) => {
                setWeightDeductionUnit(e.target.value as WeightUnit);
                resetConfirmationOnChange();
              }}
              className="touch-target px-3 py-3 rounded-xl border-2 border-parrot bg-white font-black text-contrast text-sm"
            >
              <option value="kg">కిలోలు (kg)</option>
              <option value="quintal">క్వింటాళ్లు (quintal)</option>
            </select>
          </div>
        </div>

        {/* Agreed Rate & Price Unit */}
        <div className="p-4 rounded-2xl bg-cream-surface border-2 border-parrot/60 space-y-2">
          <label className="block text-xs sm:text-sm font-black text-contrast">
            ధర మరియు యూనిట్ (Agreed Mandi Price & Unit) <span className="text-red-600">*</span>
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-lg text-contrast-muted">₹</span>
              <input
                type="number"
                step="any"
                value={agreedRate}
                onChange={(e) => {
                  setAgreedRate(e.target.value);
                  resetConfirmationOnChange();
                }}
                placeholder="ఉదా: 2400"
                className="touch-target w-full pl-10 pr-4 py-3 rounded-xl border-2 border-parrot bg-white font-black text-contrast text-base"
              />
            </div>
            <select
              value={rateUnit}
              onChange={(e) => {
                setRateUnit(e.target.value as WeightUnit);
                resetConfirmationOnChange();
              }}
              className="touch-target px-3 py-3 rounded-xl border-2 border-parrot bg-white font-black text-contrast text-sm"
            >
              <option value="quintal">క్వింటాలుకు (per qtl)</option>
              <option value="kg">కిలోకు (per kg)</option>
              <option value="bag">బస్తాకు (per bag)</option>
              <option value="metric_ton">టన్నుకు (per ton)</option>
            </select>
          </div>
        </div>

        {/* Additional Monetary Charges */}
        <div className="p-4 rounded-2xl bg-cream-surface border-2 border-parrot/60 space-y-2">
          <div className="flex justify-between items-center">
            <label className="block text-xs sm:text-sm font-black text-contrast">
              హమాలీ / ఇతర చార్జీలు (Charges) <span className="text-red-600">*</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setAdditionalCharges('0');
                resetConfirmationOnChange();
              }}
              className="text-xs font-black text-action underline hover:text-action-hover"
            >
              ఖర్చులు లేవు (₹0)
            </button>
          </div>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-lg text-contrast-muted">₹</span>
            <input
              type="number"
              step="any"
              value={additionalCharges}
              onChange={(e) => {
                setAdditionalCharges(e.target.value);
                resetConfirmationOnChange();
              }}
              placeholder="ఉదా: 200 లేదా 0"
              className="touch-target w-full pl-10 pr-4 py-3 rounded-xl border-2 border-parrot bg-white font-black text-contrast text-base"
            />
          </div>
        </div>

        {/* Received Payment */}
        <div className="p-4 rounded-2xl bg-cream-surface border-2 border-parrot/60 space-y-2">
          <div className="flex justify-between items-center">
            <label className="block text-xs sm:text-sm font-black text-contrast">
              అందిన మొత్తం (Received Payment ₹) <span className="text-red-600">*</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setReceivedPayment('0');
                resetConfirmationOnChange();
              }}
              className="text-xs font-black text-action underline hover:text-action-hover"
            >
              ఏమీ అందలేదు (₹0)
            </button>
          </div>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-lg text-contrast-muted">₹</span>
            <input
              type="number"
              step="any"
              value={receivedPayment}
              onChange={(e) => {
                setReceivedPayment(e.target.value);
                resetConfirmationOnChange();
              }}
              placeholder="ఉదా: 22500 లేదా 0"
              className="touch-target w-full pl-10 pr-4 py-3 rounded-xl border-2 border-parrot bg-white font-black text-contrast text-base"
            />
          </div>
        </div>

      </div>

      {/* ========================================================================= */}
      {/* MANDATORY GUARDRAIL: SINGLE FARMER CONFIRMATION CHECKBOX                  */}
      {/* ========================================================================= */}
      <div className="bg-action-light border-3 border-parrot rounded-2xl p-5 sm:p-6 shadow-sm space-y-3">
        <label className="flex items-start gap-3.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={confirmedByFarmer}
            onChange={(e) => setConfirmedByFarmer(e.target.checked)}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-action border-2 border-parrot focus:ring-action mt-0.5 cursor-pointer accent-action"
          />
          <div className="space-y-1">
            <span className="text-base sm:text-lg font-black text-contrast block leading-snug">
              {uiLanguage === 'te'
                ? 'రైతు నిర్ధారణ: పై వివరాలు సరైనవని నేను ధృవీకరిస్తున్నాను'
                : 'Farmer Confirmation: I confirm these transaction details are accurate'}
            </span>
            <p className="text-xs sm:text-sm text-contrast-muted font-medium leading-relaxed">
              {uiLanguage === 'te'
                ? 'గమనిక: పై వివరాలలో ఏదైనా సంఖ్యను సవరిస్తే నిర్ధారణ రద్దవుతుంది. తిరిగి సరిచూసి చెక్ చేయాలి.'
                : 'Note: Editing any value above automatically resets this confirmation for financial safety.'}
            </p>
          </div>
        </label>
      </div>

      {/* Submit / Verification Button */}
      <div className="space-y-3 pt-4 border-t-2 border-parrot/20">
        {/* Block verification alert if confirmation checked but form has missing/unresolved fields */}
        {confirmedByFarmer && (!cropName.trim() || !grossWeight || parseFloat(grossWeight) <= 0 || weightDeduction === '' || !agreedRate || parseFloat(agreedRate) <= 0 || additionalCharges === '' || receivedPayment === '' || (validationResponse && validationResponse.missing_fields.length > 0)) && (
          <div className="bg-amber-50 border-2 border-amber-400 text-amber-900 rounded-2xl p-4 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 flex-shrink-0 text-amber-600" />
            <p className="text-xs sm:text-sm font-bold">
              {uiLanguage === 'te'
                ? 'రక్షణ హెచ్చరిక: అన్ని అవసరమైన వివరాలు (అందిన మొత్తంతో సహా) సరిగ్గా నమోదు చేసేవరకు తుది లెక్కలు ఖరారు కావు.'
                : 'Safety Guardrail: Calculation is blocked until all required fields (including received payment) are valid.'}
            </p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="touch-target w-full sm:w-auto px-6 py-3.5 rounded-2xl border-2 border-parrot bg-white hover:bg-action-light text-contrast font-black text-base flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-5 h-5 text-action" />
            <span>{uiLanguage === 'te' ? 'మారండి / వెనుకకు' : 'Back / Change'}</span>
          </button>

          <button
            type="button"
            onClick={handleVerify}
            disabled={
              !confirmedByFarmer || 
              isCalculating ||
              !cropName.trim() ||
              !grossWeight || parseFloat(grossWeight) <= 0 ||
              (grossWeightUnit === 'bag' && (!kgPerBag || parseFloat(kgPerBag) <= 0)) ||
              weightDeduction === '' || parseFloat(weightDeduction) < 0 ||
              !agreedRate || parseFloat(agreedRate) <= 0 ||
              additionalCharges === '' || parseFloat(additionalCharges) < 0 ||
              receivedPayment === '' || parseFloat(receivedPayment) < 0 ||
              Boolean(validationResponse && (validationResponse.missing_fields.length > 0 || validationResponse.validation_errors.length > 0))
            }
            className="touch-target w-full sm:w-auto px-8 py-4 rounded-2xl bg-action hover:bg-action-hover text-white font-black text-lg sm:text-xl flex items-center justify-center gap-3 border-2 border-parrot shadow-farmer transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isCalculating ? (
              <>
                <Loader2 className="w-6 h-6 animate-spin text-parrot" />
                <span>{uiLanguage === 'te' ? 'పైథాన్ డెసిమల్ గణన జరుగుతోంది...' : 'Computing with Decimal...'}</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-6 h-6 text-parrot" />
                <span>{uiLanguage === 'te' ? 'లెక్కించండి & ధృవీకరించండి (Verify)' : 'Verify Payment (Decimal)'}</span>
                <ArrowRight className="w-6 h-6" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
