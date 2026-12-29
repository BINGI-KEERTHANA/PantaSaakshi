import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  HelpCircle,
  Loader2,
  Mic,
  Square,
  CheckCircle2,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { TranslationDictionary } from '../types/localization';
import {
  WeightUnit,
  ExtractedTransactionFields,
  CalculationRequest,
  CalculationResponse,
  TransactionValidationResponse,
  ClarificationQuestion,
  MultimodalExtractionResponse
} from '../types/api';
import { api } from '../services/api';
import { BackToHomeButton } from './BackToHomeButton';
import { resolveCropFamilyId, getLocalizedCropName } from '../data/cropFamilies';
import { useAudioVisualizer } from '../hooks/useAudioVisualizer';

interface TransactionReviewProps {
  t: TranslationDictionary;
  uiLanguage?: string;
  initialFields: ExtractedTransactionFields;
  clarificationQuestions?: ClarificationQuestion[];
  onBack: () => void;
  onBackToHome?: () => void;
  onVerified: (result: CalculationResponse, verifiedFields: CalculationRequest) => void;
}

export const TransactionReview: React.FC<TransactionReviewProps> = ({
  t: _t,
  uiLanguage = 'te',
  initialFields,
  clarificationQuestions = [],
  onBack,
  onBackToHome,
  onVerified,
}) => {
  // Editable fields
  const [cropName, setCropName] = useState<string>(() => {
    if (!initialFields.crop_name) return getLocalizedCropName('paddy', uiLanguage);
    const resolved = resolveCropFamilyId(initialFields.crop_name);
    return resolved.isOther ? resolved.customName : getLocalizedCropName(resolved.id, uiLanguage);
  });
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

  // Voice-based missing details resolution (Phase 8H)
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [isVoiceProcessing, setIsVoiceProcessing] = useState<boolean>(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceClarificationResult, setVoiceClarificationResult] = useState<{
    transcript: string;
    resolvedFields: string[];
  } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<any>(null);

  // Real Web Audio visualizer for recording
  const { audioLevels, startVisualization, stopVisualization } = useAudioVisualizer(12);

  // Clean up recording stream and timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track: MediaStreamTrack) => track.stop());
        streamRef.current = null;
      }
      stopVisualization();
    };
  }, [stopVisualization]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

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
          : uiLanguage === 'hi'
          ? 'आगे बढ़ने के लिए कृपया नीचे "किसान पुष्टि" चेकबॉक्स चुनें।'
          : 'Please select the "Farmer Confirmation" checkbox to proceed.'
      );
      return;
    }

    // Check mandatory fields
    if (!cropName.trim()) {
      setErrorMessage(
        uiLanguage === 'te'
          ? 'పంట పేరు తప్పనిసరి.'
          : uiLanguage === 'hi'
          ? 'फसल का नाम अनिवार्य है।'
          : 'Crop name is mandatory.'
      );
      return;
    }

    const gw = parseFloat(grossWeight);
    if (isNaN(gw) || gw <= 0) {
      setErrorMessage(
        uiLanguage === 'te'
          ? 'మొత్తం బరువు తప్పనిసరి మరియు 0 కంటే ఎక్కువ ఉండాలి.'
          : uiLanguage === 'hi'
          ? 'कुल वजन अनिवार्य है और 0 से अधिक होना चाहिए।'
          : 'Gross weight must be greater than 0.'
      );
      return;
    }

    if (grossWeightUnit === 'bag') {
      const kpb = parseFloat(kgPerBag);
      if (isNaN(kpb) || kpb <= 0) {
        setErrorMessage(
          uiLanguage === 'te'
            ? 'బస్తా బరువు (kg per bag) తప్పనిసరి.'
            : uiLanguage === 'hi'
            ? 'बोरी का वजन (प्रति बोरी किलो) अनिवार्य है।'
            : 'Bag weight (kg per bag) is mandatory.'
        );
        return;
      }
    }

    if (weightDeduction === '') {
      setErrorMessage(
        uiLanguage === 'te'
          ? 'తూకం కోత లేదా తరుగు తప్పనిసరి (తరుగు లేకపోతే 0).'
          : uiLanguage === 'hi'
          ? 'वजन कटौती अनिवार्य है (यदि कोई नहीं है तो 0 दर्ज करें)।'
          : 'Deduction is mandatory (enter 0 if none).'
      );
      return;
    }

    const wd = parseFloat(weightDeduction);
    if (isNaN(wd) || wd < 0) {
      setErrorMessage(
        uiLanguage === 'te'
          ? 'తూకం కోత 0 లేదా అంతకంటే ఎక్కువ ఉండాలి.'
          : uiLanguage === 'hi'
          ? 'वजन कटौती 0 या अधिक होनी चाहिए।'
          : 'Weight deduction must be 0 or greater.'
      );
      return;
    }

    let gwInKg = gw;
    if (grossWeightUnit === 'quintal') gwInKg = gw * 100;
    else if (grossWeightUnit === 'metric_ton') gwInKg = gw * 1000;
    else if (grossWeightUnit === 'bag') {
      const kpb = parseFloat(kgPerBag);
      gwInKg = gw * kpb;
    }

    let wdInKg = wd;
    if (weightDeductionUnit === 'quintal') wdInKg = wd * 100;
    else if (weightDeductionUnit === 'metric_ton') wdInKg = wd * 1000;

    if (wdInKg >= gwInKg) {
      setErrorMessage(
        uiLanguage === 'te'
          ? 'తూకం కోత మొత్తం బరువుకు సమానంగా లేదా అంతకంటే ఎక్కువగా ఉండకూడదు.'
          : uiLanguage === 'hi'
          ? 'वजन कटौती कुल वजन के बराबर या उससे अधिक नहीं हो सकती।'
          : 'Weight deduction cannot equal or exceed gross weight.'
      );
      return;
    }

    const ar = parseFloat(agreedRate);
    if (isNaN(ar) || ar <= 0) {
      setErrorMessage(
        uiLanguage === 'te'
          ? 'క్వింటాలు ధర తప్పనిసరి మరియు 0 కంటే ఎక్కువ ఉండాలి.'
          : uiLanguage === 'hi'
          ? 'तय दर अनिवार्य है और 0 से अधिक होनी चाहिए।'
          : 'Agreed price must be greater than 0.'
      );
      return;
    }

    if (additionalCharges === '') {
      setErrorMessage(
        uiLanguage === 'te'
          ? 'హమాలీ ఖర్చులు తప్పనిసరి (ఖర్చులు లేకపోతే 0).'
          : uiLanguage === 'hi'
          ? 'हम्माली/खर्च अनिवार्य है (यदि कोई खर्च नहीं है तो 0 दर्ज करें)।'
          : 'Charges are mandatory (enter 0 if none).'
      );
      return;
    }

    if (receivedPayment === '') {
      setErrorMessage(
        uiLanguage === 'te'
          ? 'అందిన మొత్తం తప్పనిసరి. వ్యాపారి ఏమీ ఇవ్వకపోతే "ఏమీ అందలేదు (₹0)" నమోదు చేయండి.'
          : uiLanguage === 'hi'
          ? 'प्राप्त भुगतान अनिवार्य है। यदि कुछ भी नहीं मिला, तो "0" दर्ज करें।'
          : 'Received payment is mandatory. If none received, enter "0".'
      );
      return;
    }

    const rp = parseFloat(receivedPayment);
    if (isNaN(rp) || rp < 0) {
      setErrorMessage(
        uiLanguage === 'te'
          ? 'అందిన మొత్తం సరైన సంఖ్య (>= 0) అయి ఉండాలి.'
          : uiLanguage === 'hi'
          ? 'प्राप्त राशि मान्य संख्या (>= 0) होनी चाहिए।'
          : 'Received payment must be >= 0.'
      );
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
          : uiLanguage === 'hi'
          ? 'भुगतान गणना विफल रही। कृपया अपने इनपुट की जाँच करें।'
          : 'Payment calculation failed. Please check your inputs.')
      );
    }
  };

  const getLoc = (teStr: string, enStr: string, hiStr?: string) => {
    if (uiLanguage === 'te') return teStr;
    if (uiLanguage === 'hi') return hiStr || enStr;
    return enStr;
  };

  const getFieldDisplayName = (fieldStr: string) => {
    const clean = fieldStr.split(' ')[0].toLowerCase().trim();
    const map: Record<string, { te: string; en: string; hi: string }> = {
      crop_name: { te: 'పంట పేరు', en: 'Crop Name', hi: 'फसल का नाम' },
      gross_weight: { te: 'మొత్తం బరువు', en: 'Gross Weight', hi: 'कुल वजन' },
      weight_deduction: { te: 'తూకం కోత / తరుగు', en: 'Tare Deduction', hi: 'वजन कटौती' },
      agreed_rate: { te: 'అంగీకరించిన ధర', en: 'Agreed Price', hi: 'तय दर' },
      additional_charges: { te: 'హమాలీ / ఇతర చార్జీలు', en: 'Hamali & Other Charges', hi: 'हम्माली शुल्क' },
      received_payment: { te: 'అందిన మొత్తం', en: 'Received Payment', hi: 'प्राप्त भुगतान' },
      kg_per_bag: { te: 'బస్తా బరువు', en: 'Weight per Bag', hi: 'प्रति बोरी वजन' },
      rate_unit: { te: 'ధర యూనిట్', en: 'Rate Unit', hi: 'दर इकाई' },
      weight_deduction_unit: { te: 'తరుగు యూనిట్', en: 'Deduction Unit', hi: 'कटौती इकाई' },
      gross_weight_unit: { te: 'బరువు యూనిట్', en: 'Weight Unit', hi: 'वजन इकाई' },
    };
    if (map[clean]) {
      return uiLanguage === 'te' ? map[clean].te : (uiLanguage === 'hi' ? map[clean].hi : map[clean].en);
    }
    return fieldStr;
  };

  // Real-time tare deduction validation against gross weight
  const gwNum = parseFloat(grossWeight);
  const wdNum = weightDeduction !== '' ? parseFloat(weightDeduction) : null;
  let isDeductionInvalid = false;
  if (!isNaN(gwNum) && gwNum > 0 && wdNum !== null && !isNaN(wdNum)) {
    let gwKg = gwNum;
    if (grossWeightUnit === 'quintal') gwKg = gwNum * 100;
    else if (grossWeightUnit === 'metric_ton') gwKg = gwNum * 1000;
    else if (grossWeightUnit === 'bag') {
      const kpb = parseFloat(kgPerBag) || 0;
      gwKg = gwNum * kpb;
    }
    let wdKg = wdNum;
    if (weightDeductionUnit === 'quintal') wdKg = wdNum * 100;
    else if (weightDeductionUnit === 'metric_ton') wdKg = wdNum * 1000;

    if (wdKg >= gwKg) {
      isDeductionInvalid = true;
    }
  }

  // Filter resolved clarification questions
  const isFieldResolved = (field: string) => {
    if (field === 'weight_deduction') return weightDeduction !== '';
    if (field === 'additional_charges') return additionalCharges !== '';
    if (field === 'received_payment') return receivedPayment !== '';
    if (field === 'gross_weight') return grossWeight !== '';
    if (field === 'agreed_rate') return agreedRate !== '';
    if (field === 'crop_name') return cropName.trim() !== '';
    if (field === 'rate_unit') return Boolean(rateUnit);
    if (field === 'kg_per_bag') return kgPerBag.trim() !== '';
    return false;
  };
  const activeClarifications = clarificationQuestions.filter((q) => !isFieldResolved(q.field));

  // Determine if any required or clarification fields remain unresolved
  const hasUnresolvedFields =
    (validationResponse && validationResponse.missing_fields.length > 0) ||
    activeClarifications.length > 0 ||
    grossWeight.trim() === '' ||
    agreedRate.trim() === '' ||
    weightDeduction.trim() === '' ||
    additionalCharges.trim() === '' ||
    receivedPayment.trim() === '';

  // Start Voice Clarification Recording
  const handleStartVoiceClarification = async () => {
    setVoiceError(null);
    setVoiceClarificationResult(null);

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track: MediaStreamTrack) => track.stop());
        streamRef.current = null;
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }

      audioChunksRef.current = [];
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      startVisualization(stream);

      stream.getTracks().forEach((track) => {
        track.onended = () => {
          if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            mediaRecorderRef.current.stop();
          }
        };
      });

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
        ? 'audio/ogg;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/ogg')
        ? 'audio/ogg'
        : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onerror = (e) => {
        console.warn('Voice clarification MediaRecorder error:', e);
      };

      recorder.start(250);
      setIsRecording(true);
      setRecordingSeconds(0);

      const startTime = Date.now();
      timerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        setRecordingSeconds(elapsed);
        if (elapsed >= 60) {
          handleStopAndProcessVoiceClarification();
        }
      }, 1000);
    } catch (err: any) {
      console.warn('Microphone error in voice clarification:', err);
      setIsRecording(false);
      setVoiceError(
        getLoc(
          'మైక్రోఫోన్ అనుమతి లభించలేదు. దయచేసి బ్రౌజర్ అనుమతులను తనిఖీ చేయండి లేదా కింద ఉన్న ఫారమ్‌లో నమోదు చేయండి.',
          'Microphone permission not granted. Please check browser permissions or enter details manually below.',
          'माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ब्राउज़र अनुमतियों की जाँच करें या नीचे दिए गए फ़ॉर्म में मैन्युअल रूप से दर्ज करें।'
        )
      );
    }
  };

  // Stop & Process Voice Clarification
  const handleStopAndProcessVoiceClarification = () => {
    if (!mediaRecorderRef.current || !isRecording) return;

    stopVisualization();
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    const durationSec = recordingSeconds;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track: MediaStreamTrack) => track.stop());
      streamRef.current = null;
    }

    mediaRecorderRef.current.onstop = async () => {
      const type = mediaRecorderRef.current?.mimeType || 'audio/webm';
      const blob = new Blob(audioChunksRef.current, { type });
      setIsRecording(false);
      setRecordingSeconds(0);

      // Validate minimum duration
      if (durationSec < 1.5 || blob.size === 0) {
        setVoiceError(
          getLoc(
            'రికార్డింగ్ చాలా తక్కువగా ఉంది (కనీసం 2 సెకన్లు మాట్లాడండి). దయచేసి మైక్ నొక్కి మళ్ళీ స్పష్టంగా మాట్లాడండి.',
            'Recording too short (please speak for at least 2 seconds). Please tap the mic and try again.',
            'रिकॉर्डिंग बहुत छोटी है (कृपया कम से कम 2 सेकंड बोलें)। कृपया पुनः प्रयास करें।'
          )
        );
        return;
      }

      setIsVoiceProcessing(true);
      setVoiceError(null);

      try {
        const response: MultimodalExtractionResponse = await api.extractVoice(blob, uiLanguage);
        setIsVoiceProcessing(false);

        const ext = response.extracted_fields;
        const newlyResolved: string[] = [];

        // Populate ONLY unresolved/missing fields. Never overwrite existing resolved values!
        // 1. Crop Name
        if ((!cropName || cropName.trim() === '') && ext.crop_name) {
          setCropName(ext.crop_name);
          newlyResolved.push(getFieldDisplayName('crop_name'));
        }

        // 2. Gross Weight
        if ((!grossWeight || grossWeight.trim() === '') && ext.gross_weight !== null && ext.gross_weight !== undefined) {
          setGrossWeight(ext.gross_weight.toString());
          if (ext.gross_weight_unit) {
            setGrossWeightUnit(ext.gross_weight_unit);
          }
          if (ext.kg_per_bag) {
            setKgPerBag(ext.kg_per_bag.toString());
          }
          newlyResolved.push(getFieldDisplayName('gross_weight'));
        } else {
          // Allow clarifying ambiguous units even if numeric gross weight is already set
          if (ext.gross_weight_unit && ext.gross_weight_unit !== grossWeightUnit) {
            setGrossWeightUnit(ext.gross_weight_unit);
            newlyResolved.push(`${getFieldDisplayName('gross_weight')} (${uiLanguage === 'te' ? 'యూనిట్' : (uiLanguage === 'hi' ? 'इकाई' : 'Unit')}: ${ext.gross_weight_unit})`);
          }
          if (ext.kg_per_bag && (!kgPerBag || kgPerBag.trim() === '' || String(ext.kg_per_bag) !== kgPerBag)) {
            setKgPerBag(ext.kg_per_bag.toString());
            newlyResolved.push(`${getFieldDisplayName('kg_per_bag')} (${ext.kg_per_bag} kg)`);
          }
        }

        // 3. Weight Deduction (Tare)
        if (
          (!weightDeduction || weightDeduction.trim() === '') &&
          ext.weight_deduction !== null &&
          ext.weight_deduction !== undefined
        ) {
          setWeightDeduction(ext.weight_deduction.toString());
          if (ext.weight_deduction_unit) {
            setWeightDeductionUnit(ext.weight_deduction_unit);
          }
          newlyResolved.push(
            `${getFieldDisplayName('weight_deduction')} (${ext.weight_deduction} ${ext.weight_deduction_unit || weightDeductionUnit})`
          );
        } else if (weightDeduction && ext.weight_deduction_unit && ext.weight_deduction_unit !== weightDeductionUnit) {
          // Weight deduction numeric value already exists, but unit was clarified (e.g. kg vs quintal)
          setWeightDeductionUnit(ext.weight_deduction_unit);
          newlyResolved.push(`${getFieldDisplayName('weight_deduction')} (${uiLanguage === 'te' ? 'యూనిట్' : (uiLanguage === 'hi' ? 'इकाई' : 'Unit')}: ${ext.weight_deduction_unit})`);
        }

        // 4. Agreed Rate
        if ((!agreedRate || agreedRate.trim() === '') && ext.agreed_rate !== null && ext.agreed_rate !== undefined) {
          setAgreedRate(ext.agreed_rate.toString());
          if (ext.rate_unit) {
            setRateUnit(ext.rate_unit);
          }
          newlyResolved.push(getFieldDisplayName('agreed_rate'));
        } else if (agreedRate && ext.rate_unit && ext.rate_unit !== rateUnit) {
          // Agreed rate numeric value already exists, but rate unit was clarified (e.g. quintal vs bag)
          setRateUnit(ext.rate_unit);
          newlyResolved.push(`${getFieldDisplayName('agreed_rate')} (${uiLanguage === 'te' ? 'యూనిట్' : (uiLanguage === 'hi' ? 'इकाई' : 'Unit')}: ${ext.rate_unit})`);
        }

        // 5. Additional Charges (Hamali)
        if (
          (!additionalCharges || additionalCharges.trim() === '') &&
          ext.additional_charges !== null &&
          ext.additional_charges !== undefined
        ) {
          setAdditionalCharges(ext.additional_charges.toString());
          newlyResolved.push(`${getFieldDisplayName('additional_charges')} (₹${ext.additional_charges})`);
        }

        // 6. Received Payment
        if (
          (!receivedPayment || receivedPayment.trim() === '') &&
          ext.received_payment !== null &&
          ext.received_payment !== undefined
        ) {
          setReceivedPayment(ext.received_payment.toString());
          newlyResolved.push(`${getFieldDisplayName('received_payment')} (₹${ext.received_payment})`);
        }

        // INVARIANT: Reset farmer confirmation whenever fields are modified from voice
        resetConfirmationOnChange();

        if (newlyResolved.length > 0) {
          setVoiceClarificationResult({
            transcript: response.verbatim_transcript || '',
            resolvedFields: newlyResolved,
          });
        } else {
          setVoiceError(
            getLoc(
              'వాయిస్ నుండి అదనపు వివరాలు గుర్తించబడలేదు. దయచేసి స్పష్టంగా చెప్పండి లేదా కింద ఉన్న ఫారమ్‌లో నమోదు చేయండి.',
              'No missing fields could be identified from your speech. Please speak clearly or enter the details manually below.',
              'आपकी आवाज़ से कोई छूटे हुए विवरण नहीं पहचाने जा सके। कृपया स्पष्ट बोलें या नीचे मैन्युअल रूप से दर्ज करें।'
            )
          );
        }
      } catch (err: any) {
        setIsVoiceProcessing(false);
        console.warn('Voice extraction failed:', err);
        setVoiceError(
          err.message ||
          getLoc(
            'వాయిస్ విశ్లేషణ విఫలమైంది. దయచేసి మళ్ళీ మాట్లాడండి లేదా కింద ఉన్న ఫారమ్‌లో నమోదు చేయండి.',
            'Voice analysis failed. Please try speaking again or enter the details manually below.',
            'आवाज़ विश्लेषण विफल रहा। कृपया पुनः प्रयास करें या नीचे मैन्युअल रूप से दर्ज करें।'
          )
        );
      }
    };

    if (mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  // Cancel Voice Clarification
  const handleCancelVoiceClarification = () => {
    stopVisualization();
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track: MediaStreamTrack) => track.stop());
      streamRef.current = null;
    }
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    setRecordingSeconds(0);
    setIsVoiceProcessing(false);
    audioChunksRef.current = [];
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
              {getLoc('లావాదేవీ వివరాల సమీక్ష', 'Transaction Review & Audit', 'लेन-देन विवरण समीक्षा')}
            </h2>
            <p className="text-xs sm:text-sm text-contrast-muted font-medium">
              {getLoc(
                'రైతు నిర్ధారించేవరకు ఏ లెక్కలూ ఖరారు కావు. అంకెలన్నీ సరిచూసుకోండి.',
                'No calculation is finalized without farmer confirmation. Verify all numbers.',
                'किसान की पुष्टि के बिना कोई गणना अंतिम नहीं होती। सभी संख्याएँ जांचें।'
              )}
            </p>
          </div>
        </div>

        <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-2 flex-wrap">
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-2 rounded-xl border-2 border-parrot/60 bg-cream-surface hover:bg-action-light text-contrast font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all shadow-sm"
          >
            <ArrowLeft className="w-4 h-4 text-action" />
            <span>{getLoc('సవరించండి', 'Edit Details', 'संशोधित करें')}</span>
          </button>

          {onBackToHome && (
            <BackToHomeButton
              onBackToHome={onBackToHome}
              uiLanguage={uiLanguage}
              hasUnsavedChanges={true}
              warningMessage={
                uiLanguage === 'te'
                  ? 'సమీక్షిస్తున్న లావాదేవీ వివరాలు నిలిపివేయబడతాయి. మీరు ఖచ్చితంగా హోమ్‌కి తిరిగి వెళ్లాలనుకుంటున్నారా?'
                  : uiLanguage === 'hi'
                  ? 'समीक्षाधीन लेन-देन विवरण रद्द कर दिए जाएंगे। क्या आप होम पर वापस जाना चाहते हैं?'
                  : 'Current transaction review will be discarded. Are you sure you want to go back to Home?'
              }
            />
          )}
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="bg-red-50 border-2 border-red-300 text-red-800 rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
          <div className="text-sm font-bold">{errorMessage}</div>
        </div>
      )}

      {/* Voice-Based Missing Field Resolution (Phase 8H) */}
      {hasUnresolvedFields && (
        <div className="bg-gradient-to-br from-action/5 via-action-light/40 to-parrot/10 border-2 border-parrot rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-action text-white flex items-center justify-center shadow-sm flex-shrink-0">
                <Mic className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-sm sm:text-base text-contrast leading-tight">
                  {getLoc('వాయిస్ ద్వారా అస్పష్ట వివరాలు చెప్పండి', 'Answer Missing Details by Voice', 'आवाज़ द्वारा छूटे हुए विवरण बताएं')}
                </h3>
                <p className="text-xs text-contrast-muted font-medium mt-0.5">
                  {getLoc(
                    'ఒకేసారి మాట్లాడి తరుగు, హమాలీ లేదా అందిన డబ్బులను నమోదు చేయవచ్చు. ఇప్పటికే ఉన్న సరైన వివరాలు మారవు.',
                    'Speak tare, hamali, or payment details in one recording. Existing resolved values will never be overwritten.',
                    'एक ही बार बोलकर कटौती, हमाली या प्राप्त भुगतान दर्ज कर सकते हैं। पहले से दर्ज सही मान नहीं बदलेंगे।'
                  )}
                </p>
              </div>
            </div>

            {/* Launch / Re-record button */}
            {!isRecording && !isVoiceProcessing && (
              <button
                type="button"
                onClick={handleStartVoiceClarification}
                className="touch-target px-4 py-2.5 rounded-xl bg-action hover:bg-action-hover text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 border-2 border-parrot/60 self-start sm:self-auto flex-shrink-0"
              >
                <Mic className="w-4 h-4 text-parrot" />
                <span>
                  {voiceClarificationResult
                    ? getLoc('మరో వివరాలు చెప్పండి', 'Speak More Details', 'अन्य विवरण बोलें')
                    : getLoc('వాయిస్ ద్వారా చెప్పండి', 'Answer by Voice', 'आवाज़ से बताएं')}
                </span>
              </button>
            )}
          </div>

          {/* Active Voice Recording Bar */}
          {isRecording && (
            <div className="p-4 bg-red-50 border-2 border-red-300 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3 animate-fade-in">
              <div className="flex items-center gap-3">
                <div className="w-3.5 h-3.5 rounded-full bg-red-600 animate-ping" />
                <span className="text-sm font-black text-red-800 font-mono">
                  {formatTime(recordingSeconds)}
                </span>
                {/* Audio visualizer levels */}
                <div className="flex items-center gap-1 h-6">
                  {audioLevels.map((h, i) => (
                    <div
                      key={i}
                      className="w-1 bg-red-600 rounded-full transition-all duration-75"
                      style={{ height: `${Math.max(4, h / 2)}px` }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={handleCancelVoiceClarification}
                  className="px-3 py-2 rounded-xl border border-gray-300 bg-white text-contrast text-xs font-bold hover:bg-gray-100 transition-all"
                >
                  {getLoc('రద్దు', 'Cancel', 'रद्द करें')}
                </button>
                <button
                  type="button"
                  onClick={handleStopAndProcessVoiceClarification}
                  className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-black hover:bg-red-700 flex items-center gap-1.5 shadow-sm transition-all active:scale-95"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>{getLoc('పూర్తయింది - వివరాలు పూరించండి', 'Stop & Populate', 'हो गया - विवरण भरें')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Processing State */}
          {isVoiceProcessing && (
            <div className="p-4 bg-white border border-parrot rounded-xl flex items-center gap-2.5 text-action text-xs sm:text-sm font-bold animate-pulse">
              <Loader2 className="w-4 h-4 animate-spin text-parrot flex-shrink-0" />
              <span>
                {getLoc(
                  '🎤 మాటలను విశ్లేషిస్తోంది... అస్పష్ట వివరాలను పూరిస్తోంది...',
                  '🎤 Analyzing voice response and populating missing fields...',
                  '🎤 आवाज़ का विश्लेषण किया जा रहा है और छूटे हुए विवरण भरे जा रहे हैं...'
                )}
              </span>
            </div>
          )}

          {/* Voice Error Alert with Retry */}
          {voiceError && (
            <div className="p-3 bg-red-50 border border-red-300 rounded-xl text-red-800 text-xs sm:text-sm font-bold flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                <span>{voiceError}</span>
              </div>
              <button
                type="button"
                onClick={handleStartVoiceClarification}
                className="px-2.5 py-1 bg-red-100 hover:bg-red-200 text-red-800 rounded-lg text-xs font-black flex items-center gap-1 transition-all flex-shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{getLoc('మళ్ళీ మాట్లాడండి', 'Retry', 'पुनः प्रयास करें')}</span>
              </button>
            </div>
          )}

          {/* Voice Success Resolution Card */}
          {voiceClarificationResult && (
            <div className="p-3.5 bg-white border border-emerald-300 rounded-xl space-y-2 text-xs sm:text-sm">
              <div className="flex items-center gap-2 text-emerald-800 font-black">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>
                  {getLoc(
                    'వాయిస్ నుండి విజయవంతంగా పూరించబడినవి:',
                    'Successfully Populated from Voice:',
                    'आवाज़ से सफलतापूर्वक भरे गए विवरण:'
                  )}
                </span>
              </div>
              <p className="font-bold text-contrast pl-6">
                {voiceClarificationResult.resolvedFields.join(', ')}
              </p>
              {voiceClarificationResult.transcript && (
                <div className="bg-cream-surface p-2.5 rounded-lg border border-parrot/30 text-contrast-muted text-xs italic">
                  "{voiceClarificationResult.transcript}"
                </div>
              )}
              <p className="text-[11px] text-contrast-subtle font-medium pl-6">
                {getLoc(
                  'గమనిక: అంకెలన్నీ సరిచూసుకున్న తర్వాతే లెక్కల కోసం కింద ఉన్న చెక్‌బాక్స్‌ను ఎంచుకోండి.',
                  'Note: Please review the numbers below before checking the confirmation box.',
                  'नोट: कृपया नीचे दी गई संख्याओं की समीक्षा करने के बाद ही पुष्टि चेकबॉक्स चुनें।'
                )}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Missing Fields Warning Banner */}
      {validationResponse && validationResponse.missing_fields.length > 0 && (
        <div className="bg-amber-50 border-2 border-amber-300 text-amber-900 rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-600" />
          <div className="space-y-1 text-xs sm:text-sm">
            <span className="font-black block">
              {uiLanguage === 'te' ? 'అసంపూర్ణ లేదా అస్పష్ట వివరాలు:' : uiLanguage === 'hi' ? 'अपूर्ण या अस्पष्ट विवरण:' : 'Incomplete or Missing Information:'}
            </span>
            <p>{validationResponse.missing_fields.map(getFieldDisplayName).join(', ')}</p>
            <p className="text-xs text-amber-800 font-medium">
              {uiLanguage === 'te'
                ? 'రక్షణ నిబంధన: ఇవి స్వయంచాలకంగా సున్నాగా మారవు. రైతు నమోదు చేసి నిర్ధారించాలి.'
                : uiLanguage === 'hi'
                ? 'सुरक्षा नियम: ये स्वतः शून्य नहीं माने जाते। कृपया इन्हें दर्ज या पुष्टि करें।'
                : 'Safety Guardrail: These are never assumed as zero. Please enter or confirm them.'}
            </p>
          </div>
        </div>
      )}

      {/* Invalid Deduction Warning Banner */}
      {isDeductionInvalid && (
        <div className="bg-red-50 border-2 border-red-400 text-red-900 rounded-2xl p-4 flex items-start gap-3 shadow-sm animate-pulse">
          <AlertTriangle className="w-6 h-6 flex-shrink-0 mt-0.5 text-red-600" />
          <div className="text-xs sm:text-sm font-bold space-y-1">
            <span className="font-black text-red-800 block text-sm sm:text-base">
              {getLoc(
                'హెచ్చరిక: చెల్లని తూకం కోత / తరుగు',
                'Warning: Invalid Tare Deduction',
                'चेतावनी: अमान्य वजन कटौती'
              )}
            </span>
            <p>
              {getLoc(
                'తూకం కోత మొత్తం బరువుకు సమానంగా లేదా అంతకంటే ఎక్కువగా ఉండకూడదు. లెక్కల ధృవీకరణ నిలిపివేయబడింది.',
                'Weight deduction cannot equal or exceed gross weight. Verification is disabled until corrected.',
                'वजन कटौती कुल वजन के बराबर या अधिक नहीं हो सकती। सही करने तक सत्यापन अक्षम है।'
              )}
            </p>
          </div>
        </div>
      )}

      {/* Clarification Questions from Multimodal Model with Direct Resolution */}
      {activeClarifications.length > 0 && (
        <div className="bg-action-light border-2 border-parrot rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-action font-black text-sm sm:text-base">
            <HelpCircle className="w-5 h-5 text-action" />
            <span>{uiLanguage === 'te' ? 'అస్పష్ట వివరాల పరిష్కారం:' : (uiLanguage === 'hi' ? 'अस्पष्ट विवरण समाधान:' : 'Uncertainty Resolution:')}</span>
          </div>
          {activeClarifications.map((q, idx) => (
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
                      ✓ {getLoc('20 కిలోల తరుగు', '20 kg deduction', '20 किलो कटौती')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWeightDeduction('0');
                        resetConfirmationOnChange();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-cream hover:bg-action-light border border-parrot/60 text-contrast font-bold text-xs transition-all"
                    >
                      ✓ {getLoc('తరుగు లేదు (0)', 'No deduction (0)', 'कोई कटौती नहीं (0)')}
                    </button>
                  </>
                )}
                {q.field === 'additional_charges' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setAdditionalCharges('0');
                        resetConfirmationOnChange();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-cream hover:bg-action-light border border-parrot/60 text-contrast font-bold text-xs transition-all"
                    >
                      ✓ {getLoc('ఖర్చులు లేవు (₹0)', 'No Charges (₹0)', 'कोई शुल्क नहीं (₹0)')}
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
                      ✓ {getLoc('₹22,500 అందినది', '₹22,500 received', '₹22,500 प्राप्त')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReceivedPayment('0');
                        resetConfirmationOnChange();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-cream hover:bg-action-light border border-parrot/60 text-contrast font-bold text-xs transition-all"
                    >
                      ✓ {getLoc('ఏమీ అందలేదు (₹0)', 'Nothing received (₹0)', 'कुछ नहीं मिला (₹0)')}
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
            {getLoc('పంట పేరు', 'Crop Name', 'फसल का नाम')} <span className="text-red-600">*</span>
          </label>
          <input
            type="text"
            value={cropName}
            onChange={(e) => {
              setCropName(e.target.value);
              resetConfirmationOnChange();
            }}
            placeholder={getLoc('ఉదా: వరి', 'e.g. Paddy', 'उदा: धान')}
            className="touch-target w-full px-4 py-3 rounded-xl border-2 border-parrot bg-white font-black text-contrast text-base"
          />
        </div>

        {/* Gross Weight & Unit */}
        <div className="p-4 rounded-2xl bg-cream-surface border-2 border-parrot/60 space-y-2">
          <label className="block text-xs sm:text-sm font-black text-contrast">
            {getLoc('మొత్తం బరువు', 'Gross Weight', 'कुल वजन')} <span className="text-red-600">*</span>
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
              placeholder={getLoc('ఉదా: 10', 'e.g. 10', 'उदा: 10')}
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
              <option value="quintal">{getLoc('క్వింటాలు', 'Quintal', 'क्विंटल')}</option>
              <option value="kg">{getLoc('కిలో', 'kg', 'किलो')}</option>
              <option value="bag">{getLoc('బస్తా', 'Bag', 'बोरी')}</option>
              <option value="metric_ton">{getLoc('టన్ను', 'Metric Ton', 'टन')}</option>
            </select>
          </div>
          {grossWeightUnit === 'bag' && (
            <div className="pt-2 flex items-center gap-2">
              <span className="text-xs font-bold text-contrast-muted">{getLoc('బస్తా బరువు:', 'Bag weight:', 'बोरी का वजन:')}</span>
              <input
                type="number"
                step="any"
                value={kgPerBag}
                onChange={(e) => {
                  setKgPerBag(e.target.value);
                  resetConfirmationOnChange();
                }}
                placeholder={getLoc('కిలోలు', 'kg', 'किलो')}
                className="w-24 px-2 py-1.5 rounded-lg border-2 border-parrot bg-white font-black text-xs"
              />
              <span className="text-xs font-bold text-contrast-muted">{getLoc('కిలోలు / బస్తా', 'kg / bag', 'किलो / बोरी')}</span>
            </div>
          )}
        </div>

        {/* Tare Deduction & Unit */}
        <div className="p-4 rounded-2xl bg-cream-surface border-2 border-parrot/60 space-y-2">
          <div className="flex justify-between items-center">
            <label className="block text-xs sm:text-sm font-black text-contrast">
              {getLoc('తూకం కోత / తరుగు', 'Tare Deduction', 'वजन कटौती')} <span className="text-red-600">*</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setWeightDeduction('0');
                resetConfirmationOnChange();
              }}
              className="text-xs font-black text-action underline hover:text-action-hover"
            >
              {getLoc('తరుగు లేదు (0)', 'No Deduction (0)', 'कोई कटौती नहीं (0)')}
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
              placeholder={getLoc('ఉదా: 20 లేదా 0', 'e.g. 20 or 0', 'उदा: 20 या 0')}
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
              <option value="kg">{getLoc('కిలోలు', 'kg', 'किलो')}</option>
              <option value="quintal">{getLoc('క్వింటాళ్లు', 'quintal', 'क्विंटल')}</option>
            </select>
          </div>
        </div>

        {/* Agreed Rate & Price Unit */}
        <div className="p-4 rounded-2xl bg-cream-surface border-2 border-parrot/60 space-y-2">
          <label className="block text-xs sm:text-sm font-black text-contrast">
            {getLoc('ధర మరియు యూనిట్', 'Agreed Mandi Price & Unit', 'तय मंडी भाव व इकाई')} <span className="text-red-600">*</span>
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
                placeholder={getLoc('ఉదా: 2400', 'e.g. 2400', 'उदा: 2400')}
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
              <option value="quintal">{getLoc('క్వింటాలుకు', 'per quintal', 'प्रति क्विंटल')}</option>
              <option value="kg">{getLoc('కిలోకు', 'per kg', 'प्रति किलो')}</option>
              <option value="bag">{getLoc('బస్తాకు', 'per bag', 'प्रति बोरी')}</option>
              <option value="metric_ton">{getLoc('టన్నుకు', 'per ton', 'प्रति टन')}</option>
            </select>
          </div>
        </div>

        {/* Additional Monetary Charges */}
        <div className="p-4 rounded-2xl bg-cream-surface border-2 border-parrot/60 space-y-2">
          <div className="flex justify-between items-center">
            <label className="block text-xs sm:text-sm font-black text-contrast">
              {getLoc('హమాలీ / ఇతర చార్జీలు', 'Additional Charges (Hamali)', 'हम्माली / अन्य शुल्क')} <span className="text-red-600">*</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setAdditionalCharges('0');
                resetConfirmationOnChange();
              }}
              className="text-xs font-black text-action underline hover:text-action-hover"
            >
              {getLoc('ఖర్చులు లేవు (₹0)', 'No Charges (₹0)', 'कोई शुल्क नहीं (₹0)')}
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
              placeholder={getLoc('ఉదా: 100 లేదా 0', 'e.g. 100 or 0', 'उदा: 100 या 0')}
              className="touch-target w-full pl-10 pr-4 py-3 rounded-xl border-2 border-parrot bg-white font-black text-contrast text-base"
            />
          </div>
        </div>

        {/* Received Payment */}
        <div className="p-4 rounded-2xl bg-cream-surface border-2 border-parrot/60 space-y-2">
          <div className="flex justify-between items-center">
            <label className="block text-xs sm:text-sm font-black text-contrast">
              {getLoc('అందిన మొత్తం (₹)', 'Received Payment (₹)', 'प्राप्त भुगतान (₹)')} <span className="text-red-600">*</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setReceivedPayment('0');
                resetConfirmationOnChange();
              }}
              className="text-xs font-black text-action underline hover:text-action-hover"
            >
              {getLoc('ఏమీ అందలేదు (₹0)', 'Nothing Received (₹0)', 'कुछ प्राप्त नहीं (₹0)')}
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
              placeholder={getLoc('ఉదా: 22500 లేదా 0', 'e.g. 22500 or 0', 'उदा: 22500 या 0')}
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
              {getLoc(
                'రైతు నిర్ధారణ: పై వివరాలు సరైనవని నేను ధృవీకరిస్తున్నాను',
                'Farmer Confirmation: I confirm these transaction details are accurate',
                'किसान पुष्टि: मैं प्रमाणित करता/करती हूँ कि ऊपर दिए गए विवरण सही हैं'
              )}
            </span>
            <p className="text-xs sm:text-sm text-contrast-muted font-medium leading-relaxed">
              {getLoc(
                'గమనిక: పై వివరాలలో ఏదైనా సంఖ్యను సవరిస్తే నిర్ధారణ రద్దవుతుంది. తిరిగి సరిచూసి చెక్ చేయాలి.',
                'Note: Editing any value above automatically resets this confirmation for financial safety.',
                'नोट: ऊपर किसी भी संख्या को बदलने पर यह पुष्टि स्वतः रद्द हो जाएगी। पुनः जांच कर टिक करें।'
              )}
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
                : uiLanguage === 'hi'
                ? 'सुरक्षा चेतावनी: सभी आवश्यक विवरण (प्राप्त राशि सहित) सही दर्ज होने तक गणना ब्लॉक रहेगी।'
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
            <span>{getLoc('మారండి / వెనుకకు', 'Back / Edit', 'वापस जाएं / संपादित करें')}</span>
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
                <span>{getLoc('పైథాన్ డెసిమల్ గణన జరుగుతోంది...', 'Computing with Decimal...', 'पायथन दशमलव गणना हो रही है...')}</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-6 h-6 text-parrot" />
                <span>{getLoc('లెక్కించండి & ధృవీకరించండి', 'Verify Payment (Decimal)', 'गणना व सत्यापन करें')}</span>
                <ArrowRight className="w-6 h-6" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
