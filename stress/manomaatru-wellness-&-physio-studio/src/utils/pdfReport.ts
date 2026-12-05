import { jsPDF } from "jspdf";
import type { SessionReportData } from "../types";

const REPORTS_STORAGE_KEY = "manomaatru_session_reports_v1";

export function loadSavedReports(): SessionReportData[] {
  try {
    const raw = localStorage.getItem(REPORTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SessionReportData[]) : [];
  } catch {
    return [];
  }
}

export function saveReportToHistory(report: SessionReportData): SessionReportData[] {
  const existing = loadSavedReports();
  // Store lightweight metadata + thumbnail (drop oversized snapshot from older records if needed)
  const sanitized: SessionReportData = {
    ...report,
    snapshotDataUrl: report.snapshotDataUrl ?? null,
  };
  const updated = [sanitized, ...existing.filter((r) => r.id !== report.id)].slice(
    0,
    10
  );
  try {
    localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Fallback without snapshot if localStorage quota exceeded
    const compact = updated.map((r, idx) =>
      idx === 0 ? { ...r, snapshotDataUrl: null } : { ...r, snapshotDataUrl: null }
    );
    try {
      localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage failure
    }
  }
  return updated;
}

function formatDuration(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = Math.round(sec % 60);
  return `${mins}m ${String(rem).padStart(2, "0")}s`;
}

export function generateSessionPdf(report: SessionReportData): void {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;

  // 1. Branded Forest Teal Header (#0F4C5C)
  doc.setFillColor(15, 76, 92);
  doc.rect(0, 0, pageWidth, 34, "F");

  // Vector Logo Emblem (Geometric Maternal Care Lotus Crest)
  doc.setDrawColor(232, 241, 239);
  doc.setFillColor(232, 241, 239);
  doc.circle(24, 17, 7.5, "S");
  doc.setLineWidth(0.7);
  doc.ellipse(24, 17, 2.8, 5.2, "S");
  doc.ellipse(21.4, 18.2, 2.2, 4.2, "S");
  doc.ellipse(26.6, 18.2, 2.2, 4.2, "S");

  // App Title & Subtitle
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("ManoMaatru Wellness & Physio Studio", 36, 15.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(220, 236, 232);
  doc.text(
    "Prenatal & Postpartum Physiotherapy Session Report",
    36,
    22
  );

  // Right-aligned Report Date & ID
  const dateObj = new Date(report.sessionDateIso);
  const formattedDate = isNaN(dateObj.getTime())
    ? report.sessionDateIso
    : dateObj.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      });
  doc.setFontSize(8.5);
  doc.setTextColor(232, 241, 239);
  doc.text(formattedDate, pageWidth - margin, 15.5, { align: "right" });
  doc.text(`ID: ${report.id.slice(0, 12).toUpperCase()}`, pageWidth - margin, 21.5, {
    align: "right",
  });

  let y = 42;

  // 2. Participant & Exercise Metadata Box (#FAF9F6 with #E5E7EB border)
  doc.setFillColor(250, 249, 246);
  doc.setDrawColor(229, 231, 235);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, y, contentWidth, 34, 2.5, 2.5, "FD");

  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.text("PARTICIPANT", margin + 5, y + 7);
  doc.text("MATERNAL STAGE", margin + 65, y + 7);
  doc.text("STATUS", margin + 132, y + 7);

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10.5);
  doc.setFont("helvetica", "bold");
  doc.text(report.userName.trim() || "Studio Participant", margin + 5, y + 13);
  doc.setFont("helvetica", "normal");
  doc.text(report.stage, margin + 65, y + 13);

  if (report.completionStatus === "Completed") {
    doc.setTextColor(15, 76, 92);
  } else {
    doc.setTextColor(180, 83, 9);
  }
  doc.setFont("helvetica", "bold");
  doc.text(report.completionStatus, margin + 132, y + 13);

  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.text("EXERCISE PROTOCOL", margin + 5, y + 22);
  doc.text("SESSION DURATION", margin + 132, y + 22);

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10.5);
  doc.setFont("helvetica", "bold");
  doc.text(
    `${report.exerciseName} (${report.sanskritName})`,
    margin + 5,
    y + 28
  );
  doc.setFont("helvetica", "normal");
  doc.text(formatDuration(report.durationSeconds), margin + 132, y + 28);

  y += 41;

  // 3. Three Performance KPI Boxes (#E8F1EF Muted Sage)
  const kpiGap = 4;
  const kpiW = (contentWidth - kpiGap * 2) / 3;
  const kpis = [
    {
      label: "COMPLETED REPETITIONS",
      value: `${report.completedReps} / ${report.targetReps}`,
    },
    {
      label: "AVERAGE ALIGNMENT SCORE",
      value:
        report.averageAlignmentScore !== null
          ? `${report.averageAlignmentScore}%`
          : "Not scored",
    },
    {
      label: "BEST ALIGNMENT SCORE",
      value:
        report.bestAlignmentScore !== null
          ? `${report.bestAlignmentScore}%`
          : "Not scored",
    },
  ];

  kpis.forEach((k, idx) => {
    const x = margin + idx * (kpiW + kpiGap);
    doc.setFillColor(232, 241, 239);
    doc.setDrawColor(187, 214, 208);
    doc.roundedRect(x, y, kpiW, 21, 2, 2, "FD");

    doc.setTextColor(15, 76, 92);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text(k.label, x + 4.5, y + 7);

    doc.setTextColor(30, 41, 59);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(k.value, x + 4.5, y + 16);
  });

  y += 28;

  // 4. Joint Angle Measurements + Optional Snapshot Row
  const hasSnapshot = Boolean(report.snapshotDataUrl);
  const tableWidth = hasSnapshot ? contentWidth * 0.56 : contentWidth;

  doc.setTextColor(15, 76, 92);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("Camera-Estimated Joint Angles (2D Snapshot)", margin, y);

  if (hasSnapshot) {
    doc.text("Posture Tracking Snapshot", margin + tableWidth + 6, y);
  }

  y += 3.5;

  const angleRows: [string, string][] = [
    [
      "Spine / Torso Inclination",
      report.jointAngles.spineAngle !== null
        ? `${report.jointAngles.spineAngle} deg`
        : "Not visible",
    ],
    [
      "Shoulder Symmetry Tilt",
      report.jointAngles.shoulderTilt !== null
        ? `${report.jointAngles.shoulderTilt} deg`
        : "Not visible",
    ],
    [
      "Shoulder Angle",
      report.jointAngles.shoulderAngle !== null
        ? `${report.jointAngles.shoulderAngle} deg`
        : "Not visible",
    ],
    [
      "Elbow Angle",
      report.jointAngles.elbowAngle !== null
        ? `${report.jointAngles.elbowAngle} deg`
        : "Not visible",
    ],
    [
      "Hip Angle",
      report.jointAngles.hipAngle !== null
        ? `${report.jointAngles.hipAngle} deg`
        : "Not visible",
    ],
    [
      "Knee Flexion Angle",
      report.jointAngles.kneeFlexion !== null
        ? `${report.jointAngles.kneeFlexion} deg`
        : "Not visible",
    ],
    [
      "Neck Inclination",
      report.jointAngles.neckInclination !== null
        ? `${report.jointAngles.neckInclination} deg`
        : "Not visible",
    ],
  ];

  const rowH = 7;
  angleRows.forEach(([metric, val], idx) => {
    const rowY = y + idx * rowH;
    if (idx % 2 === 0) {
      doc.setFillColor(250, 249, 246);
    } else {
      doc.setFillColor(255, 255, 255);
    }
    doc.setDrawColor(229, 231, 235);
    doc.rect(margin, rowY, tableWidth, rowH, "FD");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.8);
    doc.setTextColor(51, 65, 85);
    doc.text(metric, margin + 3.5, rowY + 4.8);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(val === "Not visible" ? 148 : 15, val === "Not visible" ? 163 : 76, val === "Not visible" ? 184 : 92);
    doc.text(val, margin + tableWidth - 3.5, rowY + 4.8, { align: "right" });
  });

  if (hasSnapshot && report.snapshotDataUrl) {
    const snapX = margin + tableWidth + 6;
    const snapW = contentWidth - tableWidth - 6;
    const snapH = angleRows.length * rowH;
    doc.setFillColor(20, 33, 38);
    doc.setDrawColor(229, 231, 235);
    doc.roundedRect(snapX, y, snapW, snapH, 2, 2, "FD");
    try {
      doc.addImage(
        report.snapshotDataUrl,
        "JPEG",
        snapX + 1.5,
        y + 1.5,
        snapW - 3,
        snapH - 3,
        undefined,
        "FAST"
      );
    } catch {
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(8);
      doc.text("Snapshot preview unavailable", snapX + 6, y + snapH / 2);
    }
  }

  y += angleRows.length * rowH + 9;

  // 5. Posture Correction Feedback & Improvement Observations
  doc.setTextColor(15, 76, 92);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("Posture Correction Feedback & Progress", margin, y);
  y += 5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  const obsLines = doc.splitTextToSize(
    `Improvement Observation: ${report.improvementObservation}`,
    contentWidth
  );
  doc.text(obsLines, margin, y);
  y += obsLines.length * 4.6 + 3;

  const feedbackList =
    report.correctionFeedback.length > 0
      ? report.correctionFeedback.slice(0, 5)
      : ["No major alignment corrections triggered during tracked frames."];

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.setTextColor(51, 65, 85);
  feedbackList.forEach((item) => {
    const wrapped = doc.splitTextToSize(`- ${item}`, contentWidth - 4);
    doc.text(wrapped, margin + 2, y);
    y += wrapped.length * 4.4 + 1.5;
  });

  y += 4;

  // 6. Important Safety Notes Box (#FDF3F1 Terracotta alert)
  const safetyFullText = `${report.safetyNotes} Educational guidance only — consult your OB-GYN or pelvic floor physiotherapist before starting any exercise routine, especially after a C-section or high-risk pregnancy diagnosis. A camera posture score does not certify medical safety.`;
  const safetyLines = doc.splitTextToSize(safetyFullText, contentWidth - 10);
  const boxH = Math.max(24, safetyLines.length * 4.4 + 13);

  // Keep inside page margin
  const safeBoxY = Math.min(y, 285 - boxH);

  doc.setFillColor(253, 243, 241);
  doc.setDrawColor(233, 197, 189);
  doc.setLineWidth(0.5);
  doc.roundedRect(margin, safeBoxY, contentWidth, boxH, 2.5, 2.5, "FD");

  doc.setTextColor(200, 75, 49);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.8);
  doc.text("IMPORTANT CLINICAL SAFETY NOTES", margin + 5, safeBoxY + 7);

  doc.setTextColor(143, 45, 24);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.3);
  doc.text(safetyLines, margin + 5, safeBoxY + 12.5);

  // Footer
  doc.setTextColor(148, 163, 184);
  doc.setFontSize(7.5);
  doc.text(
    "Generated by ManoMaatru Wellness & Physio Studio",
    pageWidth / 2,
    291,
    { align: "center" }
  );

  const safeName = report.exerciseName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const dateSlug = new Date(report.sessionDateIso).toISOString().slice(0, 10);
  doc.save(`manomaatru-${safeName}-${dateSlug}.pdf`);
}
