import React, { useState } from 'react';
import { Home } from 'lucide-react';
import { ConfirmationModal } from './ConfirmationModal';

export interface BackToHomeButtonProps {
  onBackToHome: () => void;
  uiLanguage?: string;
  hasUnsavedChanges?: boolean;
  warningMessage?: string;
  onBeforeNavigate?: () => void;
  className?: string;
  label?: string;
}

export const BackToHomeButton: React.FC<BackToHomeButtonProps> = ({
  onBackToHome,
  uiLanguage = 'te',
  hasUnsavedChanges = false,
  warningMessage,
  onBeforeNavigate,
  className = '',
  label,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const getDefaultLabel = () => {
    if (label) return label;
    if (uiLanguage === 'hi') return 'होम पर वापस जाएं';
    if (uiLanguage === 'en') return 'Back to Home';
    return 'హోమ్‌కు తిరిగి వెళ్ళండి';
  };

  const getDefaultWarning = () => {
    if (warningMessage) return warningMessage;
    if (uiLanguage === 'hi') {
      return 'असमकालिक या दर्ज किए गए लेन-देन विवरण हटा दिए जाएंगे। क्या आप होम पर वापस जाना चाहते हैं?';
    }
    if (uiLanguage === 'en') {
      return 'Unsaved transaction details or media will be discarded. Are you sure you want to go back to Home?';
    }
    return 'సేవ్ చేయని వివరాలు లేదా మీడియా తొలగించబడతాయి. మీరు ఖచ్చితంగా హోమ్‌కి తిరిగి వెళ్లాలనుకుంటున్నారా?';
  };

  const handleProceed = () => {
    if (onBeforeNavigate) {
      try {
        onBeforeNavigate();
      } catch (err) {
        console.warn('Error during onBeforeNavigate cleanup:', err);
      }
    }
    onBackToHome();
  };

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (hasUnsavedChanges) {
      setIsModalOpen(true);
      return;
    }

    handleProceed();
  };

  const handleConfirmModal = () => {
    setIsModalOpen(false);
    handleProceed();
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`touch-target px-3.5 py-2 rounded-xl border-2 border-parrot/60 bg-cream hover:bg-action-light text-contrast font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all shadow-sm flex-shrink-0 active:scale-95 ${className}`}
        title={getDefaultLabel()}
        aria-label={getDefaultLabel()}
      >
        <Home className="w-4 h-4 text-action flex-shrink-0" />
        <span>{getDefaultLabel()}</span>
      </button>

      <ConfirmationModal
        isOpen={isModalOpen}
        onConfirm={handleConfirmModal}
        onCancel={() => setIsModalOpen(false)}
        message={getDefaultWarning()}
        uiLanguage={uiLanguage}
      />
    </>
  );
};
