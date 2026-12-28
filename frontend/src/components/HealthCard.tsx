import React, { useState, useEffect } from 'react';
import { Activity, CheckCircle, XCircle, RefreshCw } from 'lucide-react';
import { TranslationDictionary } from '../types/localization';

interface HealthData {
  status: string;
  app: string;
  version: string;
  gemini_configured: boolean;
  deterministic_engine: string;
  environment: string;
}

interface HealthCardProps {
  t: TranslationDictionary;
}

export const HealthCard: React.FC<HealthCardProps> = ({ t }) => {
  const [data, setData] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const checkHealth = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/health');
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = await res.json();
      setData(json);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Connection failed');
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkHealth();
  }, []);

  return (
    <div className="bg-white rounded-2xl outdoor-card p-4 sm:p-5">
      <div className="flex items-center justify-between pb-3 border-b border-stone-200">
        <div className="flex items-center gap-2.5">
          <Activity className="w-5 h-5 text-agri-700" />
          <h3 className="font-bold text-stone-900 text-sm sm:text-base">
            {t.backendStatus}
          </h3>
        </div>
        <button
          onClick={checkHealth}
          disabled={loading}
          aria-label="Refresh status"
          className="p-2 rounded-lg text-stone-600 hover:text-agri-800 hover:bg-stone-100 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-agri-600' : ''}`} />
        </button>
      </div>

      <div className="mt-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-sm">
          <span className="text-stone-600 font-medium">{t.healthEndpoint}:</span>
          <span className="font-mono text-xs bg-stone-100 px-2 py-0.5 rounded text-stone-700">
            GET /health
          </span>
        </div>

        <div className="flex items-center justify-between text-sm">
          <span className="text-stone-600 font-medium">స్థితి (Status):</span>
          {loading ? (
            <span className="text-stone-500 font-medium text-xs flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-stone-400 animate-ping"></span>
              {t.checking}
            </span>
          ) : data ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
              <CheckCircle className="w-3.5 h-3.5" />
              {t.connected}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
              <XCircle className="w-3.5 h-3.5" />
              {t.disconnected} {error ? `(${error})` : ''}
            </span>
          )}
        </div>

        {data && (
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-stone-100 text-xs text-stone-600">
            <div>
              <span className="text-stone-400 block">కంప్యూటేషన్ ఇంజిన్:</span>
              <span className="font-semibold text-agri-900">{data.deterministic_engine}</span>
            </div>
            <div>
              <span className="text-stone-400 block">జెమిని కాన్ఫిగరేషన్:</span>
              <span className={`font-semibold ${data.gemini_configured ? 'text-emerald-700' : 'text-amber-700'}`}>
                {data.gemini_configured ? 'సిద్ధంగా ఉంది (Configured)' : 'ఆఫ్‌లైన్ టెస్టింగ్ (Pending Key)'}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
