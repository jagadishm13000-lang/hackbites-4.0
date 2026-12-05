import React from 'react';
import {
  CheckSquare,
  Globe,
  Lock,
  RefreshCw,
  Settings as SettingsIcon,
  ShieldCheck,
  Unlock,
  UserCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { PortalSettings } from '../types/portal';
import { ASHA_PROFILE } from '../data/seedData';
import { useLanguage } from '../i18n/LanguageContext';

interface SettingsViewProps {
  settings: PortalSettings;
  onUpdateSettings: (patch: Partial<PortalSettings>) => void;
  isAuthorizedUnlocked: boolean;
  onRequestUnlock: () => void;
  onLockPrivacy: () => void;
  isOnline: boolean;
  onToggleOnline: () => void;
  pendingDraftCount: number;
  lastSuccessfulSyncAt: string | null;
  onOpenSyncManager: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  isAuthorizedUnlocked,
  onRequestUnlock,
  onLockPrivacy,
  isOnline,
  onToggleOnline,
  pendingDraftCount,
  lastSuccessfulSyncAt,
  onOpenSyncManager,
}) => {
  const { lang, setLang, t } = useLanguage();

  return (
    <div className="space-y-6" data-testid="settings-view">
      <section className="bg-white border border-stone-200 rounded-xl p-5">
        <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
          <SettingsIcon className="w-5 h-5 text-[#0F6B5E]" aria-hidden="true" />
          {t('settingsTitle')}
        </h2>
        <p className="text-xs sm:text-sm text-stone-600 mt-1">{t('settingsSubtitle')}</p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Worker Profile */}
        <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[#0F6B5E]" aria-hidden="true" />
            {t('workerProfileHeading')}
          </h3>
          <div className="flex items-center gap-4">
            <img
              src={ASHA_PROFILE.avatarPath}
              alt={ASHA_PROFILE.name}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border border-stone-200 bg-stone-100 shrink-0"
            />
            <div className="space-y-0.5">
              <div className="text-base font-semibold text-slate-900">{ASHA_PROFILE.name}</div>
              <div className="text-xs font-mono text-stone-500">{ASHA_PROFILE.workerId}</div>
              <div className="text-xs text-stone-600">
                {lang === 'kn' ? ASHA_PROFILE.blockKn : ASHA_PROFILE.block}
              </div>
            </div>
          </div>
        </section>

        {/* Language & Privacy Lock */}
        <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0F6B5E]" aria-hidden="true" />
            {t('privacySettingsHeading')}
          </h3>

          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-stone-50 border border-stone-200">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-800">
              <Globe className="w-4 h-4 text-[#0F6B5E]" aria-hidden="true" />
              <span>{lang === 'kn' ? 'ಆ್ಯಪ್ ಭಾಷೆ' : 'Interface Language'}</span>
            </div>
            <div className="flex items-center gap-1 p-1 bg-white border border-stone-200 rounded-lg">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`min-h-[36px] px-3 py-1 text-xs font-medium rounded-md ${
                  lang === 'en' ? 'bg-[#0F6B5E] text-white' : 'text-stone-600'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('kn')}
                className={`min-h-[36px] px-3 py-1 text-xs font-medium rounded-md ${
                  lang === 'kn' ? 'bg-[#0F6B5E] text-white' : 'text-stone-600'
                }`}
              >
                ಕನ್ನಡ
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-stone-50 border border-stone-200">
            <div className="space-y-0.5">
              <div className="text-xs sm:text-sm font-medium text-slate-800 flex items-center gap-1.5">
                {isAuthorizedUnlocked ? (
                  <Unlock className="w-4 h-4 text-[#0F6B5E]" aria-hidden="true" />
                ) : (
                  <Lock className="w-4 h-4 text-amber-700" aria-hidden="true" />
                )}
                {isAuthorizedUnlocked ? t('unlocked') : t('privacyLock')}
              </div>
              <div className="text-xs text-stone-500">
                {isAuthorizedUnlocked
                  ? t('privacyBannerUnlocked')
                  : t('privacyBannerLocked')}
              </div>
            </div>

            {isAuthorizedUnlocked ? (
              <button
                type="button"
                onClick={onLockPrivacy}
                className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-slate-800 bg-white border border-stone-300 hover:bg-stone-100 rounded-lg"
              >
                {t('privacyLock')}
              </button>
            ) : (
              <button
                type="button"
                onClick={onRequestUnlock}
                className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg"
              >
                {t('unlockAuthorizedView')}
              </button>
            )}
          </div>
        </section>

        {/* Offline Storage & Sync */}
        <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            {isOnline ? (
              <Wifi className="w-4 h-4 text-[#0F6B5E]" aria-hidden="true" />
            ) : (
              <WifiOff className="w-4 h-4 text-amber-700" aria-hidden="true" />
            )}
            {t('offlineSettingsHeading')}
          </h3>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-stone-50 border border-stone-200">
              <span className="text-stone-500 block">{t('lastSyncedLabel')}</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 mt-1 block">
                {lastSuccessfulSyncAt ? lastSuccessfulSyncAt.slice(0, 16).replace('T', ' ') : 'Local'}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-stone-50 border border-stone-200">
              <span className="text-stone-500 block">{t('pendingSyncLabel')}</span>
              <span className="font-mono tabular-nums font-semibold text-amber-800 mt-1 block">
                {pendingDraftCount}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleOnline}
              className="min-h-[42px] px-4 py-2 text-xs font-medium text-slate-800 bg-stone-100 hover:bg-stone-200 rounded-lg"
            >
              {isOnline ? t('simulateOffline') : t('reconnectOnline')}
            </button>
            <button
              type="button"
              onClick={onOpenSyncManager}
              className="min-h-[42px] px-4 py-2 text-xs font-medium text-white bg-[#0F6B5E] hover:bg-[#0C574C] rounded-lg inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              {t('syncManagerTitle')}
            </button>
          </div>
        </section>

        {/* Fieldwork Checklist & Calendar Preferences */}
        <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-[#0F6B5E]" aria-hidden="true" />
            {t('checklistSettingsHeading')}
          </h3>

          <div>
            <label htmlFor="set-cal-view" className="block text-xs font-medium text-stone-600 mb-1">
              {t('defaultCalViewLabel')}
            </label>
            <select
              id="set-cal-view"
              value={settings.defaultCalendarView}
              onChange={(e) =>
                onUpdateSettings({
                  defaultCalendarView: e.target.value as PortalSettings['defaultCalendarView'],
                })
              }
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
            >
              <option value="monthly">{t('monthlyView')}</option>
              <option value="weekly">{t('weeklyView')}</option>
              <option value="daily">{t('dailyView')}</option>
            </select>
          </div>

          <div className="space-y-2.5 text-xs sm:text-sm">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.includeNutritionStepInChecklist}
                onChange={(e) =>
                  onUpdateSettings({ includeNutritionStepInChecklist: e.target.checked })
                }
                className="w-4 h-4 accent-[#0F6B5E] rounded"
              />
              <span>
                {lang === 'kn'
                  ? 'ಭೇಟಿ ಚೆಕ್‌ಲಿಸ್ಟ್‌ನಲ್ಲಿ ಪೌಷ್ಟಿಕ ಆಹಾರ ಪರಿಶೀಲನೆ ಹಂತವನ್ನು ಸೇರಿಸಿ'
                  : 'Include nutrition benefit verification step in Visit Checklist'}
              </span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.includeReferralStepInChecklist}
                onChange={(e) =>
                  onUpdateSettings({ includeReferralStepInChecklist: e.target.checked })
                }
                className="w-4 h-4 accent-[#0F6B5E] rounded"
              />
              <span>
                {lang === 'kn'
                  ? 'ಭೇಟಿ ಚೆಕ್‌ಲಿಸ್ಟ್‌ನಲ್ಲಿ ವೈದ್ಯಕೀಯ ರೆಫರಲ್ ಹಂತವನ್ನು ಸೇರಿಸಿ'
                  : 'Include medical referral assessment step in Visit Checklist'}
              </span>
            </label>
          </div>
        </section>
      </div>
    </div>
  );
};
