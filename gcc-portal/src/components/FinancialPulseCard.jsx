"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import { createClient } from "../lib/supabase/client";

export function FinancialPulseCard() {
  const { t } = useLanguage();
  const [period, setPeriod] = useState("month");
  const [stats, setStats] = useState({
    totalFees: 0,
    totalDonations: 0,
    totalExpenses: 0,
    balance: 0,
  });

  useEffect(() => {
    async function loadSummary() {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const res = await fetch(`/api/finances/summary?period=${period}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.ok) {
        setStats(await res.json());
      }
    }
    loadSummary();
  }, [period]);

  const formatLKR = (num) =>
    `රු. ${num.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <div className="rounded-xl border border-gcc-border bg-white p-4">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-gcc-muted">
          GCC Financial Pulse
        </span>
        <div className="inline-flex rounded-lg border border-gcc-border bg-gcc-bg p-0.5">
          <button
            onClick={() => setPeriod("month")}
            className={`min-h-[32px] rounded-md px-3 text-xs font-medium transition ${
              period === "month" ? "bg-gcc-green text-white" : "text-gcc-muted"
            }`}
          >
            {t.thisMonth}
          </button>
          <button
            onClick={() => setPeriod("year")}
            className={`min-h-[32px] rounded-md px-3 text-xs font-medium transition ${
              period === "year" ? "bg-gcc-green text-white" : "text-gcc-muted"
            }`}
          >
            {t.annual}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 tabular-nums">
        <div className="rounded-xl border border-gcc-border bg-gcc-bg p-3">
          <p className="text-xs text-gcc-muted">{t.memberFees}</p>
          <p className="mt-1 text-base font-bold text-gcc-text">{formatLKR(stats.totalFees)}</p>
        </div>
        <div className="rounded-xl border border-gcc-border bg-gcc-bg p-3">
          <p className="text-xs text-gcc-muted">{t.donationsSponsors}</p>
          <p className="mt-1 text-base font-bold text-gcc-gold">{formatLKR(stats.totalDonations)}</p>
        </div>
        <div className="rounded-xl border border-gcc-border bg-gcc-bg p-3">
          <p className="text-xs text-gcc-muted">{t.expenses}</p>
          <p className="mt-1 text-base font-bold text-gcc-maroon">{formatLKR(stats.totalExpenses)}</p>
        </div>
        <div className="rounded-xl border border-gcc-green/30 bg-gcc-green/5 p-3">
          <p className="text-xs text-gcc-green">{t.clubBalance}</p>
          <p className="mt-1 text-base font-bold text-gcc-green">{formatLKR(stats.balance)}</p>
        </div>
      </div>
    </div>
  );
}