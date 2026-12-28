import React from 'react';
import { useLocalization } from './locales';
import { Header } from './components/Header';
import { FarmerNotice } from './components/FarmerNotice';
import { HealthCard } from './components/HealthCard';
import { PhaseZeroOverview } from './components/PhaseZeroOverview';

export const App: React.FC = () => {
  const loc = useLocalization();

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 text-stone-900">
      {/* Telugu-First Header with Language Switch */}
      <Header loc={loc} />

      {/* Main Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {/* Core Farmer Confirmation Guardrail Banner */}
        <FarmerNotice t={loc.t} />

        {/* Two-Column Responsive Layout: Overview & Backend Health */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2">
            <PhaseZeroOverview t={loc.t} />
          </div>
          <div className="space-y-6">
            <HealthCard t={loc.t} />

            {/* Quick Context Card */}
            <div className="bg-white rounded-2xl outdoor-card p-4 sm:p-5 text-xs text-stone-600 space-y-2">
              <h4 className="font-bold text-stone-800 text-sm">
                ప్రాజెక్ట్ వివరాలు (Hackathon Context)
              </h4>
              <p>
                <strong>ఈవెంట్:</strong> Google Gemini 4 Sprints Hyderabad
              </p>
              <p>
                <strong>లక్ష్యం:</strong> వ్యవసాయ పంట అమ్మకాల తనిఖీ మరియు పైసా పైసా పారదర్శకత (AgriTech Payment Verification).
              </p>
              <p>
                <strong>స్టాక్:</strong> React, TypeScript, Vite, Tailwind CSS + Python, FastAPI, Pydantic, Python Decimal.
              </p>
              <p className="pt-2 border-t border-stone-200 text-stone-500">
                దశ 0 లో ఎటువంటి లైవ్ జెమిని కాల్స్ లేదా పర్సనల్ బిల్లింగ్ ఉపయోగించబడవు.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Farmer-friendly simple footer */}
      <footer className="bg-stone-100 border-t border-stone-200 py-4 text-center text-xs text-stone-600 mt-auto">
        <div className="max-w-6xl mx-auto px-4">
          <p>© 2026 PantaSaakshi (పంటసాక్షి) — Google Gemini 4 Sprints Hyderabad</p>
          <p className="mt-1 text-stone-500 text-[11px]">
            రైతు ఆమోదం & పైథాన్ డెసిమల్ గణనలతో విశ్వసనీయమైన సాక్షి.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default App;
