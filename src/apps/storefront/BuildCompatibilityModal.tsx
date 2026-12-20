import React, { useState } from 'react';
import { Cpu, Loader2, X } from 'lucide-react';
import { usePreferences } from '../../contexts/PreferencesContext';
import { apiUrl, nonJsonApiError, readJsonSafe } from '../../lib/api';

interface BuildCompatibilityModalProps {
  open: boolean;
  onClose: () => void;
}

export function BuildCompatibilityModal({ open, onClose }: BuildCompatibilityModalProps) {
  const { t } = usePreferences();
  const [question, setQuestion] = useState(
    'Verify compatibility between Ryzen 7 9800X3D, RTX 4080 Super OC, DDR5-6400 RAM, and 1000W PSU from current stock.'
  );
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(apiUrl('/api/storefront/ai-compatibility'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });
      const data = await readJsonSafe<any>(res);
      if (!data) throw new Error(nonJsonApiError('/api/storefront/ai-compatibility', res.status));
      if (!res.ok) throw new Error(data.error || 'Analysis failed.');
      setResult(data.analysis);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('compat.title')}
    >
      <div className="bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-2xl overflow-hidden shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-5 h-5 text-slate-900 dark:text-slate-100" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
              {t('compat.title')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {t('compat.desc')}
          </p>

          <form onSubmit={handleAnalyze} className="space-y-3">
            <label htmlFor="compat-question" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t('compat.label')}
            </label>
            <textarea
              id="compat-question"
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B101B] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
              placeholder={t('compat.placeholder')}
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-50"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {loading ? t('compat.analyzing') : t('compat.run')}
            </button>
          </form>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-300">
              {errorMsg}
            </div>
          )}

          {result && (
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#182132] border border-slate-200 dark:border-slate-700 max-h-72 overflow-y-auto">
              <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                {result}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
