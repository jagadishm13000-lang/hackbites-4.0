import { useEffect, useRef, useState } from 'react';
import { Bell, CalendarDays, Check, Minus, Plus, X } from 'lucide-react';
import type { PregnancyProfile, UltrasoundReport } from '../types/pregnancy';
import {
  computeDueDateFromGestation,
  computeGestationFromDueDate,
  formatDateDisplay,
  getTrimesterLabel,
} from '../lib/clinical';

interface TopHeaderProps {
  profile: PregnancyProfile;
  reports: UltrasoundReport[];
  onSaveProfile: (updated: {
    motherName: string;
    gestationalWeeks: number;
    gestationalDays: number;
    dueDate: string;
  }) => Promise<void>;
  onScrollToUpload: () => void;
}

const AVATAR_PATH = '/src/assets/images/profile_mother_avatar_1796473249084.jpg';

export default function TopHeader({
  profile,
  reports,
  onSaveProfile,
  onScrollToUpload,
}: TopHeaderProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const [motherName, setMotherName] = useState(profile.motherName);
  const [weeks, setWeeks] = useState(profile.gestationalWeeks);
  const [days, setDays] = useState(profile.gestationalDays);
  const [dueDate, setDueDate] = useState(profile.dueDate);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [inlineWeekInput, setInlineWeekInput] = useState(String(profile.gestationalWeeks));
  const [inlineDay, setInlineDay] = useState(profile.gestationalDays);
  const [inlineDueDate, setInlineDueDate] = useState(profile.dueDate);
  const [inlineSaving, setInlineSaving] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);

  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMotherName(profile.motherName);
    setWeeks(profile.gestationalWeeks);
    setDays(profile.gestationalDays);
    setDueDate(profile.dueDate);
    setInlineWeekInput(String(profile.gestationalWeeks));
    setInlineDay(profile.gestationalDays);
    setInlineDueDate(profile.dueDate);
  }, [profile]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
    }
    if (showNotifications) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showNotifications]);

  const displayWeeks = profile.gestationalWeeks;
  const displayDays = profile.gestationalDays;
  const totalElapsedDays = Math.max(0, Math.min(280, displayWeeks * 7 + displayDays));
  const progressPercent = Math.round((totalElapsedDays / 280) * 100);
  const daysRemaining = Math.max(0, 280 - totalElapsedDays);
  const trimester = getTrimesterLabel(displayWeeks);

  const handleWeeksDaysChange = (nextWeeks: number, nextDays: number) => {
    const clampedW = Math.max(4, Math.min(42, nextWeeks));
    const clampedD = Math.max(0, Math.min(6, nextDays));
    setWeeks(clampedW);
    setDays(clampedD);
    setDueDate(computeDueDateFromGestation(clampedW, clampedD));
  };

  const handleDueDateChange = (nextDueDate: string) => {
    setDueDate(nextDueDate);
    if (/^\d{4}-\d{2}-\d{2}$/.test(nextDueDate)) {
      const derived = computeGestationFromDueDate(nextDueDate);
      setWeeks(Math.max(4, Math.min(42, derived.weeks)));
      setDays(derived.days);
    }
  };

  const handleSubmitProfile = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      await onSaveProfile({
        motherName: motherName.trim() || 'Clara',
        gestationalWeeks: weeks,
        gestationalDays: days,
        dueDate,
      });
      setShowProfileModal(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not update schedule.');
    } finally {
      setSaving(false);
    }
  };

  const parsedInlineWeek = (() => {
    const n = Number(inlineWeekInput);
    if (!Number.isFinite(n)) return profile.gestationalWeeks;
    return Math.max(4, Math.min(42, Math.round(n)));
  })();

  const hasInlineChanges =
    parsedInlineWeek !== profile.gestationalWeeks ||
    inlineDay !== profile.gestationalDays ||
    inlineDueDate !== profile.dueDate;

  const persistInlineSchedule = async (nextW: number, nextD: number, nextDue: string) => {
    setInlineSaving(true);
    setInlineError(null);
    try {
      await onSaveProfile({
        motherName: profile.motherName || 'Clara',
        gestationalWeeks: nextW,
        gestationalDays: nextD,
        dueDate: nextDue,
      });
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : 'Could not update pregnancy schedule.');
    } finally {
      setInlineSaving(false);
    }
  };

  const handleInlineWeekInputChange = (raw: string) => {
    setInlineWeekInput(raw);
    setInlineError(null);
    const n = Number(raw);
    if (raw.trim() !== '' && Number.isFinite(n) && n >= 4 && n <= 42) {
      const clampedW = Math.round(n);
      setInlineDueDate(computeDueDateFromGestation(clampedW, inlineDay));
    }
  };

  const handleStepWeek = async (delta: number) => {
    const nextW = Math.max(4, Math.min(42, parsedInlineWeek + delta));
    const nextDue = computeDueDateFromGestation(nextW, inlineDay);
    setInlineWeekInput(String(nextW));
    setInlineDueDate(nextDue);
    await persistInlineSchedule(nextW, inlineDay, nextDue);
  };

  const handleSelectInlineDay = async (nextD: number) => {
    const clampedD = Math.max(0, Math.min(6, nextD));
    const nextDue = computeDueDateFromGestation(parsedInlineWeek, clampedD);
    setInlineDay(clampedD);
    setInlineWeekInput(String(parsedInlineWeek));
    setInlineDueDate(nextDue);
    await persistInlineSchedule(parsedInlineWeek, clampedD, nextDue);
  };

  const handleInlineSave = async () => {
    const nextW = parsedInlineWeek;
    const nextD = Math.max(0, Math.min(6, inlineDay));
    const nextDue = /^\d{4}-\d{2}-\d{2}$/.test(inlineDueDate)
      ? inlineDueDate
      : computeDueDateFromGestation(nextW, nextD);
    setInlineWeekInput(String(nextW));
    setInlineDueDate(nextDue);
    await persistInlineSchedule(nextW, nextD, nextDue);
  };

  const notifications = [
    reports.length === 0
      ? {
          id: 'upload-first',
          title: 'Upload your first ultrasound report',
          detail:
            'Add a PDF or image scan to extract biometric measurements and build your growth chart.',
          actionLabel: 'Go to Upload',
          onAction: () => {
            setShowNotifications(false);
            onScrollToUpload();
          },
        }
      : {
          id: 'latest-scan',
          title: `Latest report: ${reports[0].reportName}`,
          detail: `Uploaded ${formatDateDisplay(reports[0].uploadDate)}. Review measurements with your OB-GYN at your next visit.`,
          actionLabel: null,
          onAction: undefined,
        },
    {
      id: 'medical-reminder',
      title: 'Clinical consultation reminder',
      detail:
        '3D visualizations and AI explanations are educational companions. Always confirm clinical care with your doctor or midwife.',
      actionLabel: null,
      onAction: undefined,
    },
  ];

  const initials = (profile.motherName || 'C')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      {/* Top Navigation Bar */}
      <nav
        aria-label="Primary navigation"
        className="sticky top-0 z-30 bg-[#FDF2F2]/90 backdrop-blur-md border-b border-white/80"
      >
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-end gap-6">
          {/* Notifications & Profile Avatar */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setShowNotifications((s) => !s)}
                aria-label="Notifications"
                aria-expanded={showNotifications}
                className="w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-white flex items-center justify-center text-[#3C2F37] shadow-xs transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-2.5 w-80 sm:w-96 rounded-3xl bg-white border border-[#F3DFE7] shadow-xl p-5 z-40 space-y-3.5">
                  <div className="flex items-center justify-between border-b border-[#F8EBF0] pb-2.5">
                    <span className="text-xs font-semibold text-[#221A20]">
                      Updates &amp; Reminders
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowNotifications(false)}
                      aria-label="Close notifications"
                      className="p-1 rounded-full text-[#7C6A75] hover:bg-[#FCF0F4] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-3">
                    {notifications.map((n) => (
                      <div key={n.id} className="space-y-1 text-xs">
                        <p className="font-semibold text-[#221A20]">{n.title}</p>
                        <p className="text-[#6E5D67] leading-relaxed">{n.detail}</p>
                        {n.actionLabel && n.onAction && (
                          <button
                            type="button"
                            onClick={n.onAction}
                            className="text-[#E8476E] font-medium hover:underline pt-0.5 cursor-pointer"
                          >
                            {n.actionLabel}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              aria-label="Edit pregnancy profile"
              title="Edit pregnancy profile & due date"
              className="w-9 h-9 rounded-full overflow-hidden border-2 border-white bg-[#FCE2EA] flex items-center justify-center shrink-0 shadow-xs hover:ring-2 hover:ring-[#F7B6C8] transition-all cursor-pointer"
            >
              {!avatarFailed ? (
                <img
                  src={AVATAR_PATH}
                  alt={profile.motherName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xs font-semibold text-[#E8476E]">{initials}</span>
              )}
            </button>
          </div>
        </div>
      </nav>

      {/* Top Dashboard Pregnancy Journey Summary Card */}
      <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <header className="glass-surface rounded-[28px] p-6 sm:p-8 space-y-6">
          {/* Greeting & Countdown Highlight */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#E8476E]">
                {trimester} · {profile.motherName}
              </p>
              <h1 className="text-2xl sm:text-[32px] font-display font-medium text-[#221A20] tracking-tight leading-tight">
                Welcome to Your Pregnancy Journey
              </h1>
            </div>

            <div className="flex items-center gap-3 self-start sm:self-end rounded-2xl bg-white/75 border border-white px-4 py-2.5 shrink-0">
              <span className="text-2xl sm:text-3xl font-display font-semibold text-[#E8476E] tabular-nums leading-none">
                {daysRemaining}
              </span>
              <div>
                <p className="text-xs font-semibold text-[#221A20] leading-tight">days remaining</p>
                <p className="text-[11px] text-[#7A6973] tabular-nums mt-0.5">
                  Week {displayWeeks}, Day {displayDays} · {progressPercent}%
                </p>
              </div>
            </div>
          </div>

          {/* Spacious Full-Width Progress Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#7A6973] tabular-nums">
              <span>Week 4</span>
              <span className="hidden sm:inline">Week 14 · 2nd Trimester</span>
              <span className="hidden sm:inline">Week 28 · 3rd Trimester</span>
              <span className="font-medium text-[#221A20]">Week 40 ({progressPercent}%)</span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Pregnancy progress"
              className="w-full h-3.5 rounded-full progress-track-hatched overflow-hidden p-0.5"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FF7B98] to-[#F04E75] transition-all duration-500 flex items-center justify-end pr-1"
                style={{ width: `${Math.max(6, Math.min(100, progressPercent))}%` }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-white/90" />
              </div>
            </div>
          </div>

          {/* Direct, Easy-to-Use Pregnancy Week & Day Controls */}
          <div className="pt-5 border-t border-white/80 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
              {/* Pregnancy Week Stepper + Direct Input */}
              <div className="rounded-2xl bg-white/75 border border-white p-4 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="inline-pregnancy-week"
                    className="text-xs font-semibold text-[#3C2F37]"
                  >
                    Pregnancy Week
                  </label>
                  <span className="text-[11px] text-[#8B7883]">4 to 42 wks</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={inlineSaving || parsedInlineWeek <= 4}
                    onClick={() => void handleStepWeek(-1)}
                    aria-label="Decrease pregnancy week"
                    className="w-10 h-10 rounded-xl bg-[#FDF0F4] hover:bg-[#FCE0E9] disabled:opacity-40 text-[#E8476E] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    id="inline-pregnancy-week"
                    type="number"
                    min={4}
                    max={42}
                    value={inlineWeekInput}
                    onChange={(e) => handleInlineWeekInputChange(e.target.value)}
                    onBlur={() => setInlineWeekInput(String(parsedInlineWeek))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleInlineSave();
                    }}
                    className="w-full h-10 rounded-xl border border-[#ECDCE3] bg-white px-3 text-center text-base font-semibold text-[#221A20] tabular-nums focus:outline-none focus:border-[#F04E75]"
                  />
                  <button
                    type="button"
                    disabled={inlineSaving || parsedInlineWeek >= 42}
                    onClick={() => void handleStepWeek(1)}
                    aria-label="Increase pregnancy week"
                    className="w-10 h-10 rounded-xl bg-[#FDF0F4] hover:bg-[#FCE0E9] disabled:opacity-40 text-[#E8476E] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  {hasInlineChanges && (
                    <button
                      type="button"
                      disabled={inlineSaving}
                      onClick={() => void handleInlineSave()}
                      className="h-10 px-3.5 rounded-xl bg-[#F04E75] hover:bg-[#DD3E65] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {inlineSaving ? 'Saving…' : 'Save'}
                    </button>
                  )}
                </div>
              </div>

              {/* Extra Days One-Tap Selector */}
              <div className="rounded-2xl bg-white/75 border border-white p-4 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#3C2F37]">Extra Days</span>
                  <span className="text-[11px] text-[#8B7883]">+{inlineDay}d</span>
                </div>
                <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Gestational extra days">
                  {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                    <button
                      key={d}
                      type="button"
                      disabled={inlineSaving}
                      onClick={() => void handleSelectInlineDay(d)}
                      aria-pressed={inlineDay === d}
                      className={`h-10 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                        inlineDay === d
                          ? 'bg-[#F04E75] text-white shadow-xs'
                          : 'bg-white border border-[#EFE2E8] text-[#5A4A53] hover:bg-[#FDF0F4]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {inlineError && (
              <p className="text-xs text-[#C42D52] bg-[#FFF0F4] border border-[#F7C6D4] rounded-xl px-3.5 py-2">
                {inlineError}
              </p>
            )}
          </div>
        </header>
      </div>

      {/* Edit Pregnancy Week & Due Date Modal */}
      {showProfileModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Update Pregnancy Week and Due Date"
          className="fixed inset-0 z-50 bg-[#2A1D24]/40 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-[28px] border border-[#F3E1E8] shadow-2xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-[#F04E75]" />
                <h2 className="text-lg font-display font-medium text-[#221A20]">
                  Pregnancy Schedule
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-full text-[#7A6973] hover:bg-[#FCF0F4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {saveError && (
              <p className="text-xs text-[#C42D52] bg-[#FFF0F4] border border-[#F7C6D4] rounded-2xl p-3">
                {saveError}
              </p>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5A4A53] mb-1">
                  Your Name
                </label>
                <input
                  type="text"
                  value={motherName}
                  onChange={(e) => setMotherName(e.target.value)}
                  className="w-full rounded-2xl border border-[#ECDCE3] px-3.5 py-2.5 text-sm text-[#221A20] focus:outline-none focus:border-[#F04E75]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5A4A53] mb-1">
                    Current Week (4–42)
                  </label>
                  <input
                    type="number"
                    min={4}
                    max={42}
                    value={weeks}
                    onChange={(e) => handleWeeksDaysChange(Number(e.target.value), days)}
                    className="w-full rounded-2xl border border-[#ECDCE3] px-3.5 py-2.5 text-sm text-[#221A20] tabular-nums focus:outline-none focus:border-[#F04E75]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A4A53] mb-1">
                    Day (0–6)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={6}
                    value={days}
                    onChange={(e) => handleWeeksDaysChange(weeks, Number(e.target.value))}
                    className="w-full rounded-2xl border border-[#ECDCE3] px-3.5 py-2.5 text-sm text-[#221A20] tabular-nums focus:outline-none focus:border-[#F04E75]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5A4A53] mb-1">
                  Estimated Delivery Date (EDD)
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => handleDueDateChange(e.target.value)}
                  className="w-full rounded-2xl border border-[#ECDCE3] px-3.5 py-2.5 text-sm text-[#221A20] tabular-nums focus:outline-none focus:border-[#F04E75]"
                />
                <p className="text-[11px] text-[#7A6973] mt-1.5">
                  Changing either your week or due date updates both automatically and adjusts the 3D visualization.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#F7E8EE]">
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="px-4 py-2 rounded-full border border-[#ECDCE3] text-xs font-medium text-[#5A4A53] hover:bg-[#FCF4F7] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSubmitProfile()}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#F04E75] hover:bg-[#DD3E65] disabled:opacity-60 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
