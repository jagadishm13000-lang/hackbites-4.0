import React from 'react';
import { BookOpen, CheckCircle2, HelpCircle, PhoneCall, WifiOff } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export const HelpSupportView: React.FC = () => {
  const { lang, t } = useLanguage();

  const guides =
    lang === 'kn'
      ? [
          {
            step: '1',
            title: 'ಇಂದಿನ ಕಾರ್ಯಗಳು ಮತ್ತು ಭೇಟಿ ಚೆಕ್‌ಲಿಸ್ಟ್',
            desc: 'ಮುಖಪುಟದಲ್ಲಿ "ಇಂದಿನ ಕಾರ್ಯಗಳು" ಪಟ್ಟಿಯಿಂದ "ಭೇಟಿ ಪ್ರಾರಂಭಿಸಿ" ಒತ್ತಿ. 7-ಹಂತದ ಮನೆ ಭೇಟಿ ಚೆಕ್‌ಲಿಸ್ಟ್ ಪೂರ್ಣಗೊಳಿಸಿ ರಕ್ತದೊತ್ತಡ, ಹಿಮೋಗ್ಲೋಬಿನ್ ಮತ್ತು ಟಿಪ್ಪಣಿಗಳನ್ನು ಉಳಿಸಿ.',
          },
          {
            step: '2',
            title: 'ಇಂಟರ್ನೆಟ್ ಇಲ್ಲದೆ ಆಫ್‌ಲೈನ್ ಕೆಲಸ',
            desc: 'ಗ್ರಾಮಗಳಲ್ಲಿ ನೆಟ್‌ವರ್ಕ್ ಇಲ್ಲದಿದ್ದಾಗಲೂ ನೋಂದಣಿ, ಭೇಟಿ ಚೆಕ್‌ಲಿಸ್ಟ್ ಮತ್ತು ಪೌಷ್ಟಿಕಾಂಶ ವಿತರಣೆಗಳನ್ನು ಉಳಿಸಬಹುದು. ನೆಟ್‌ವರ್ಕ್ ಬಂದಾಗ ಸಿಂಕ್ ಬಟನ್ ಒತ್ತಿ.',
          },
          {
            step: '3',
            title: 'EPDS ಮಾನಸಿಕ ಆರೋಗ್ಯ ಪರೀಕ್ಷೆ ಮತ್ತು ರೆಫರಲ್',
            desc: 'ಒಂದೊಂದೇ ಪ್ರಶ್ನೆಯ EPDS ಪರೀಕ್ಷೆ ನಡೆಸಿ. Q10 ಸುರಕ್ಷತಾ ಎಚ್ಚರಿಕೆ ಬಂದರೆ ತಕ್ಷಣ ಪಿಎಚ್‌ಸಿ / ಸಿಎಚ್‌ಸಿ ವೈದ್ಯಾಧಿಕಾರಿಗಳಿಗೆ ರೆಫರಲ್ ರಚಿಸಲಾಗುತ್ತದೆ.',
          },
          {
            step: '4',
            title: 'ಗೌಪ್ಯತೆ ಲಾಕ್ (Privacy Lock)',
            desc: 'ತಾಯಂದಿರ ಫೋನ್ ಸಂಖ್ಯೆ, ಪೂರ್ಣ ಹೆಸರು ಮತ್ತು EPDS ಉತ್ತರಗಳನ್ನು ರಕ್ಷಿಸಲು ಪಿನ್ (1234) ಬಳಸಿ.',
          },
        ]
      : [
          {
            step: '1',
            title: "Start Today's Tasks with the Visit Checklist",
            desc: 'From Home, tap "Start Visit" on any scheduled task. Walk through the 7-step home visit checklist, enter BP/Hb/weight, set the next visit date, and save.',
          },
          {
            step: '2',
            title: 'Work Offline in Low-Connectivity Villages',
            desc: 'Registrations, visit checklists, follow-ups, and benefit distributions save safely on your device when offline. Review conflicts safely once connectivity returns.',
          },
          {
            step: '3',
            title: 'Guided EPDS Screening & Urgent Referrals',
            desc: 'Use the one-question-at-a-time EPDS flow. Any Q10 safety alert or elevated score highlights urgent follow-up and creates a referral to PHC/CHC.',
          },
          {
            step: '4',
            title: 'Privacy Lock Protection',
            desc: 'Keep beneficiary phone numbers, addresses, and itemized EPDS responses protected behind your 4-digit ASHA PIN when sharing screens in public.',
          },
        ];

  const helplines = [
    {
      number: '108',
      title: lang === 'kn' ? 'ತುರ್ತು ಆಂಬ್ಯುಲೆನ್ಸ್ ಸೇವೆ' : 'Emergency Ambulance Service',
      desc: lang === 'kn'
        ? 'ಹೆರಿಗೆ ನೋವು, ತೀವ್ರ ರಕ್ತಸ್ರಾವ ಅಥವಾ ತುರ್ತು ಆಸ್ಪತ್ರೆ ಸಾಗಣೆಗಾಗಿ 24x7 ಉಚಿತ ಸೇವೆ.'
        : '24x7 free transport for labor, hemorrhage, eclampsia, or urgent obstetric emergencies.',
    },
    {
      number: '104',
      title: lang === 'kn' ? 'ಆರೋಗ್ಯ ಸಹಾಯವಾಣಿ (ಕರ್ನಾಟಕ)' : 'Arogya Sahayavani Health Helpline',
      desc: lang === 'kn'
        ? 'ವೈದ್ಯಕೀಯ ಸಲಹೆ ಮತ್ತು ಸರ್ಕಾರಿ ಆಸ್ಪತ್ರೆ ಮಾಹಿತಿಗಾಗಿ ದಿನದ 24 ಗಂಟೆಯೂ ಲಭ್ಯ.'
        : '24x7 medical guidance, maternal health queries, and public facility support.',
    },
    {
      number: '14416',
      title: lang === 'kn' ? 'ಟೆಲಿ-ಮನಸ್ ಮಾನಸಿಕ ಆರೋಗ್ಯ ಸಹಾಯವಾಣಿ' : 'Tele-MANAS Mental Health Helpline',
      desc: lang === 'kn'
        ? 'ತಾಯಂದಿರ ಮಾನಸಿಕ ಒತ್ತಡ ಮತ್ತು ಸುರಕ್ಷತಾ ಎಚ್ಚರಿಕೆಗಳಿಗೆ ಉಚಿತ ಆಪ್ತಸಮಾಲೋಚನೆ.'
        : 'Free 24x7 perinatal mental health counseling and specialist support (also 1800-891-4416).',
    },
  ];

  return (
    <div className="space-y-6" data-testid="help-support-view">
      <section className="bg-white border border-stone-200 rounded-xl p-5">
        <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-[#0F6B5E]" aria-hidden="true" />
          {t('helpTitle')}
        </h2>
        <p className="text-xs sm:text-sm text-stone-600 mt-1">{t('helpSubtitle')}</p>
      </section>

      {/* Quick Step-by-Step Guide */}
      <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
        <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#0F6B5E]" aria-hidden="true" />
          {t('fieldworkGuideHeading')}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {guides.map((g) => (
            <div key={g.step} className="p-4 rounded-xl bg-stone-50 border border-stone-200/80 space-y-1.5">
              <div className="text-xs font-mono font-bold text-[#0F6B5E]">
                {lang === 'kn' ? `ಹಂತ ${g.step}` : `STEP ${g.step}`}
              </div>
              <div className="text-sm font-semibold text-slate-900">{g.title}</div>
              <p className="text-xs text-stone-600 leading-relaxed">{g.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Emergency Helplines */}
      <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
        <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <PhoneCall className="w-4 h-4 text-red-700" aria-hidden="true" />
          {t('emergencyHelplinesHeading')}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {helplines.map((h) => (
            <div key={h.number} className="p-4 rounded-xl bg-red-50/60 border border-red-200 space-y-1.5">
              <a
                href={`tel:${h.number}`}
                className="text-xl font-bold font-mono tabular-nums text-red-800 hover:underline inline-block"
              >
                {h.number}
              </a>
              <div className="text-sm font-semibold text-slate-900">{h.title}</div>
              <p className="text-xs text-stone-700 leading-relaxed">{h.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Honest Messaging / Sync Status Notice */}
      <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
        <h3 className="text-base font-semibold text-slate-900">{t('integrationStatusHeading')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-lg bg-teal-50/70 border border-teal-200 space-y-1">
            <div className="font-semibold text-[#0F6B5E] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              {lang === 'kn' ? 'ಸ್ಥಳೀಯ ಆಫ್‌ಲೈನ್ ಸಂಗ್ರಹಣೆ ಸಕ್ರಿಯ' : 'Local IndexedDB Offline Persistence Active'}
            </div>
            <p className="text-stone-700">
              {lang === 'kn'
                ? 'ಎಲ್ಲಾ ಭೇಟಿಗಳು, ಚೆಕ್‌ಲಿಸ್ಟ್‌ಗಳು ಮತ್ತು ಸೌಲಭ್ಯ ವಿತರಣೆಗಳು ನಿಮ್ಮ ಸಾಧನದಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿ ಸಂಗ್ರಹವಾಗುತ್ತವೆ.'
                : 'All visit checklists, patient updates, and benefit records persist locally across reloads.'}
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-amber-50/70 border border-amber-200 space-y-1">
            <div className="font-semibold text-amber-900 flex items-center gap-1.5">
              <WifiOff className="w-4 h-4" aria-hidden="true" />
              {lang === 'kn' ? 'WhatsApp Business ಗೇಟ್‌ವೇ ಸಂಪರ್ಕಿತವಾಗಿಲ್ಲ' : 'WhatsApp Gateway Not Configured'}
            </div>
            <p className="text-amber-900/90">
              {lang === 'kn'
                ? 'ಕುಟುಂಬ ಸೂಚನೆಗಳಿಗಾಗಿ "In-App Reminder", "Copy Bilingual Text" ಅಥವಾ ನಿಮ್ಮ ಫೋನಿನ SMS ಆ್ಯಪ್ ಬಳಸಿ.'
                : 'Use In-App Reminders, Copy Bilingual Text, or Manual Device SMS to notify households until a PHC WhatsApp gateway is provisioned.'}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
