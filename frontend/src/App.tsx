import React, { useState, useEffect } from 'react';
import { useLocalization } from './locales';
import { Header, NavDestination } from './components/Header';
import { HomePage } from './components/HomePage';
import { ReceiptView, ManualView, MspView } from './components/DestinationViews';
import { VoiceWorkflow } from './components/VoiceWorkflow';
import { TransactionReview } from './components/TransactionReview';
import { PaymentResult } from './components/PaymentResult';
import { FloatingAssistant } from './components/FloatingAssistant';
import {
  ExtractedTransactionFields,
  ClarificationQuestion,
  CalculationResponse,
  CalculationRequest
} from './types/api';

type WorkflowStep = 'none' | 'review' | 'result';

export const App: React.FC = () => {
  const loc = useLocalization();
  const [activeNav, setActiveNav] = useState<NavDestination>('home');
  const [activeWorkflow, setActiveWorkflow] = useState<WorkflowStep>('none');
  const [isVoiceActive, setIsVoiceActive] = useState<boolean>(false);
  const [voiceInitialFile, setVoiceInitialFile] = useState<File | null>(null);
  const [voiceInitialMode, setVoiceInitialMode] = useState<'record' | 'upload'>('record');

  // Shared Transaction State
  const [extractedFields, setExtractedFields] = useState<ExtractedTransactionFields | null>(null);
  const [clarificationQuestions, setClarificationQuestions] = useState<ClarificationQuestion[]>([]);
  const [calculationResult, setCalculationResult] = useState<CalculationResponse | null>(null);
  const [verifiedFields, setVerifiedFields] = useState<CalculationRequest | null>(null);

  // MSP Prefill from verified transaction
  const [mspPrefill, setMspPrefill] = useState<{
    crop?: string;
    netWeight?: string | number;
    agreedRate?: string | number;
  } | null>(null);

  // Invariant: Reset scroll position on any page navigation or workflow change
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeNav, activeWorkflow, isVoiceActive]);

  const handleNavigate = (destination: NavDestination) => {
    setActiveNav(destination);
    setIsVoiceActive(false);
    setVoiceInitialFile(null);
    setActiveWorkflow('none');
    setMspPrefill(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartVoice = (file?: File, mode: 'record' | 'upload' = 'record') => {
    setVoiceInitialFile(file || null);
    setVoiceInitialMode(file ? 'upload' : mode);
    setIsVoiceActive(true);
    setActiveWorkflow('none');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleVoiceExtractionSuccess = (
    fields: ExtractedTransactionFields,
    _transcript?: string | null,
    questions?: ClarificationQuestion[]
  ) => {
    setExtractedFields(fields);
    setClarificationQuestions(questions || []);
    setIsVoiceActive(false);
    setVoiceInitialFile(null);
    setActiveWorkflow('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReceiptExtractionSuccess = (
    fields: ExtractedTransactionFields,
    _ocrText?: string | null,
    questions?: ClarificationQuestion[]
  ) => {
    setExtractedFields(fields);
    setClarificationQuestions(questions || []);
    setActiveWorkflow('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleManualSubmit = (fields: ExtractedTransactionFields) => {
    setExtractedFields(fields);
    setClarificationQuestions([]);
    setActiveWorkflow('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleVerified = (result: CalculationResponse, verified: CalculationRequest) => {
    setCalculationResult(result);
    setVerifiedFields(verified);
    setActiveWorkflow('result');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditTransaction = () => {
    if (verifiedFields) {
      setExtractedFields({
        crop_name: verifiedFields.crop_name,
        gross_weight: verifiedFields.gross_weight,
        gross_weight_unit: verifiedFields.gross_weight_unit,
        kg_per_bag: verifiedFields.kg_per_bag,
        weight_deduction: verifiedFields.weight_deduction,
        weight_deduction_unit: verifiedFields.weight_deduction_unit,
        agreed_rate: verifiedFields.agreed_rate,
        rate_unit: verifiedFields.rate_unit,
        additional_charges: verifiedFields.additional_charges,
        received_payment: verifiedFields.received_payment,
      });
    }
    setActiveWorkflow('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompareMsp = (cropName: string, netWeightQuintals: string | number, agreedRate: string | number) => {
    setMspPrefill({
      crop: cropName,
      netWeight: netWeightQuintals,
      agreedRate: agreedRate,
    });
    setActiveNav('msp');
    setActiveWorkflow('none');
    setIsVoiceActive(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartNewTransaction = () => {
    setExtractedFields(null);
    setClarificationQuestions([]);
    setCalculationResult(null);
    setVerifiedFields(null);
    setMspPrefill(null);
    setIsVoiceActive(false);
    setVoiceInitialFile(null);
    setActiveWorkflow('none');
    setActiveNav('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-cream text-contrast">
      {/* 1. Telugu-First Global Header with 4 Navigation Destinations & Single Multilingual Language Selector */}
      <Header
        loc={loc}
        activeNav={activeNav}
        onNavigate={handleNavigate}
      />

      {/* 2. Full-Width Responsive Main Container using 95% Desktop Width */}
      <main className="flex-1 w-[95%] max-w-[1840px] mx-auto px-2 sm:px-4 py-6 sm:py-8 pb-32 sm:pb-28">

        {/* Active Workflow Views: Transaction Review & Payment Result */}
        {activeWorkflow === 'review' && extractedFields && (
          <TransactionReview
            t={loc.t}
            uiLanguage={loc.lang}
            initialFields={extractedFields}
            clarificationQuestions={clarificationQuestions}
            onBack={() => setActiveWorkflow('none')}
            onBackToHome={() => {
              setActiveWorkflow('none');
              handleNavigate('home');
            }}
            onVerified={handleVerified}
          />
        )}

        {activeWorkflow === 'result' && calculationResult && verifiedFields && (
          <PaymentResult
            t={loc.t}
            uiLanguage={loc.lang}
            result={calculationResult}
            verifiedFields={verifiedFields}
            onBackToHome={() => handleNavigate('home')}
            onEditTransaction={handleEditTransaction}
            onNewTransaction={handleStartNewTransaction}
            onCompareMsp={handleCompareMsp}
          />
        )}

        {/* Standard Nav Views (when not in review/result workflow) */}
        {activeWorkflow === 'none' && (
          <>
            {activeNav === 'home' && (
              <div className="space-y-8">
                {/* Voice Workflow Focused Panel without duplicate Homepage underneath */}
                {isVoiceActive ? (
                  <div className="animate-fadeIn">
                    <VoiceWorkflow
                      t={loc.t}
                      uiLanguage={loc.lang}
                      initialFile={voiceInitialFile}
                      initialMode={voiceInitialMode}
                      onSuccess={handleVoiceExtractionSuccess}
                      onCancel={() => {
                        setIsVoiceActive(false);
                        setVoiceInitialFile(null);
                      }}
                      onBackToHome={() => {
                        setIsVoiceActive(false);
                        setVoiceInitialFile(null);
                        handleNavigate('home');
                      }}
                    />
                  </div>
                ) : (
                  <HomePage
                    t={loc.t}
                    uiLanguage={loc.lang}
                    onNavigate={handleNavigate}
                    onStartVoice={handleStartVoice}
                  />
                )}
              </div>
            )}

            {activeNav === 'receipt' && (
              <ReceiptView
                t={loc.t}
                uiLanguage={loc.lang}
                onBackToHome={() => handleNavigate('home')}
                onNavigate={handleNavigate}
                onExtractionSuccess={handleReceiptExtractionSuccess}
              />
            )}

            {activeNav === 'manual' && (
              <ManualView
                t={loc.t}
                uiLanguage={loc.lang}
                onBackToHome={() => handleNavigate('home')}
                onNavigate={handleNavigate}
                onManualSubmit={handleManualSubmit}
              />
            )}

            {activeNav === 'msp' && (
              <MspView
                t={loc.t}
                uiLanguage={loc.lang}
                onBackToHome={() => handleNavigate('home')}
                onNavigate={handleNavigate}
                mspPrefill={mspPrefill}
              />
            )}
          </>
        )}
      </main>

      {/* 3. Farmer-Friendly Simple Footer */}
      <footer className="bg-white border-t-2 border-parrot/40 pt-6 pb-24 sm:pb-12 text-center text-xs sm:text-sm text-contrast-muted mt-auto">
        <div className="w-[95%] max-w-[1840px] mx-auto px-4 space-y-1.5">
          <p className="font-extrabold text-contrast">
            {loc.t.footerRights}
          </p>
          <p className="text-contrast-subtle text-xs">
            {loc.t.footerNote}
          </p>
        </div>
      </footer>
      {/* 4. Floating Conversational Farmer Assistant (Smiling Paddy Sprout Mascot) */}
      <FloatingAssistant uiLanguage={loc.lang} />
    </div>
  );
};

export default App;
