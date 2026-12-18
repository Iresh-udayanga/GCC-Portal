"use client";

import { useState } from "react";
import { Download, FileText, Image as ImageIcon, Loader2 } from "lucide-react";
import { formatLKR, getMonthName } from "../../lib/format";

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

export function MonthlyFeesExportButton({
  members,
  paymentsByMember,
  selectedYear,
  selectedMonth,
  lang,
  t,
  localizedField,
}) {
  const [busy, setBusy] = useState(null); // "image" | "pdf" | null

  const monthName = getMonthName(selectedMonth, lang);
  const clubTitle = t.clubName || "Gonagala Cricket Club";
  const reportTitle =
    lang === "en"
      ? "Monthly Membership Fees Report"
      : "මාසික සාමාජික ගාස්තු වාර්තාව";

  const rows = members.map((m, idx) => {
    const rec = paymentsByMember[m.id]?.[selectedMonth] || null;
    return {
      no: idx + 1,
      name: localizedField(m.display_name_si, m.display_name_en) || "-",
      phone: m.phone_number || "",
      paid: Boolean(rec),
      amount: rec ? Number(rec.amount || 0) : 0,
      date: rec?.payment_date || "",
      method: rec
        ? rec.payment_method === "bank_transfer"
          ? t.bankTransfer
          : t.cash
        : "",
    };
  });

  const totalMembers = rows.length;
  const paidRows = rows.filter((r) => r.paid);
  const paidCount = paidRows.length;
  const pendingCount = totalMembers - paidCount;
  const totalCollected = paidRows.reduce((sum, r) => sum + r.amount, 0);
  const paidPercent =
    totalMembers > 0 ? Math.round((paidCount / totalMembers) * 100) : 0;

  const generatedAt = new Date().toLocaleDateString(
    lang === "en" ? "en-GB" : "si-LK",
    { year: "numeric", month: "short", day: "numeric" }
  );

  // ---------- 1. DOWNLOAD HIGH-RES MODERN PNG IMAGE ----------
  const handleDownloadImage = async () => {
    setBusy("image");
    try {
      const scale = 2; // Retina crisp quality
      const width = 1080;
      const pad = 48;
      const rowHeight = 58;
      const headerHeight = 160;
      const summaryHeight = 136;
      const progressHeight = 44;
      const tableHeaderHeight = 48;
      const footerHeight = 68;
      const height =
        headerHeight +
        summaryHeight +
        progressHeight +
        tableHeaderHeight +
        Math.max(rows.length, 1) * rowHeight +
        footerHeight +
        pad;

      const canvas = document.createElement("canvas");
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext("2d");
      ctx.scale(scale, scale);

      const fontSans = `'Noto Sans Sinhala', 'Inter', system-ui, -apple-system, sans-serif`;

      // Background
      ctx.fillStyle = "#F4F6F5";
      ctx.fillRect(0, 0, width, height);

      // Outer Card
      drawRoundedRect(ctx, 24, 24, width - 48, height - 48, 24);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.strokeStyle = "#E5E7EB";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Header Banner (GCC Dark Green)
      ctx.save();
      drawRoundedRect(ctx, 24, 24, width - 48, headerHeight - 16, 24);
      ctx.clip();
      const grad = ctx.createLinearGradient(24, 24, width - 24, headerHeight);
      grad.addColorStop(0, "#0D4533");
      grad.addColorStop(1, "#145A43");
      ctx.fillStyle = grad;
      ctx.fillRect(24, 24, width - 48, headerHeight - 16);

      // Gold bottom accent strip
      ctx.fillStyle = "#B8924A";
      ctx.fillRect(24, headerHeight + 2, width - 48, 6);
      ctx.restore();

      // Logo inside white circular badge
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

      // Header Text
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 28px ${fontSans}`;
      ctx.textBaseline = "middle";
      ctx.fillText(clubTitle, 148, 78);

      ctx.fillStyle = "#D1FAE5";
      ctx.font = `500 18px ${fontSans}`;
      ctx.fillText(reportTitle, 148, 114);

      // Period Pill on right
      const periodText = `${monthName} ${selectedYear}`;
      ctx.font = `700 18px ${fontSans}`;
      const pillW = Math.max(150, ctx.measureText(periodText).width + 40);
      drawRoundedRect(ctx, width - 48 - pillW, 70, pillW, 50, 25);
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fill();
      ctx.strokeStyle = "#B8924A";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.fillText(periodText, width - 48 - pillW / 2, 96);
      ctx.textAlign = "left";

      // Summary KPI Cards
      const kpiY = headerHeight + 32;
      const gap = 16;
      const kpiW = (width - 96 - gap * 3) / 4;
      const kpis = [
        {
          label: lang === "en" ? "Total Members" : "මුළු සාමාජිකයින්",
          value: String(totalMembers),
          color: "#111827",
          bg: "#F9FAFB",
          border: "#E5E7EB",
        },
        {
          label: t.paid,
          value: `${paidCount}`,
          color: "#0D4533",
          bg: "#ECFDF5",
          border: "#A7F3D0",
        },
        {
          label: t.pending,
          value: `${pendingCount}`,
          color: "#6B1D2F",
          bg: "#FDF2F4",
          border: "#FBCFE8",
        },
        {
          label: lang === "en" ? "Collected" : "එකතු වූ මුදල",
          value: formatLKR(totalCollected),
          color: "#0D4533",
          bg: "#FFFBEB",
          border: "#E5C98B",
        },
      ];

      kpis.forEach((k, i) => {
        const x = 48 + i * (kpiW + gap);
        drawRoundedRect(ctx, x, kpiY, kpiW, 96, 16);
        ctx.fillStyle = k.bg;
        ctx.fill();
        ctx.strokeStyle = k.border;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = "#6B7280";
        ctx.font = `600 13px ${fontSans}`;
        ctx.fillText(k.label, x + 18, kpiY + 30);

        ctx.fillStyle = k.color;
        ctx.font = `800 ${i === 3 ? 20 : 28}px ${fontSans}`;
        ctx.fillText(k.value, x + 18, kpiY + 66);
      });

      // Collection Progress Bar
      const progY = kpiY + 114;
      const progW = width - 96;
      ctx.fillStyle = "#374151";
      ctx.font = `600 13px ${fontSans}`;
      ctx.fillText(
        `${lang === "en" ? "Collection Progress" : "ගෙවීම් ප්‍රගතිය"}: ${paidPercent}% (${paidCount}/${totalMembers})`,
        48,
        progY + 10
      );

      drawRoundedRect(ctx, 48, progY + 22, progW, 12, 6);
      ctx.fillStyle = "#E5E7EB";
      ctx.fill();

      if (paidPercent > 0) {
        drawRoundedRect(
          ctx,
          48,
          progY + 22,
          Math.max(12, (progW * paidPercent) / 100),
          12,
          6
        );
        ctx.fillStyle = "#0D4533";
        ctx.fill();
      }

      // Table Header
      const tableY = progY + progressHeight + 12;
      const tableW = width - 96;
      drawRoundedRect(ctx, 48, tableY, tableW, tableHeaderHeight, 12);
      ctx.fillStyle = "#0D4533";
      ctx.fill();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 14px ${fontSans}`;
      ctx.fillText("#", 68, tableY + 25);
      ctx.fillText(lang === "en" ? "Member Name" : "සාමාජිකයාගේ නම", 118, tableY + 25);
      ctx.fillText(lang === "en" ? "Status" : "තත්ත්වය", 560, tableY + 25);
      ctx.fillText(lang === "en" ? "Date" : "දිනය", 720, tableY + 25);
      ctx.textAlign = "right";
      ctx.fillText(t.amountLkr, width - 68, tableY + 25);
      ctx.textAlign = "left";

      // Rows
      let y = tableY + tableHeaderHeight;
      if (rows.length === 0) {
        ctx.fillStyle = "#6B7280";
        ctx.font = `500 16px ${fontSans}`;
        ctx.textAlign = "center";
        ctx.fillText(t.noMembersFound || "No members found", width / 2, y + 32);
        ctx.textAlign = "left";
      } else {
        rows.forEach((r, idx) => {
          if (idx % 2 === 1) {
            ctx.fillStyle = "#F9FAFB";
            ctx.fillRect(48, y, tableW, rowHeight);
          }

          // Subtle row divider
          ctx.strokeStyle = "#F3F4F6";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(48, y + rowHeight);
          ctx.lineTo(width - 48, y + rowHeight);
          ctx.stroke();

          // Row number
          ctx.fillStyle = "#9CA3AF";
          ctx.font = `600 14px ${fontSans}`;
          ctx.fillText(String(r.no), 68, y + rowHeight / 2);

          // Name + Phone
          ctx.fillStyle = "#111827";
          ctx.font = `700 15px ${fontSans}`;
          ctx.fillText(
            r.name.length > 34 ? r.name.slice(0, 33) + "…" : r.name,
            118,
            r.phone ? y + rowHeight / 2 - 8 : y + rowHeight / 2
          );
          if (r.phone) {
            ctx.fillStyle = "#6B7280";
            ctx.font = `500 12px ${fontSans}`;
            ctx.fillText(r.phone, 118, y + rowHeight / 2 + 11);
          }

          // Status pill
          const pillX = 556;
          const pillY = y + rowHeight / 2 - 14;
          drawRoundedRect(ctx, pillX, pillY, 110, 28, 14);
          ctx.fillStyle = r.paid ? "#DCFCE7" : "#F3F4F6";
          ctx.fill();
          ctx.fillStyle = r.paid ? "#0D4533" : "#6B7280";
          ctx.font = `700 12px ${fontSans}`;
          ctx.textAlign = "center";
          ctx.fillText(r.paid ? `✓ ${t.paid}` : t.pending, pillX + 55, y + rowHeight / 2 + 1);
          ctx.textAlign = "left";

          // Date
          ctx.fillStyle = "#4B5563";
          ctx.font = `500 13px ${fontSans}`;
          ctx.fillText(r.date || "—", 720, y + rowHeight / 2);

          // Amount
          ctx.textAlign = "right";
          ctx.fillStyle = r.paid ? "#0D4533" : "#9CA3AF";
          ctx.font = `700 15px ${fontSans}`;
          ctx.fillText(r.paid ? formatLKR(r.amount) : "—", width - 68, y + rowHeight / 2);
          ctx.textAlign = "left";

          y += rowHeight;
        });
      }

      // Footer
      ctx.fillStyle = "#6B7280";
      ctx.font = `500 12px ${fontSans}`;
      ctx.fillText(`${clubTitle} • ${lang === "en" ? "Generated on" : "සකස් කළ දිනය"}: ${generatedAt}`, 48, height - 38);
      ctx.textAlign = "right";
      ctx.fillStyle = "#0D4533";
      ctx.font = `700 13px ${fontSans}`;
      ctx.fillText(`${lang === "en" ? "Total Collected" : "මුළු එකතුව"}: ${formatLKR(totalCollected)}`, width - 48, height - 38);
      ctx.textAlign = "left";

      // Download PNG
      const link = document.createElement("a");
      link.download = `GCC-Fees-${selectedYear}-${String(selectedMonth).padStart(2, "0")}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } finally {
      setBusy(null);
    }
  };

  // ---------- 2. DOWNLOAD MODERN PRINT-READY PDF ----------
  const handleDownloadPdf = () => {
    setBusy("pdf");
    try {
      const origin = window.location.origin;
      const rowsHtml = rows
        .map(
          (r) => `
        <tr>
          <td class="num">${r.no}</td>
          <td>
            <div class="m-name">${r.name}</div>
            ${r.phone ? `<div class="m-phone">${r.phone}</div>` : ""}
          </td>
          <td>
            <span class="badge ${r.paid ? "paid" : "pending"}">
              ${r.paid ? `✓ ${t.paid}` : t.pending}
            </span>
          </td>
          <td class="muted">${r.date || "—"}</td>
          <td class="muted">${r.method || "—"}</td>
          <td class="amt ${r.paid ? "amt-paid" : "muted"}">
            ${r.paid ? formatLKR(r.amount) : "—"}
          </td>
        </tr>`
        )
        .join("");

      const html = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>GCC-Fees-${selectedYear}-${String(selectedMonth).padStart(2, "0")}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Sans+Sinhala:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Noto Sans Sinhala', 'Inter', sans-serif;
      background: #F4F6F5;
      color: #111827;
      padding: 24px;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .sheet {
      max-width: 900px;
      margin: 0 auto;
      background: #FFFFFF;
      border-radius: 18px;
      border: 1px solid #E5E7EB;
      overflow: hidden;
    }
    .header {
      background: linear-gradient(135deg, #0D4533, #145A43);
      color: #FFFFFF;
      padding: 24px 28px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 5px solid #B8924A;
    }
    .brand { display: flex; align-items: center; gap: 16px; }
    .logo {
      width: 58px; height: 58px; border-radius: 50%;
      background: #FFFFFF; padding: 4px; object-fit: contain;
    }
    .brand h1 { font-size: 20px; font-weight: 800; }
    .brand p { font-size: 13px; color: #D1FAE5; margin-top: 2px; }
    .period-pill {
      background: rgba(255,255,255,0.16);
      border: 1.5px solid #B8924A;
      border-radius: 999px;
      padding: 8px 18px;
      font-size: 14px;
      font-weight: 700;
    }
    .content { padding: 24px 28px; }
    .kpis {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 18px;
    }
    .kpi {
      border-radius: 12px;
      padding: 14px 16px;
      border: 1px solid #E5E7EB;
      background: #F9FAFB;
    }
    .kpi.green { background: #ECFDF5; border-color: #A7F3D0; }
    .kpi.maroon { background: #FDF2F4; border-color: #FBCFE8; }
    .kpi.gold { background: #FFFBEB; border-color: #E5C98B; }
    .kpi-label { font-size: 11px; color: #6B7280; font-weight: 600; }
    .kpi-val { font-size: 20px; font-weight: 800; margin-top: 6px; font-variant-numeric: tabular-nums; }
    .kpi.green .kpi-val, .kpi.gold .kpi-val { color: #0D4533; }
    .kpi.maroon .kpi-val { color: #6B1D2F; }
    .progress-wrap { margin-bottom: 20px; }
    .progress-label { font-size: 12px; font-weight: 600; color: #374151; margin-bottom: 6px; }
    .progress-bar { height: 10px; background: #E5E7EB; border-radius: 999px; overflow: hidden; }
    .progress-fill { height: 100%; background: #0D4533; width: ${paidPercent}%; border-radius: 999px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    thead th {
      background: #0D4533; color: #FFFFFF; text-align: left;
      padding: 11px 12px; font-size: 12px; font-weight: 700;
    }
    thead th:first-child { border-top-left-radius: 10px; }
    thead th:last-child { border-top-right-radius: 10px; text-align: right; }
    tbody td { padding: 11px 12px; border-bottom: 1px solid #F3F4F6; vertical-align: middle; }
    tbody tr:nth-child(even) { background: #F9FAFB; }
    .num { color: #9CA3AF; font-weight: 600; width: 40px; }
    .m-name { font-weight: 700; color: #111827; }
    .m-phone { font-size: 11px; color: #6B7280; margin-top: 2px; }
    .badge {
      display: inline-block; padding: 4px 10px; border-radius: 999px;
      font-size: 11px; font-weight: 700;
    }
    .badge.paid { background: #DCFCE7; color: #0D4533; }
    .badge.pending { background: #F3F4F6; color: #6B7280; }
    .muted { color: #6B7280; font-size: 12px; }
    .amt { text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
    .amt-paid { color: #0D4533; }
    .footer {
      display: flex; justify-content: space-between; align-items: center;
      padding: 16px 28px; border-top: 1px solid #E5E7EB;
      background: #F9FAFB; font-size: 12px; color: #6B7280;
    }
    .footer strong { color: #0D4533; font-size: 14px; }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .sheet { border: none; border-radius: 0; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div class="brand">
        <img class="logo" src="${origin}/whitebg.png" alt="GCC" />
        <div>
          <h1>${clubTitle}</h1>
          <p>${reportTitle}</p>
        </div>
      </div>
      <div class="period-pill">${monthName} ${selectedYear}</div>
    </div>
    <div class="content">
      <div class="kpis">
        <div class="kpi">
          <div class="kpi-label">${lang === "en" ? "Total Members" : "මුළු සාමාජිකයින්"}</div>
          <div class="kpi-val">${totalMembers}</div>
        </div>
        <div class="kpi green">
          <div class="kpi-label">${t.paid}</div>
          <div class="kpi-val">${paidCount}</div>
        </div>
        <div class="kpi maroon">
          <div class="kpi-label">${t.pending}</div>
          <div class="kpi-val">${pendingCount}</div>
        </div>
        <div class="kpi gold">
          <div class="kpi-label">${lang === "en" ? "Collected" : "එකතු වූ මුදල"}</div>
          <div class="kpi-val" style="font-size:16px">${formatLKR(totalCollected)}</div>
        </div>
      </div>
      <div class="progress-wrap">
        <div class="progress-label">${lang === "en" ? "Collection Progress" : "ගෙවීම් ප්‍රගතිය"}: ${paidPercent}% (${paidCount}/${totalMembers})</div>
        <div class="progress-bar"><div class="progress-fill"></div></div>
      </div>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>${lang === "en" ? "Member Name" : "සාමාජිකයාගේ නම"}</th>
            <th>${lang === "en" ? "Status" : "තත්ත්වය"}</th>
            <th>${lang === "en" ? "Date" : "දිනය"}</th>
            <th>${t.paymentMethod}</th>
            <th>${t.amountLkr}</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </div>
    <div class="footer">
      <span>${clubTitle} • ${lang === "en" ? "Generated on" : "සකස් කළ දිනය"}: ${generatedAt}</span>
      <strong>${lang === "en" ? "Total Collected" : "මුළු එකතුව"}: ${formatLKR(totalCollected)}</strong>
    </div>
  </div>
  <script>
    window.onload = () => {
      setTimeout(() => { window.print(); }, 400);
    };
  </script>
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
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleDownloadImage}
        disabled={busy !== null}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-gcc-green/30 bg-gcc-green/5 px-3.5 text-xs font-semibold text-gcc-green transition hover:bg-gcc-green/10 disabled:opacity-50"
        title={lang === "en" ? "Download as Image (PNG)" : "පින්තූරයක් ලෙස බාගන්න (PNG)"}
      >
        {busy === "image" ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ImageIcon className="h-4 w-4" />
        )}
        <span>{lang === "en" ? "Image (PNG)" : "පින්තූරය (PNG)"}</span>
      </button>

      <button
        type="button"
        onClick={handleDownloadPdf}
        disabled={busy !== null}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-gcc-border bg-white px-3.5 text-xs font-semibold text-gcc-text transition hover:bg-gray-50 disabled:opacity-50"
        title={lang === "en" ? "Download as PDF" : "PDF ලෙස බාගන්න"}
      >
        {busy === "pdf" ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <FileText className="h-4 w-4 text-gcc-maroon" />
        )}
        <span>{lang === "en" ? "PDF" : "PDF"}</span>
      </button>
    </div>
  );
}