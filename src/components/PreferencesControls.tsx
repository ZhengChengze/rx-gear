import { Moon, Sun } from 'lucide-react';
import { usePreferences } from '../contexts/PreferencesContext';

interface PreferencesControlsProps {
  compact?: boolean;
  displayClass?: string;
  className?: string;
}

export function PreferencesControls({
  compact = false,
  displayClass = 'inline-flex',
  className = '',
}: PreferencesControlsProps) {
  const { theme, isDark, toggleTheme, language, setLanguage, t } = usePreferences();

  return (
    <div className={`${displayClass} items-center gap-1.5 shrink-0 ${className}`}>
      {/* Theme Toggle: White (Light) / Dark */}
      <button
        type="button"
        onClick={toggleTheme}
        data-testid="theme-toggle"
        aria-label={isDark ? t('theme.ariaToLight') : t('theme.ariaToDark')}
        title={isDark ? t('theme.ariaToLight') : t('theme.ariaToDark')}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-2 py-1.5' : 'px-2.5 py-1.5'
        } ${
          isDark
            ? 'border-slate-700 bg-[#182132] text-slate-100 hover:bg-slate-800'
            : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
        }`}
      >
        {isDark ? (
          <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        ) : (
          <Moon className="w-3.5 h-3.5 text-slate-700 shrink-0" />
        )}
        {!compact && (
          <span>{theme === 'dark' ? t('theme.switchToLight') : t('theme.switchToDark')}</span>
        )}
      </button>

      {/* Language Switcher: English / Khmer */}
      <div
        role="group"
        aria-label={t('lang.ariaToggle')}
        data-testid="language-toggle"
        className={`inline-flex items-center p-0.5 rounded-lg border shrink-0 ${
          isDark
            ? 'bg-[#182132] border-slate-700'
            : 'bg-slate-100 border-slate-200'
        }`}
      >
        {(['en', 'km'] as const).map((code) => {
          const active = language === code;
          return (
            <button
              key={code}
              type="button"
              onClick={() => setLanguage(code)}
              aria-pressed={active}
              data-testid={`lang-btn-${code}`}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? isDark
                    ? 'bg-slate-50 text-slate-950 shadow-xs'
                    : 'bg-white text-slate-900 shadow-xs'
                  : isDark
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {code === 'en' ? t('lang.english') : t('lang.khmer')}
            </button>
          );
        })}
      </div>
    </div>
  );
}
