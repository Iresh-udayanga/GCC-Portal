"use client";

import { useMemo, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { formatLKR, getCategoryLabel, getTodayIso } from "../../lib/format";
import {
  Calendar,
  Check,
  FileText,
  Gift,
  Image as ImageIcon,
  Loader2,
  Plus,
  Receipt,
  Trash2,
} from "lucide-react";

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function EventReportsSection({ expenses = [], donations = [] }) {
  const { lang, t, localizedField } = useLanguage();

  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState(getTodayIso());
  const [eventNote, setEventNote] = useState("");

  // Selected existing DB records
  const [selectedExpenseIds, setSelectedExpenseIds] = useState([]);
  const [selectedDonationIds, setSelectedDonationIds] = useState([]);

  // Manual entries (not saved to DB, only for this event report)
  const [manualExpenses, setManualExpenses] = useState([]);
  const [manualDonations, setManualDonations] = useState([]);

  const [newExp, setNewExp] = useState({ title: "", amount: "", note: "" });
  const [newDon, setNewDon] = useState({
    contributor: "",
    purpose: "",
    amount: "",
    isItem: true,
  });

  const [busy, setBusy] = useState(null); // "image" | "pdf" | null

  const toggleExpense = (id) => {
    setSelectedExpenseIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleDonation = (id) => {
    setSelectedDonationIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const addManualExpense = () => {
    if (!newExp.title.trim() || !newExp.amount) return;
    setManualExpenses((prev) => [
      ...prev,
      {
        id: `mexp-${Date.now()}`,
        title: newExp.title.trim(),
        amount: Number(newExp.amount),
        note: newExp.note.trim(),
        source: "manual",
      },
    ]);
    setNewExp({ title: "", amount: "", note: "" });
  };

  const addManualDonation = () => {
    if (!newDon.contributor.trim() || !newDon.purpose.trim()) return;
    if (!newDon.isItem && !newDon.amount) return;
    setManualDonations((prev) => [
      ...prev,
      {
        id: `mdon-${Date.now()}`,
        contributor: newDon.contributor.trim(),
        purpose: newDon.purpose.trim(),
        amount: newDon.isItem ? 0 : Number(newDon.amount),
        isItem: newDon.isItem,
        source: "manual",
      },
    ]);
    setNewDon({ contributor: "", purpose: "", amount: "", isItem: true });
  };

  // Combine selected DB items + manual items
  const allExpenses = useMemo(() => {
    const fromDb = expenses
      .filter((e) => selectedExpenseIds.includes(e.id))
      .map((e) => ({
        id: e.id,
        title: localizedField(e.title_si, e.title_en),
        category: getCategoryLabel(e.category, lang),
        amount: Number(e.amount || 0),
        note: e.notes || e.expense_date || "",
        source: "logged",
      }));
    const fromManual = manualExpenses.map((m) => ({
      id: m.id,
      title: m.title,
      category: lang === "en" ? "Manual" : "අතින් එක් කළ",
      amount: m.amount,
      note: m.note,
      source: "manual",
    }));
    return [...fromDb, ...fromManual];
  }, [expenses, selectedExpenseIds, manualExpenses, lang]);

  const allDonations = useMemo(() => {
    const fromDb = donations
      .filter((d) => selectedDonationIds.includes(d.id))
      .map((d) => ({
        id: d.id,
        contributor: localizedField(d.contributor_name_si, d.contributor_name_en),
        purpose: localizedField(d.purpose_si, d.purpose_en),
        amount: Number(d.amount || 0),
        isItem: Number(d.amount || 0) === 0,
        source: "logged",
      }));
    return [...fromDb, ...manualDonations];
  }, [donations, selectedDonationIds, manualDonations, lang]);

  const cashDonations = allDonations.filter((d) => !d.isItem);
  const itemDonations = allDonations.filter((d) => d.isItem);

  const totalExpenses = allExpenses.reduce((sum, e) => sum + e.amount, 0);
  const totalCashDonations = cashDonations.reduce((sum, d) => sum + d.amount, 0);
  const balance = totalCashDonations - totalExpenses;
  const coveredFromMemberFees = balance < 0 ? Math.abs(balance) : 0;

  const deficitNotice =
    coveredFromMemberFees > 0
      ? lang === "en"
        ? `Shortfall of ${formatLKR(coveredFromMemberFees)} covered from Club Member Fees`
        : `${formatLKR(coveredFromMemberFees)} ක හිඟ මුදල සාමාජික ගාස්තු වලින් පියවා ඇත`
      : "";

  const clubTitle = t.clubName || "Gonagala Cricket Club";
  const displayEventTitle =
    eventTitle.trim() ||
    (lang === "en" ? "Special Event Report" : "විශේෂ අවස්ථා වාර්තාව");
  const reportSubtitle =
    lang === "en"
      ? "Event Expenses & Donations Summary"
      : "උත්සව වියදම් සහ ආධාර සාරාංශය";

  const generatedAt = new Date().toLocaleDateString(
    lang === "en" ? "en-GB" : "si-LK",
    { year: "numeric", month: "short", day: "numeric" }
  );

  // ---------- 1. DOWNLOAD PNG IMAGE ----------
  const handleDownloadImage = async () => {
    setBusy("image");
    try {
      const scale = 2;
      const width = 1080;
      const rowH = 52;
      const headerH = 160;
      const summaryH = 132;
      const deficitH = coveredFromMemberFees > 0 ? 58 : 0;
      const sectionHeaderH = 44;
      const tableHeaderH = 42;
      const footerH = 72;

      const expRows = Math.max(allExpenses.length, 1);
      const cashRows = cashDonations.length > 0 ? cashDonations.length : 0;
      const itemRows = itemDonations.length > 0 ? itemDonations.length : 0;

      let totalH = headerH + summaryH + deficitH + 24;
      totalH += sectionHeaderH + tableHeaderH + expRows * rowH + 28;
      if (cashRows > 0) {
        totalH += sectionHeaderH + tableHeaderH + cashRows * rowH + 28;
      }
      if (itemRows > 0) {
        totalH += sectionHeaderH + tableHeaderH + itemRows * rowH + 28;
      }
      totalH += footerH + 36;

      const canvas = document.createElement("canvas");
      canvas.width = width * scale;
      canvas.height = totalH * scale;
      const ctx = canvas.getContext("2d");
      ctx.scale(scale, scale);

      const fontSans = `'Noto Sans Sinhala', 'Inter', system-ui, -apple-system, sans-serif`;

      // Background
      ctx.fillStyle = "#F4F6F5";
      ctx.fillRect(0, 0, width, totalH);

      // Outer Card
      drawRoundedRect(ctx, 24, 24, width - 48, totalH - 48, 24);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.strokeStyle = "#E5E7EB";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Header Banner
      ctx.save();
      drawRoundedRect(ctx, 24, 24, width - 48, headerH - 16, 24);
      ctx.clip();
      const grad = ctx.createLinearGradient(24, 24, width - 24, headerH);
      grad.addColorStop(0, "#0D4533");
      grad.addColorStop(1, "#145A43");
      ctx.fillStyle = grad;
      ctx.fillRect(24, 24, width - 48, headerH - 16);
      ctx.fillStyle = "#B8924A";
      ctx.fillRect(24, headerH + 2, width - 48, 6);
      ctx.restore();

      const logo = await loadImage("/whitebg.png");
      ctx.beginPath();
      ctx.arc(92, 96, 38, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      if (logo) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(92, 96, 34, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(logo, 58, 62, 68, 68);
        ctx.restore();
      }

      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 26px ${fontSans}`;
      ctx.textBaseline = "middle";
      ctx.fillText(displayEventTitle, 148, 76);

      ctx.fillStyle = "#D1FAE5";
      ctx.font = `500 16px ${fontSans}`;
      ctx.fillText(`${clubTitle} • ${reportSubtitle}`, 148, 112);

      // Date Pill
      ctx.font = `700 16px ${fontSans}`;
      const pillW = Math.max(150, ctx.measureText(eventDate).width + 36);
      drawRoundedRect(ctx, width - 48 - pillW, 72, pillW, 46, 23);
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fill();
      ctx.strokeStyle = "#B8924A";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.fillText(eventDate, width - 48 - pillW / 2, 96);
      ctx.textAlign = "left";

      // KPI Cards
      const kpiY = headerH + 30;
      const gap = 16;
      const kpiW = (width - 96 - gap * 3) / 4;
      const kpis = [
        {
          label: lang === "en" ? "Cash Donations" : "මුදල් ආධාර",
          value: formatLKR(totalCashDonations),
          color: "#0D4533",
          bg: "#ECFDF5",
          border: "#A7F3D0",
        },
        {
          label: lang === "en" ? "Item Donations" : "භාණ්ඩ ආධාර",
          value: String(itemDonations.length),
          color: "#B8924A",
          bg: "#FFFBEB",
          border: "#E5C98B",
        },
        {
          label: t.expenses,
          value: formatLKR(totalExpenses),
          color: "#6B1D2F",
          bg: "#FDF2F4",
          border: "#FBCFE8",
        },
        {
          label: lang === "en" ? "Net Balance" : "ශේෂය",
          value: formatLKR(balance),
          color: balance >= 0 ? "#0D4533" : "#6B1D2F",
          bg: balance >= 0 ? "#F9FAFB" : "#FDF2F4",
          border: balance >= 0 ? "#E5E7EB" : "#FBCFE8",
        },
      ];

      kpis.forEach((k, i) => {
        const x = 48 + i * (kpiW + gap);
        drawRoundedRect(ctx, x, kpiY, kpiW, 92, 14);
        ctx.fillStyle = k.bg;
        ctx.fill();
        ctx.strokeStyle = k.border;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = "#6B7280";
        ctx.font = `600 13px ${fontSans}`;
        ctx.fillText(k.label, x + 16, kpiY + 28);

        ctx.fillStyle = k.color;
        ctx.font = `800 19px ${fontSans}`;
        ctx.fillText(k.value, x + 16, kpiY + 62);
      });

      let y = kpiY + summaryH - 14;
      const tableW = width - 96;

      // Deficit / Member Fee Banner
      if (coveredFromMemberFees > 0) {
        drawRoundedRect(ctx, 48, y, tableW, 44, 10);
        ctx.fillStyle = "#FDF2F4";
        ctx.fill();
        ctx.strokeStyle = "#FBCFE8";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = "#6B1D2F";
        ctx.font = `700 14px ${fontSans}`;
        ctx.textAlign = "center";
        ctx.fillText(deficitNotice, width / 2, y + 23);
        ctx.textAlign = "left";
        y += deficitH;
      }

      // Helper to draw section title + table header
      const drawTableHeader = (title, cols, bg) => {
        ctx.fillStyle = "#111827";
        ctx.font = `700 17px ${fontSans}`;
        ctx.fillText(title, 48, y + 18);
        y += sectionHeaderH;

        drawRoundedRect(ctx, 48, y, tableW, tableHeaderH, 10);
        ctx.fillStyle = bg;
        ctx.fill();

        ctx.fillStyle = "#FFFFFF";
        ctx.font = `700 13px ${fontSans}`;
        cols.forEach((c) => {
          ctx.textAlign = c.align || "left";
          ctx.fillText(c.label, c.x, y + tableHeaderH / 2 + 1);
        });
        ctx.textAlign = "left";
        y += tableHeaderH;
      };

      // Expenses Table
      drawTableHeader(
        lang === "en" ? "1. Expenses" : "1. වියදම්",
        [
          { label: "#", x: 66 },
          { label: lang === "en" ? "Description" : "විස්තරය", x: 108 },
          { label: lang === "en" ? "Category / Note" : "වර්ගය / සටහන", x: 520 },
          { label: t.amountLkr, x: width - 66, align: "right" },
        ],
        "#6B1D2F"
      );

      if (allExpenses.length === 0) {
        ctx.fillStyle = "#6B7280";
        ctx.font = `500 14px ${fontSans}`;
        ctx.fillText(lang === "en" ? "No expenses added" : "වියදම් ඇතුළත් කර නැත", 66, y + rowH / 2);
        y += rowH;
      } else {
        allExpenses.forEach((item, idx) => {
          if (idx % 2 === 1) {
            ctx.fillStyle = "#F9FAFB";
            ctx.fillRect(48, y, tableW, rowH);
          }
          ctx.fillStyle = "#9CA3AF";
          ctx.font = `600 13px ${fontSans}`;
          ctx.fillText(String(idx + 1), 66, y + rowH / 2);

          ctx.fillStyle = "#111827";
          ctx.font = `700 14px ${fontSans}`;
          ctx.fillText(item.title.slice(0, 36), 108, y + rowH / 2);

          ctx.fillStyle = "#6B7280";
          ctx.font = `500 13px ${fontSans}`;
          ctx.fillText((item.note || item.category || "—").slice(0, 30), 520, y + rowH / 2);

          ctx.textAlign = "right";
          ctx.fillStyle = "#6B1D2F";
          ctx.font = `700 14px ${fontSans}`;
          ctx.fillText(formatLKR(item.amount), width - 66, y + rowH / 2);
          ctx.textAlign = "left";
          y += rowH;
        });
      }
      y += 28;

      // Cash Donations Table
      if (cashDonations.length > 0) {
        drawTableHeader(
          lang === "en" ? "2. Cash Donations & Sponsorships" : "2. මුදල් ආධාර සහ අනුග්‍රහ",
          [
            { label: "#", x: 66 },
            { label: lang === "en" ? "Contributor" : "දායකයා", x: 108 },
            { label: lang === "en" ? "Purpose" : "අරමුණ", x: 460 },
            { label: t.amountLkr, x: width - 66, align: "right" },
          ],
          "#0D4533"
        );
        cashDonations.forEach((d, idx) => {
          if (idx % 2 === 1) {
            ctx.fillStyle = "#F9FAFB";
            ctx.fillRect(48, y, tableW, rowH);
          }
          ctx.fillStyle = "#9CA3AF";
          ctx.font = `600 13px ${fontSans}`;
          ctx.fillText(String(idx + 1), 66, y + rowH / 2);

          ctx.fillStyle = "#111827";
          ctx.font = `700 14px ${fontSans}`;
          ctx.fillText(d.contributor.slice(0, 32), 108, y + rowH / 2);

          ctx.fillStyle = "#6B7280";
          ctx.font = `500 13px ${fontSans}`;
          ctx.fillText(d.purpose.slice(0, 34), 460, y + rowH / 2);

          ctx.textAlign = "right";
          ctx.fillStyle = "#0D4533";
          ctx.font = `700 14px ${fontSans}`;
          ctx.fillText(formatLKR(d.amount), width - 66, y + rowH / 2);
          ctx.textAlign = "left";
          y += rowH;
        });
        y += 28;
      }

      // Item Donations Table
      if (itemDonations.length > 0) {
        drawTableHeader(
          lang === "en" ? "Item Donations Received" : "ලැබුණු භාණ්ඩ පරිත්‍යාග",
          [
            { label: "#", x: 66 },
            { label: lang === "en" ? "Contributor" : "දායකයා", x: 108 },
            { label: lang === "en" ? "Item / Description" : "භාණ්ඩය / විස්තරය", x: 460 },
          ],
          "#B8924A"
        );
        itemDonations.forEach((d, idx) => {
          if (idx % 2 === 1) {
            ctx.fillStyle = "#F9FAFB";
            ctx.fillRect(48, y, tableW, rowH);
          }
          ctx.fillStyle = "#9CA3AF";
          ctx.font = `600 13px ${fontSans}`;
          ctx.fillText(String(idx + 1), 66, y + rowH / 2);

          ctx.fillStyle = "#111827";
          ctx.font = `700 14px ${fontSans}`;
          ctx.fillText(d.contributor.slice(0, 32), 108, y + rowH / 2);

          ctx.fillStyle = "#4B5563";
          ctx.font = `600 14px ${fontSans}`;
          ctx.fillText(d.purpose.slice(0, 48), 460, y + rowH / 2);
          y += rowH;
        });
      }

      // Footer
      ctx.fillStyle = "#6B7280";
      ctx.font = `500 12px ${fontSans}`;
      ctx.fillText(`${clubTitle} • ${generatedAt}`, 48, totalH - 42);
      ctx.textAlign = "right";
      ctx.fillStyle = balance >= 0 ? "#0D4533" : "#6B1D2F";
      ctx.font = `700 14px ${fontSans}`;
      ctx.fillText(
        coveredFromMemberFees > 0
          ? `${lang === "en" ? "From Member Fees" : "සාමාජික ගාස්තු වලින්"}: ${formatLKR(coveredFromMemberFees)}`
          : `${lang === "en" ? "Net Balance" : "ශේෂය"}: ${formatLKR(balance)}`,
        width - 48,
        totalH - 42
      );
      ctx.textAlign = "left";

      const link = document.createElement("a");
      const safeName = displayEventTitle.replace(/[^a-zA-Z0-9\u0D80-\u0DFF]+/g, "-");
      link.download = `GCC-Event-${safeName}-${eventDate}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } finally {
      setBusy(null);
    }
  };

  // ---------- 2. DOWNLOAD PDF ----------
  const handleDownloadPdf = () => {
    setBusy("pdf");
    try {
      const origin = window.location.origin;

      const expRowsHtml = allExpenses
        .map(
          (e, i) => `
          <tr>
            <td>${i + 1}</td>
            <td><strong>${e.title}</strong></td>
            <td class="muted">${e.note || e.category || "—"}</td>
            <td class="amt exp">-${formatLKR(e.amount)}</td>
          </tr>`
        )
        .join("");

      const cashRowsHtml = cashDonations
        .map(
          (d, i) => `
          <tr>
            <td>${i + 1}</td>
            <td><strong>${d.contributor}</strong></td>
            <td class="muted">${d.purpose}</td>
            <td class="amt don">+${formatLKR(d.amount)}</td>
          </tr>`
        )
        .join("");

      const itemRowsHtml = itemDonations
        .map(
          (d, i) => `
          <tr>
            <td>${i + 1}</td>
            <td><strong>${d.contributor}</strong></td>
            <td>${d.purpose}</td>
          </tr>`
        )
        .join("");

      const html = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${displayEventTitle}</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&family=Noto+Sans+Sinhala:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Noto Sans Sinhala', 'Inter', sans-serif;
      background: #F4F6F5; color: #111827; padding: 24px;
      -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;
    }
    .sheet { max-width: 900px; margin: 0 auto; background: #fff; border-radius: 18px; border: 1px solid #E5E7EB; overflow: hidden; }
    .header {
      background: linear-gradient(135deg, #0D4533, #145A43); color: #fff;
      padding: 24px 28px; display: flex; justify-content: space-between; align-items: center;
      border-bottom: 5px solid #B8924A;
    }
    .brand { display: flex; align-items: center; gap: 16px; }
    .logo { width: 56px; height: 56px; border-radius: 50%; background: #fff; padding: 4px; object-fit: contain; }
    .brand h1 { font-size: 20px; font-weight: 800; }
    .brand p { font-size: 13px; color: #D1FAE5; margin-top: 2px; }
    .pill { background: rgba(255,255,255,0.16); border: 1.5px solid #B8924A; border-radius: 999px; padding: 8px 16px; font-size: 13px; font-weight: 700; }
    .content { padding: 24px 28px; }
    .note { margin-bottom: 18px; font-size: 13px; color: #4B5563; background: #F9FAFB; padding: 10px 14px; border-radius: 10px; border: 1px solid #E5E7EB; }
    .deficit-banner {
      margin-bottom: 20px; font-size: 13px; font-weight: 700; color: #6B1D2F;
      background: #FDF2F4; padding: 12px 16px; border-radius: 10px;
      border: 1.5px solid #FBCFE8; text-align: center;
    }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 18px; }
    .kpi { border-radius: 12px; padding: 14px; border: 1px solid #E5E7EB; background: #F9FAFB; }
    .kpi.green { background: #ECFDF5; border-color: #A7F3D0; }
    .kpi.gold { background: #FFFBEB; border-color: #E5C98B; }
    .kpi.maroon { background: #FDF2F4; border-color: #FBCFE8; }
    .kpi-label { font-size: 11px; font-weight: 600; color: #6B7280; }
    .kpi-val { font-size: 17px; font-weight: 800; margin-top: 6px; font-variant-numeric: tabular-nums; }
    h2 { font-size: 14px; font-weight: 800; margin: 18px 0 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 12px; }
    th { color: #fff; text-align: left; padding: 10px 12px; font-size: 12px; }
    th.exp { background: #6B1D2F; }
    th.don { background: #0D4533; }
    th.item { background: #B8924A; }
    td { padding: 10px 12px; border-bottom: 1px solid #F3F4F6; }
    tbody tr:nth-child(even) { background: #F9FAFB; }
    .muted { color: #6B7280; font-size: 12px; }
    .amt { text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
    .amt.exp { color: #6B1D2F; }
    .amt.don { color: #0D4533; }
    .footer { display: flex; justify-content: space-between; padding: 16px 28px; background: #F9FAFB; border-top: 1px solid #E5E7EB; font-size: 12px; color: #6B7280; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div class="brand">
        <img class="logo" src="${origin}/whitebg.png" alt="GCC" />
        <div>
          <h1>${displayEventTitle}</h1>
          <p>${clubTitle} • ${reportSubtitle}</p>
        </div>
      </div>
      <div class="pill">${eventDate}</div>
    </div>
    <div class="content">
      ${eventNote.trim() ? `<div class="note">${eventNote.trim()}</div>` : ""}
      <div class="kpis">
        <div class="kpi green"><div class="kpi-label">${lang === "en" ? "Cash Donations" : "මුදල් ආධාර"}</div><div class="kpi-val" style="color:#0D4533">${formatLKR(totalCashDonations)}</div></div>
        <div class="kpi gold"><div class="kpi-label">${lang === "en" ? "Item Donations" : "භාණ්ඩ ආධාර"}</div><div class="kpi-val" style="color:#B8924A">${itemDonations.length}</div></div>
        <div class="kpi maroon"><div class="kpi-label">${t.expenses}</div><div class="kpi-val" style="color:#6B1D2F">${formatLKR(totalExpenses)}</div></div>
        <div class="kpi ${balance < 0 ? "maroon" : ""}"><div class="kpi-label">${lang === "en" ? "Net Balance" : "ශේෂය"}</div><div class="kpi-val" style="color:${balance >= 0 ? "#0D4533" : "#6B1D2F"}">${formatLKR(balance)}</div></div>
      </div>

      ${coveredFromMemberFees > 0 ? `<div class="deficit-banner">${deficitNotice}</div>` : ""}

      <h2>${lang === "en" ? "1. Expenses" : "1. වියදම්"}</h2>
      <table>
        <thead><tr><th class="exp">#</th><th class="exp">${lang === "en" ? "Description" : "විස්තරය"}</th><th class="exp">${lang === "en" ? "Category / Note" : "වර්ගය / සටහන"}</th><th class="exp" style="text-align:right">${t.amountLkr}</th></tr></thead>
        <tbody>${expRowsHtml || `<tr><td colspan="4" class="muted">—</td></tr>`}</tbody>
      </table>

      ${cashDonations.length > 0 ? `
      <h2>${lang === "en" ? "2. Cash Donations & Sponsorships" : "2. මුදල් ආධාර සහ අනුග්‍රහ"}</h2>
      <table>
        <thead><tr><th class="don">#</th><th class="don">${lang === "en" ? "Contributor" : "දායකයා"}</th><th class="don">${lang === "en" ? "Purpose" : "අරමුණ"}</th><th class="don" style="text-align:right">${t.amountLkr}</th></tr></thead>
        <tbody>${cashRowsHtml}</tbody>
      </table>` : ""}

      ${itemDonations.length > 0 ? `
      <h2>${lang === "en" ? "Item Donations Received" : "ලැබුණු භාණ්ඩ පරිත්‍යාග"}</h2>
      <table>
        <thead><tr><th class="item">#</th><th class="item">${lang === "en" ? "Contributor" : "දායකයා"}</th><th class="item">${lang === "en" ? "Item / Description" : "භාණ්ඩය / විස්තරය"}</th></tr></thead>
        <tbody>${itemRowsHtml}</tbody>
      </table>` : ""}
    </div>
    <div class="footer">
      <span>${clubTitle} • ${generatedAt}</span>
      <strong style="color:${balance >= 0 ? "#0D4533" : "#6B1D2F"}">
        ${coveredFromMemberFees > 0
          ? `${lang === "en" ? "From Member Fees" : "සාමාජික ගාස්තු වලින්"}: ${formatLKR(coveredFromMemberFees)}`
          : `${lang === "en" ? "Net Balance" : "ශේෂය"}: ${formatLKR(balance)}`}
      </strong>
    </div>
  </div>
  <script>window.onload = () => setTimeout(() => window.print(), 400);</script>
</body>
</html>`;

      const win = window.open("", "_blank", "width=1024,height=768");
      if (win) {
        win.document.open();
        win.document.write(html);
        win.document.close();
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Event Info + Export Buttons */}
      <div className="space-y-3 rounded-xl border border-gcc-border bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-gcc-text">
            <Calendar className="h-4 w-4 text-gcc-green" />
            {lang === "en" ? "Special Event Report Builder" : "විශේෂ අවස්ථා වාර්තා සාදන්නා"}
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadImage}
              disabled={busy !== null}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-gcc-green/30 bg-gcc-green/5 px-3.5 text-xs font-semibold text-gcc-green hover:bg-gcc-green/10 disabled:opacity-50"
            >
              {busy === "image" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
              <span>{lang === "en" ? "Image (PNG)" : "පින්තූරය (PNG)"}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={busy !== null}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-gcc-border bg-white px-3.5 text-xs font-semibold text-gcc-text hover:bg-gray-50 disabled:opacity-50"
            >
              {busy === "pdf" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4 text-gcc-maroon" />}
              <span>PDF</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="text"
            value={eventTitle}
            onChange={(e) => setEventTitle(e.target.value)}
            placeholder={lang === "en" ? "Event Name (e.g. Ground Cleaning)" : "අවස්ථාවේ නම (උදා: පිට්ටනිය පිරිසිදු කිරීම)"}
            className="min-h-[44px] rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green sm:col-span-2"
          />
          <input
            type="date"
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
            className="min-h-[44px] rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
          />
        </div>

        <input
          type="text"
          value={eventNote}
          onChange={(e) => setEventNote(e.target.value)}
          placeholder={lang === "en" ? "Optional note / summary..." : "සටහනක් (විකල්ප)..."}
          className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
        />

        {/* Live Totals */}
        <div className="grid grid-cols-2 gap-2.5 pt-1 sm:grid-cols-4 tabular-nums">
          <div className="rounded-xl border border-gcc-green/30 bg-gcc-green/5 p-3">
            <p className="text-[11px] text-gcc-muted">{lang === "en" ? "Cash Donations" : "මුදල් ආධාර"}</p>
            <p className="mt-1 text-sm font-bold text-gcc-green">{formatLKR(totalCashDonations)}</p>
          </div>
          <div className="rounded-xl border border-gcc-gold/40 bg-gcc-gold/10 p-3">
            <p className="text-[11px] text-gcc-muted">{lang === "en" ? "Item Donations" : "භාණ්ඩ ආධාර"}</p>
            <p className="mt-1 text-sm font-bold text-gcc-gold">{itemDonations.length}</p>
          </div>
          <div className="rounded-xl border border-gcc-maroon/30 bg-gcc-maroon/5 p-3">
            <p className="text-[11px] text-gcc-muted">{t.expenses}</p>
            <p className="mt-1 text-sm font-bold text-gcc-maroon">{formatLKR(totalExpenses)}</p>
          </div>
          <div className="rounded-xl border border-gcc-border bg-gcc-bg p-3">
            <p className="text-[11px] text-gcc-muted">{lang === "en" ? "Net Balance" : "ශේෂය"}</p>
            <p className={`mt-1 text-sm font-bold ${balance >= 0 ? "text-gcc-green" : "text-gcc-maroon"}`}>
              {formatLKR(balance)}
            </p>
          </div>
        </div>

        {/* Live Deficit Notice */}
        {coveredFromMemberFees > 0 && (
          <div className="rounded-xl border border-gcc-maroon/30 bg-gcc-maroon/10 px-3.5 py-2.5 text-center text-xs font-semibold text-gcc-maroon">
            {deficitNotice}
          </div>
        )}
      </div>

      {/* Add Manual Expense / Item Donation */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Manual Expense */}
        <div className="space-y-3 rounded-xl border border-gcc-border bg-white p-4">
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gcc-maroon">
            <Receipt className="h-4 w-4" />
            {lang === "en" ? "Add Manual Expense" : "වියදමක් අතින් එක් කරන්න"}
          </h3>
          <input
            type="text"
            placeholder={lang === "en" ? "Item / Expense (e.g. Petrol for cutter)" : "වියදම (උදා: තණකොළ කපන මැෂිමට පෙට්‍රල්)"}
            value={newExp.title}
            onChange={(e) => setNewExp((p) => ({ ...p, title: e.target.value }))}
            className="min-h-[42px] w-full rounded-xl border border-gcc-border px-3 text-xs outline-none focus:border-gcc-green"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder={t.amountLkr}
              value={newExp.amount}
              onChange={(e) => setNewExp((p) => ({ ...p, amount: e.target.value }))}
              className="min-h-[42px] rounded-xl border border-gcc-border px-3 text-xs tabular-nums outline-none focus:border-gcc-green"
            />
            <input
              type="text"
              placeholder={lang === "en" ? "Note (optional)" : "සටහන (විකල්ප)"}
              value={newExp.note}
              onChange={(e) => setNewExp((p) => ({ ...p, note: e.target.value }))}
              className="min-h-[42px] rounded-xl border border-gcc-border px-3 text-xs outline-none focus:border-gcc-green"
            />
          </div>
          <button
            type="button"
            onClick={addManualExpense}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-gcc-maroon text-xs font-semibold text-white hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            {lang === "en" ? "Add to Report" : "වාර්තාවට එක් කරන්න"}
          </button>

          {manualExpenses.map((m) => (
            <div key={m.id} className="flex items-center justify-between rounded-lg bg-gcc-bg px-3 py-2 text-xs">
              <span className="font-medium text-gcc-text">{m.title}</span>
              <div className="flex items-center gap-2">
                <span className="font-bold text-gcc-maroon tabular-nums">{formatLKR(m.amount)}</span>
                <button type="button" onClick={() => setManualExpenses((p) => p.filter((x) => x.id !== m.id))}>
                  <Trash2 className="h-3.5 w-3.5 text-gcc-maroon" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Manual Donation / Item Donation */}
        <div className="space-y-3 rounded-xl border border-gcc-border bg-white p-4">
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gcc-gold">
            <Gift className="h-4 w-4" />
            {lang === "en" ? "Add Manual / Item Donation" : "භාණ්ඩ / මුදල් ආධාරයක් එක් කරන්න"}
          </h3>
          <input
            type="text"
            placeholder={lang === "en" ? "Contributor / Donor name" : "දායකයාගේ නම"}
            value={newDon.contributor}
            onChange={(e) => setNewDon((p) => ({ ...p, contributor: e.target.value }))}
            className="min-h-[42px] w-full rounded-xl border border-gcc-border px-3 text-xs outline-none focus:border-gcc-green"
          />
          <input
            type="text"
            placeholder={lang === "en" ? "Item or purpose (e.g. 2L Petrol, Lunch packets)" : "භාණ්ඩය / අරමුණ (උදා: පෙට්‍රල් ලීටර් 2, කෑම පැකට්)"}
            value={newDon.purpose}
            onChange={(e) => setNewDon((p) => ({ ...p, purpose: e.target.value }))}
            className="min-h-[42px] w-full rounded-xl border border-gcc-border px-3 text-xs outline-none focus:border-gcc-green"
          />
          <label className="flex cursor-pointer items-center gap-2 text-xs text-gcc-text">
            <input
              type="checkbox"
              checked={newDon.isItem}
              onChange={(e) => setNewDon((p) => ({ ...p, isItem: e.target.checked, amount: "" }))}
              className="h-4 w-4 accent-gcc-green"
            />
            <span>{t.itemDonationToggle}</span>
          </label>
          {!newDon.isItem && (
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder={t.amountLkr}
              value={newDon.amount}
              onChange={(e) => setNewDon((p) => ({ ...p, amount: e.target.value }))}
              className="min-h-[42px] w-full rounded-xl border border-gcc-border px-3 text-xs tabular-nums outline-none focus:border-gcc-green"
            />
          )}
          <button
            type="button"
            onClick={addManualDonation}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-gcc-green text-xs font-semibold text-white hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            {lang === "en" ? "Add to Report" : "වාර්තාවට එක් කරන්න"}
          </button>

          {manualDonations.map((m) => (
            <div key={m.id} className="flex items-center justify-between rounded-lg bg-gcc-bg px-3 py-2 text-xs">
              <span className="font-medium text-gcc-text">
                {m.contributor} — {m.purpose}
              </span>
              <div className="flex items-center gap-2">
                <span className="font-bold text-gcc-gold tabular-nums">
                  {m.isItem ? t.itemDonationBadge : formatLKR(m.amount)}
                </span>
                <button type="button" onClick={() => setManualDonations((p) => p.filter((x) => x.id !== m.id))}>
                  <Trash2 className="h-3.5 w-3.5 text-gcc-maroon" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Pick from Already Logged Expenses */}
      <div className="rounded-xl border border-gcc-border bg-white p-4">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-gcc-text">
          {lang === "en"
            ? `Select from Logged Expenses (${selectedExpenseIds.length} selected)`
            : `ඇතුළත් කළ වියදම් වලින් තෝරන්න (${selectedExpenseIds.length})`}
        </h3>
        <div className="max-h-60 space-y-1.5 overflow-y-auto">
          {expenses.map((exp) => {
            const checked = selectedExpenseIds.includes(exp.id);
            return (
              <button
                key={exp.id}
                type="button"
                onClick={() => toggleExpense(exp.id)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                  checked
                    ? "border-gcc-maroon/40 bg-gcc-maroon/5"
                    : "border-gcc-border bg-gcc-bg hover:bg-gray-100"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                      checked
                        ? "border-gcc-maroon bg-gcc-maroon text-white"
                        : "border-gcc-border bg-white"
                    }`}
                  >
                    {checked && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <div>
                    <p className="font-semibold text-gcc-text">
                      {localizedField(exp.title_si, exp.title_en)}
                    </p>
                    <p className="text-[11px] text-gcc-muted">{exp.expense_date}</p>
                  </div>
                </div>
                <span className="font-bold text-gcc-maroon tabular-nums">
                  -{formatLKR(exp.amount)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pick from Already Logged Donations */}
      <div className="rounded-xl border border-gcc-border bg-white p-4">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-gcc-text">
          {lang === "en"
            ? `Select from Logged Donations (${selectedDonationIds.length} selected)`
            : `ඇතුළත් කළ ආධාර වලින් තෝරන්න (${selectedDonationIds.length})`}
        </h3>
        <div className="max-h-60 space-y-1.5 overflow-y-auto">
          {donations.map((d) => {
            const checked = selectedDonationIds.includes(d.id);
            const isItem = Number(d.amount) === 0;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => toggleDonation(d.id)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                  checked
                    ? "border-gcc-green/40 bg-gcc-green/5"
                    : "border-gcc-border bg-gcc-bg hover:bg-gray-100"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                      checked
                        ? "border-gcc-green bg-gcc-green text-white"
                        : "border-gcc-border bg-white"
                    }`}
                  >
                    {checked && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <div>
                    <p className="font-semibold text-gcc-text">
                      {localizedField(d.contributor_name_si, d.contributor_name_en)}
                    </p>
                    <p className="text-[11px] text-gcc-muted">
                      {localizedField(d.purpose_si, d.purpose_en)} • {d.received_date}
                    </p>
                  </div>
                </div>
                <span className={`font-bold tabular-nums ${isItem ? "text-gcc-gold" : "text-gcc-green"}`}>
                  {isItem ? t.itemDonationBadge : `+${formatLKR(d.amount)}`}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}