# MaatriCare – ASHA Worker Module (`ASHA Saathi`)

### Digital Pregnancy Monitoring & Maternal Healthcare Support System

MaatriCare is a digital maternal healthcare initiative designed to strengthen pregnancy monitoring and improve coordination between pregnant women and frontline healthcare workers.

This repository implements the **ASHA Worker Module (`ASHA Saathi`)**, built to help Accredited Social Health Activists (ASHAs) manage beneficiary information, monitor pregnancy and postpartum progress, organize home visits, administer guided mental wellness screenings, and coordinate timely medical referrals.

The ASHA module is developed independently and designed for future integration with the Women's Healthcare Module to form one unified maternal healthcare platform.

---

## 1. Problem Statement

ASHA workers play a critical role in supporting pregnant women, coordinating antenatal and postnatal care, and ensuring continuity of maternal healthcare services.

Managing multiple beneficiaries, tracking health updates, remembering follow-up windows, and identifying mothers requiring urgent attention on paper registers is challenging—especially in low-connectivity rural areas.

A centralized, offline-capable digital system streamlines field activities, improves access to beneficiary timelines, and supports organized, timely maternal healthcare delivery.

## 2. Proposed Solution

**ASHA Saathi** provides ASHA workers with a mobile-first, responsive digital interface to manage and monitor pregnant and postpartum women across their care journey:

- Bilingual **English + ಕನ್ನಡ (Kannada)** interface with instant switching and persistent preference, plus English & Kannada voice output (`SpeechSynthesis` with explicit unavailable-voice fallback).
- Dedicated **ASHA Worker Home** landing dashboard with caseload metrics and large touch-friendly navigation cards.
- Centralized registration and management of maternal households with deterministic `sharedPatientId` deduplication.
- Risk-prioritized caseload triage (`Urgent Attention`, `Follow-up Required`, `Routine Monitoring`) with separate obstetric, mental wellness, and administrative follow-up indicators.
- **Government Benefit Distribution Tracker** for eggs, rice, milk, IFA/Calcium, and PMMVY verification with partial/missing flags and immutable correction audit history.
- Smart urgency-first home visit scheduling (Daily, Weekly, Upcoming Week) with consent-verified household visit notifications (explicitly distinguishing In-App, Manual SMS, and unconfigured WhatsApp).
- Guided 10-question Edinburgh Postnatal Depression Scale (EPDS) workflow with immediate Question 10 safety alerts.
- Dedicated Pending Escalations tracking (`Pending`, `Reviewed`, `Resolved`) across PHC, CHC, and District Hospital facilities.
- Verified Government Maternal Information Centre with Play / Pause / Stop Read Aloud and Share with Woman tools.
- Offline-first IndexedDB persistence (`MaatriCareAshaSaathiDB`) with `localStorage` mirror, idempotent offline queue, conflict detection, and MaatriCare API contracts (`src/services/apiContracts.ts`).

## 3. Key Features – ASHA Worker Module (Implemented)

### 3.1 ASHA Home & Bilingual Support (EN + ಕನ್ನಡ)
- [x] Post-login **ASHA Worker Home** with worker profile, assigned Karnataka block, key metrics, and 6 module cards.
- [x] Centralized `en`/`kn` translation dictionary (`src/i18n/translations.ts`) translating all screens, forms, statuses, and alerts.
- [x] Bilingual **Read Aloud** (Play / Pause / Stop) with explicit device Kannada voice detection.

### 3.2 Patient Management & Digital Register
- [x] Register maternal households with validation, registration date, assigned ASHA worker, `sharedPatientId`, and persistent storage.
- [x] Individual patient profiles with household code, pregnancy/postpartum stage, benefit distribution history, and editable home availability.
- [x] Pseudonymous identifiers displayed in general dashboard views for privacy.

### 3.3 Risk-Based Patient Prioritization
- [x] Deterministic sorting by `Urgent Attention` → `Follow-up Required` → `Routine Monitoring`.
- [x] Decoupled indicators on every card: Obstetric Risk, Mental Wellness (EPDS), and Administrative Follow-up Status.
- [x] One-tap **Quick Visit Now** action from any patient card.

### 3.4 Government Benefit Distribution Tracker
- [x] Configurable local maternal nutrition & scheme catalog (Eggs, Fortified Rice, Milk, IFA/Calcium, PMMVY).
- [x] Distribution Dashboard showing Eligible Beneficiaries, Received Full, Partial, Pending/Not Received, and Overdue counts.
- [x] Explicit verification status (never auto-marked `Received` when quantity is 0) and corrections with immutable audit history.

### 3.5 Home Visit Management & Household Notifications
- [x] Schedule new home visits + Daily, Weekly, and Upcoming Week calendar views.
- [x] Suggested earlier appointments for urgent cases (manual ASHA approval required; never auto-rescheduled).
- [x] Urgency-first proximity visit ordering where reliable coordinates exist, with fallback indicators when location data is approximate.
- [x] Consent-verified Household Visit Notification workflow in English & Kannada with honest channel states (`In-App Queued`, `Preview Confirmed (Manual Send)`, and `WhatsApp (Unconfigured)`).

### 3.6 Maternal Mental Wellness Follow-up
- [x] Guided one-question-at-a-time authorized 10-item EPDS questionnaire with validated forward/reverse scoring.
- [x] Immediate Question 10 safety alert banner for any non-zero response.
- [x] Pre-submission answer review, previous vs. current score comparison, and clinically appropriate follow-up reminders.

*Screening results are indicators for further clinical assessment and are not a substitute for professional medical diagnosis.*

### 3.7 Referral & Escalation Management
- [x] Dedicated Pending Escalations module tracking household code, reason, date, priority, facility, status (`Pending`, `Reviewed`, `Resolved`), and notes.
- [x] Full audit history per referral and direct referral creation from EPDS or patient profiles.

## 4. Platform Architecture

| Module | Responsibility |
|---|---|
| Women's Healthcare Module *(Separate Team)* | Beneficiary self-tracking, updates, and healthcare access |
| ASHA Worker Module (`ASHA Saathi`) | Patient management, triage monitoring, home visits, benefit distribution, EPDS follow-ups, and escalations |

## 5. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Noto Sans Kannada |
| State & Offline Storage | IndexedDB (`MaatriCareAshaSaathiDB`) with `localStorage` mirror & idempotent offline sync queue (`src/utils/offlineDb.ts`, `src/utils/sync.ts`) |
| Clinical, Benefit & Scheduling Logic | Modular pure TypeScript engines (`epds.ts`, `triage.ts`, `scheduling.ts`, `benefits.ts`, `sync.ts`, `speech.ts`) |
| API Integration Contracts | Typed endpoint definitions (`/api/auth` through `/api/sync`) and `sharedPatientId` deduplication (`src/services/apiContracts.ts`) |
| Authentication & Privacy | Role-based ASHA Worker session sign-in and PIN-gated (`1234` demo) access for PII & itemized mental wellness records |
| Build & Verification Tools | Vite 8, TypeScript (`tsc --noEmit`), Node built-in test runner (`node:test` via `tsx`), Playwright CLI |

## 6. System Workflow

1. ASHA worker signs into the ASHA Saathi portal (`Worker ID` + `PIN`).
2. The Risk-Prioritized Caseload dashboard displays registered households sorted by urgency.
3. The worker reviews decoupled obstetric, mental wellness, and follow-up indicators or searches by household code.
4. Individual patient profiles provide journey timelines, EPDS score comparisons, visit logs, and pending tasks.
5. Guided EPDS screenings, Quick Visit logs, and Smart Calendar routes are executed—even offline via local drafts.
6. High-risk cases and Question 10 alerts trigger Pending Escalations tracked through `Pending` → `Reviewed` → `Resolved`.
7. Offline records synchronize safely on reconnection without silently overwriting newer server updates.

## 7. Future Integration

Planned integration capabilities with the **Women's Healthcare Module**:
- Bidirectional synchronization of mother-reported symptoms and home availability windows.
- Shared longitudinal maternal health records via standardized household identifiers.
- Direct messaging and verified Government Information card delivery to mothers.

## 8. Project Status

**Current Development:** ASHA Worker Module (`ASHA Saathi`) — Core & Second-Phase Features Implemented

**Integration Status:** Planned (Women's Healthcare Module interoperability designed via household codes & sync snapshots)

## 9. Privacy and Data Security

- Pseudonymous identifiers shown across general dashboards, calendars, and escalation lists.
- Full personal details (full name, phone, address, guardian) and itemized EPDS mental wellness records restricted behind ASHA Authorized Access (`PIN: 1234` for demonstration).
- Exclusively synthetic demonstration data is used throughout the application.

## 10. Contributors

Developed as part of the **HackBites 4.0 – Healthcare Theme** project.

**Project:** MaatriCare – Digital Pregnancy Monitoring System  
**Module:** ASHA Worker Module (`ASHA Saathi`)
