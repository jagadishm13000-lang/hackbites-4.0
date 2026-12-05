import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { ASHA_PROFILE } from '../data/seedData';
import { useLanguage } from '../i18n/LanguageContext';

interface AshaLoginScreenProps {
  onSignIn: (unlockAuthorizedAccess: boolean) => void;
}

export const AshaLoginScreen: React.FC<AshaLoginScreenProps> = ({ onSignIn }) => {
  const { lang, setLang, t } = useLanguage();
  const [workerId, setWorkerId] = useState(ASHA_PROFILE.workerId);
  const [pin, setPin] = useState('');
  const [unlockPii, setUnlockPii] = useState(true);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!workerId.trim()) {
      setError(
        lang === 'kn' ? 'ನಿಮ್ಮ ಆಶಾ ಕಾರ್ಯಕರ್ತೆ ಐಡಿ ನಮೂದಿಸಿ.' : 'Enter your assigned ASHA Worker ID.'
      );
      return;
    }
    if (pin.trim() !== ASHA_PROFILE.authorizedPin) {
      setError(
        lang === 'kn'
          ? `ತಪ್ಪಾದ ಪಿನ್. ಈ ಡೆಮೋ ಅವಧಿಗೆ ${ASHA_PROFILE.authorizedPin} ಬಳಸಿ.`
          : `Invalid worker PIN. Use ${ASHA_PROFILE.authorizedPin} for this demonstration session.`
      );
      return;
    }
    setError('');
    onSignIn(unlockPii);
  };

  return (
    <div className="min-h-screen bg-[#F6F5F2] flex items-center justify-center p-4">
      <div className="bg-white border border-stone-200 rounded-2xl max-w-md w-full p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <img
              src={ASHA_PROFILE.avatarPath}
              alt={ASHA_PROFILE.name}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border border-stone-200 bg-stone-100 shrink-0"
            />
            <div>
              <div className="text-xl font-bold text-[#0F6B5E] font-display">{t('brandName')}</div>
              <div className="text-xs text-stone-500">{t('platformSubtitle')}</div>
            </div>
          </div>

          <div
            className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg shrink-0"
            role="group"
            aria-label="Language selector"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                lang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-stone-600'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('kn')}
              className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                lang === 'kn' ? 'bg-white text-slate-900 shadow-xs' : 'text-stone-600'
              }`}
            >
              ಕನ್ನಡ
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <h1 className="text-lg font-semibold text-slate-900">{t('loginTitle')}</h1>
          <p className="text-xs text-stone-600 leading-relaxed">{t('loginSubtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-worker-id" className="block text-xs font-medium text-stone-600 mb-1">
              {t('workerIdLabel')}
            </label>
            <input
              id="login-worker-id"
              type="text"
              value={workerId}
              onChange={(e) => setWorkerId(e.target.value)}
              required
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg font-mono"
            />
          </div>

          <div>
            <label htmlFor="login-pin" className="block text-xs font-medium text-stone-600 mb-1">
              {t('accessPinLabel')}{' '}
              <span className="text-stone-400 font-mono">({t('demoPinHint')})</span>
            </label>
            <input
              id="login-pin"
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              required
              placeholder="••••"
              className="w-full min-h-[44px] px-3 py-2 text-base border border-stone-300 rounded-lg font-mono tracking-widest"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-stone-700 cursor-pointer min-h-[40px]">
            <input
              type="checkbox"
              checked={unlockPii}
              onChange={(e) => setUnlockPii(e.target.checked)}
              className="w-4 h-4 accent-[#0F6B5E] rounded"
            />
            {t('unlockSessionLabel')}
          </label>

          {error && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] px-4 py-2.5 text-sm font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Lock className="w-4 h-4" aria-hidden="true" />
            {t('signInBtn')}
          </button>
        </form>

        <div className="pt-3 border-t border-stone-100 flex items-start gap-2 text-[11px] text-stone-500">
          <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {lang === 'kn'
              ? 'ಪ್ರಾಯೋಗಿಕ ಪ್ರದರ್ಶನ ಪರಿಸರ. ವೈಯಕ್ತಿಕ ವಿವರಗಳು ಮತ್ತು EPDS ದಾಖಲೆಗಳನ್ನು ಅಧಿಕೃತ ಪ್ರವೇಶದೊಂದಿಗೆ ರಕ್ಷಿಸಲಾಗಿದೆ.'
              : 'Synthetic demonstration environment. Personal details and EPDS records are governed by role-based access controls.'}
          </span>
        </div>
      </div>
    </div>
  );
};
