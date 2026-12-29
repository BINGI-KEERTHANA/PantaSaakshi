import React, { useEffect, useRef } from 'react';
import { AlertCircle, Check, ArrowLeft } from 'lucide-react';

export interface ConfirmationModalProps {
  isOpen: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  title?: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  uiLanguage?: string;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onConfirm,
  onCancel,
  title,
  message,
  confirmLabel,
  cancelLabel,
  uiLanguage = 'te',
}) => {
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  const getLoc = (teStr: string, enStr: string, hiStr?: string) => {
    if (uiLanguage === 'hi') return hiStr || enStr;
    if (uiLanguage === 'en') return enStr;
    return teStr;
  };

  const defaultTitle = getLoc(
    'హోమ్‌కు తిరిగి వెళ్ళాలా?',
    'Return to Home?',
    'होम पर वापस जाएं?'
  );

  const defaultMessage = getLoc(
    'సేవ్ చేయని వివరాలు లేదా రికార్డింగ్ తొలగించబడతాయి. మీరు ఖచ్చితంగా వెళ్ళాలనుకుంటున్నారా?',
    'Unsaved transaction details or recordings will be discarded. Are you sure you want to proceed?',
    'असमकालिक विवरण या रिकॉर्डिंग हटा दी जाएगी। क्या आप आगे बढ़ना चाहते हैं?'
  );

  const defaultConfirmLabel = getLoc(
    'సరే, హోమ్‌కు వెళ్ళండి',
    'Yes, Return Home',
    'हाँ, होम पर जाएं'
  );

  const defaultCancelLabel = getLoc(
    'ఇక్కడే ఉండండి',
    'Stay on Page',
    'यहीं रहें'
  );

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  // Focus confirm button when opened and prevent background scroll
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      setTimeout(() => {
        confirmBtnRef.current?.focus();
      }, 50);
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-contrast/60 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirmation-modal-title"
      aria-describedby="confirmation-modal-description"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md bg-white border-2 border-parrot rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5 animate-scale-up text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Icon + Title */}
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 border-2 border-amber-300 flex items-center justify-center flex-shrink-0 text-amber-700 shadow-sm">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <h2
              id="confirmation-modal-title"
              className="text-lg sm:text-xl font-black text-contrast leading-snug"
            >
              {title || defaultTitle}
            </h2>
            <p
              id="confirmation-modal-description"
              className="text-xs sm:text-sm text-contrast-muted font-medium mt-1.5 leading-relaxed"
            >
              {message || defaultMessage}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row-reverse gap-3 pt-2">
          <button
            ref={confirmBtnRef}
            type="button"
            onClick={onConfirm}
            className="touch-target w-full sm:w-auto flex-1 px-5 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 border-2 border-red-500"
          >
            <Check className="w-4 h-4 text-white flex-shrink-0" />
            <span>{confirmLabel || defaultConfirmLabel}</span>
          </button>

          <button
            type="button"
            onClick={onCancel}
            className="touch-target w-full sm:w-auto flex-1 px-5 py-3 rounded-2xl bg-cream hover:bg-action-light text-contrast font-bold text-sm sm:text-base flex items-center justify-center gap-2 border-2 border-parrot/60 transition-all active:scale-95"
          >
            <ArrowLeft className="w-4 h-4 text-action flex-shrink-0" />
            <span>{cancelLabel || defaultCancelLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
