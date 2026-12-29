import React from 'react';
import { TranslationDictionary } from '../types/localization';
import { NavDestination } from './Header';
import { ReceiptWorkflow } from './ReceiptWorkflow';
import { ManualEntry } from './ManualEntry';
import { MspPage } from './MspPage';
import { ExtractedTransactionFields, ClarificationQuestion } from '../types/api';

interface DestinationViewProps {
  t: TranslationDictionary;
  uiLanguage?: string;
  onBackToHome: () => void;
  onNavigate: (dest: NavDestination) => void;
  onExtractionSuccess?: (
    fields: ExtractedTransactionFields, 
    extraNote?: string | null, 
    questions?: ClarificationQuestion[]
  ) => void;
  onManualSubmit?: (fields: ExtractedTransactionFields) => void;
  mspPrefill?: {
    crop?: string;
    netWeight?: string | number;
    agreedRate?: string | number;
  } | null;
}

/**
 * Receipt Photo Destination View (Phase 5B Integrated)
 */
export const ReceiptView: React.FC<DestinationViewProps> = ({ 
  t, 
  uiLanguage = 'te',
  onBackToHome, 
  onExtractionSuccess 
}) => {
  return (
    <div className="space-y-6">
      <ReceiptWorkflow
        t={t}
        uiLanguage={uiLanguage}
        onSuccess={(fields, ocrText, questions) => {
          if (onExtractionSuccess) {
            onExtractionSuccess(fields, ocrText, questions);
          }
        }}
        onBackToHome={onBackToHome}
        onCancel={onBackToHome}
      />
    </div>
  );
};

/**
 * Manual Entry Destination View (Phase 5B Integrated)
 */
export const ManualView: React.FC<DestinationViewProps> = ({ 
  t, 
  uiLanguage = 'te',
  onBackToHome, 
  onManualSubmit 
}) => {
  return (
    <div className="space-y-6">
      <ManualEntry
        t={t}
        uiLanguage={uiLanguage}
        onSubmit={(fields) => {
          if (onManualSubmit) {
            onManualSubmit(fields);
          }
        }}
        onBackToHome={onBackToHome}
        onCancel={onBackToHome}
      />
    </div>
  );
};

/**
 * MSP Rate Destination View (Phase 5B Integrated)
 */
export const MspView: React.FC<DestinationViewProps> = ({ 
  t, 
  uiLanguage = 'te',
  onBackToHome,
  mspPrefill
}) => {
  return (
    <div className="space-y-6">
      <MspPage
        t={t}
        uiLanguage={uiLanguage}
        prefillCrop={mspPrefill?.crop}
        prefillNetWeight={mspPrefill?.netWeight}
        prefillAgreedRate={mspPrefill?.agreedRate}
        onBackToHome={onBackToHome}
      />
    </div>
  );
};
