"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell } from "../../components/AppShell";
import { FinancialPulseCard } from "../../components/FinancialPulseCard";
import { ProofModal } from "../../components/ProofModal";
import { useLanguage } from "../../context/LanguageContext";
import { createClient } from "../../lib/supabase/client";
import {
  formatLKR,
  getCategoryLabel,
  getMonthName,
  resolveStorageUrls,
} from "../../lib/format";
import { CheckCircle2, Clock, Info, Receipt } from "lucide-react";

export default function FinancesPage() {
  const { lang, t, localizedField } = useLanguage();
  const supabase = createClient();

  const [activeTab, setActiveTab] = useState("myPayments");
  const [selectedYear, setSelectedYear] = useState(null);
  const [yearOptions, setYearOptions] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState("all");
  const [ledgerFilter, setLedgerFilter] = useState("all");

  const [linkedMember, setLinkedMember] = useState(undefined);
  const [myPayments, setMyPayments] = useState([]);
  const [ledgerFees, setLedgerFees] = useState([]);
  const [ledgerDonations, setLedgerDonations] = useState([]);
  const [ledgerExpenses, setLedgerExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [proofUrls, setProofUrls] = useState([]);

  useEffect(() => {
    let active = true;
    async function loadFinances() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !active) return;

      const nowYear = new Date().getFullYear();
      const targetYear = selectedYear ?? nowYear;
      if (selectedYear === null) setSelectedYear(targetYear);
      setYearOptions([nowYear + 1, nowYear, nowYear - 1, nowYear - 2]);

      const { data: memberRow } = await supabase
        .from("club_members")
        .select("*")
        .eq("profile_id", user.id)
        .maybeSingle();

      if (!active) return;
      setLinkedMember(memberRow || null);

      const yearStart = `${targetYear}-01-01`;
      const yearEnd = `${targetYear}-12-31`;

      const [myPayRes, feesRes, donationsRes, expensesRes] = await Promise.all([
        memberRow
          ? supabase
              .from("membership_payments")
              .select("*")
              .eq("club_member_id", memberRow.id)
              .eq("year", targetYear)
          : Promise.resolve({ data: [] }),
        supabase
          .from("membership_payments")
          .select("*, club_members(display_name_si, display_name_en)")
          .eq("year", targetYear)
          .eq("status", "paid")
          .order("payment_date", { ascending: false }),
        supabase
          .from("donations_sponsorships")
          .select("*")
          .gte("received_date", yearStart)
          .lte("received_date", yearEnd)
          .order("received_date", { ascending: false }),
        supabase
          .from("expenses")
          .select("*")
          .gte("expense_date", yearStart)
          .lte("expense_date", yearEnd)
          .order("expense_date", { ascending: false }),
      ]);

      if (!active) return;
      setMyPayments(myPayRes.data || []);
      setLedgerFees(feesRes.data || []);
      setLedgerDonations(donationsRes.data || []);
      setLedgerExpenses(expensesRes.data || []);
      setLoading(false);
    }
    loadFinances();
    return () => {
      active = false;
    };
  }, [selectedYear]);

  const paymentsByMonth = useMemo(() => {
    const map = {};
    for (const p of myPayments) {
      map[p.month] = p;
    }
    return map;
  }, [myPayments]);

  const filteredLedger = useMemo(() => {
    const monthFilterNum = selectedMonth === "all" ? null : Number(selectedMonth);

    const matchesDateMonth = (dateStr) => {
      if (!monthFilterNum) return true;
      if (!dateStr) return false;
      const m = Number(dateStr.split("-")[1]);
      return m === monthFilterNum;
    };

    const items = [];

    if (ledgerFilter === "all" || ledgerFilter === "fees") {
      for (const f of ledgerFees) {
        if (monthFilterNum && f.month !== monthFilterNum) continue;
        const memberName = f.club_members
          ? localizedField(f.club_members.display_name_si, f.club_members.display_name_en)
          : "-";
        items.push({
          id: `fee-${f.id}`,
          kind: "fee",
          date: f.payment_date,
          badge: t.memberFees,
          title: `${memberName} — ${getMonthName(f.month, lang)} ${f.year}`,
          subtitle:
            f.payment_method === "bank_transfer" ? t.bankTransfer : t.cash,
          amount: Number(f.amount),
          proofPath: null,
        });
      }
    }

    if (ledgerFilter === "all" || ledgerFilter === "donations") {
      for (const d of ledgerDonations) {
        if (!matchesDateMonth(d.received_date)) continue;
        items.push({
          id: `don-${d.id}`,
          kind: "donation",
          date: d.received_date,
          badge: d.type === "sponsorship" ? t.sponsorship : t.donation,
          title: localizedField(d.contributor_name_si, d.contributor_name_en),
          subtitle: localizedField(d.purpose_si, d.purpose_en),
          amount: Number(d.amount),
          proofPath: d.proof_url,
        });
      }
    }

    if (ledgerFilter === "all" || ledgerFilter === "expenses") {
      for (const e of ledgerExpenses) {
        if (!matchesDateMonth(e.expense_date)) continue;
        items.push({
          id: `exp-${e.id}`,
          kind: "expense",
          date: e.expense_date,
          badge: getCategoryLabel(e.category, lang),
          title: localizedField(e.title_si, e.title_en),
          subtitle: e.notes || "",
          amount: Number(e.amount),
          proofPath: e.bill_proof_url,
        });
      }
    }

    return items.sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [
    ledgerFees,
    ledgerDonations,
    ledgerExpenses,
    ledgerFilter,
    selectedMonth,
    lang,
    t,
  ]);

  const openProof = async (path) => {
    const urls = await resolveStorageUrls(
      supabase,
      path,
      "receipts-and-attachments"
    );
    if (urls.length > 0) setProofUrls(urls);
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <FinancialPulseCard />

        {/* Sub-tab Switcher + Year Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-gcc-border bg-white p-1">
            <button
              onClick={() => setActiveTab("myPayments")}
              className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition ${
                activeTab === "myPayments"
                  ? "bg-gcc-green text-white"
                  : "text-gcc-muted hover:text-gcc-text"
              }`}
            >
              {t.myPayments}
            </button>
            <button
              onClick={() => setActiveTab("ledger")}
              className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition ${
                activeTab === "ledger"
                  ? "bg-gcc-green text-white"
                  : "text-gcc-muted hover:text-gcc-text"
              }`}
            >
              {t.clubLedger}
            </button>
          </div>

          <select
            aria-label={t.year}
            value={selectedYear ?? ""}
            onChange={(e) => {
              setLoading(true);
              setSelectedYear(Number(e.target.value));
            }}
            className="min-h-[44px] rounded-xl border border-gcc-border bg-white px-3.5 text-sm font-medium text-gcc-text outline-none focus:border-gcc-green"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="rounded-xl border border-gcc-border bg-white p-6 text-center text-sm text-gcc-muted">
            ...
          </div>
        ) : activeTab === "myPayments" ? (
          <section className="space-y-4">
            {linkedMember === null ? (
              <div className="flex items-start gap-3 rounded-xl border border-gcc-gold/40 bg-gcc-gold/10 p-4">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-gcc-gold" />
                <div>
                  <h2 className="text-sm font-semibold text-gcc-text">
                    {t.noLinkedMemberTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-gcc-muted">
                    {t.noLinkedMemberDesc}
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-gcc-border bg-white p-4">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-gcc-text">
                      {localizedField(
                        linkedMember.display_name_si,
                        linkedMember.display_name_en
                      )}
                    </h2>
                    <p className="text-xs text-gcc-muted">
                      {t.myPayments} • {selectedYear}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                    const payment = paymentsByMonth[m];
                    const isPaid = payment?.status === "paid";

                    return (
                      <div
                        key={m}
                        className={`rounded-xl border p-3 transition ${
                          isPaid
                            ? "border-gcc-green/30 bg-gcc-green/5"
                            : "border-gcc-border bg-gcc-bg"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-gcc-text">
                            {getMonthName(m, lang)}
                          </span>
                          {isPaid ? (
                            <CheckCircle2 className="h-4 w-4 text-gcc-green" />
                          ) : (
                            <Clock className="h-4 w-4 text-gcc-muted" />
                          )}
                        </div>

                        <p
                          className={`mt-2 text-xs font-semibold ${
                            isPaid ? "text-gcc-green" : "text-gcc-muted"
                          }`}
                        >
                          {isPaid ? t.paid : t.pending}
                        </p>

                        {isPaid && (
                          <div className="mt-1 space-y-0.5 tabular-nums">
                            <p className="text-xs font-bold text-gcc-text">
                              {formatLKR(payment.amount)}
                            </p>
                            <p className="text-[11px] text-gcc-muted">
                              {payment.payment_date}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        ) : (
          <section className="space-y-4">
            {/* Ledger Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gcc-border bg-white p-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "all", label: t.all },
                  { id: "fees", label: t.memberFees },
                  { id: "donations", label: t.donationsSponsors },
                  { id: "expenses", label: t.expenses },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setLedgerFilter(f.id)}
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-medium transition ${
                      ledgerFilter === f.id
                        ? "bg-gcc-green text-white"
                        : "bg-gcc-bg text-gcc-muted hover:text-gcc-text"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <select
                aria-label={t.month}
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="min-h-[40px] rounded-xl border border-gcc-border bg-gcc-bg px-3 text-xs font-medium text-gcc-text outline-none focus:border-gcc-green"
              >
                <option value="all">{t.allMonths}</option>
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={String(m)}>
                    {getMonthName(m, lang)}
                  </option>
                ))}
              </select>
            </div>

            {filteredLedger.length === 0 ? (
              <div className="rounded-xl border border-gcc-border bg-white p-6 text-center text-sm text-gcc-muted">
                {t.noRecords}
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredLedger.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-gcc-border bg-white p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            entry.kind === "expense"
                              ? "bg-gcc-maroon/10 text-gcc-maroon"
                              : entry.kind === "donation"
                              ? "bg-gcc-gold/15 text-gcc-gold"
                              : "bg-gcc-green/10 text-gcc-green"
                          }`}
                        >
                          {entry.badge}
                        </span>
                        <span className="text-xs text-gcc-muted tabular-nums">
                          {entry.date}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-bold text-gcc-text">
                        {entry.title}
                      </h3>
                      {entry.subtitle && (
                        <p className="mt-0.5 text-xs text-gcc-muted">
                          {entry.subtitle}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                      {entry.kind === "donation" && entry.amount === 0 ? (
                        <span className="rounded-md bg-gcc-gold/15 px-2 py-0.5 text-xs font-semibold text-gcc-gold">
                          {t.itemDonationBadge}
                        </span>
                      ) : (
                        <span
                          className={`text-sm font-bold tabular-nums ${
                            entry.kind === "expense"
                              ? "text-gcc-maroon"
                              : "text-gcc-green"
                          }`}
                        >
                          {entry.kind === "expense" ? "-" : "+"}{" "}
                          {formatLKR(entry.amount)}
                        </span>
                      )}

                      {entry.proofPath && (
                        <button
                          onClick={() => openProof(entry.proofPath)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-gcc-border px-2.5 text-xs font-medium text-gcc-text hover:bg-gray-50"
                        >
                          <Receipt className="h-3.5 w-3.5 text-gcc-maroon" />
                          {t.viewBill}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      <ProofModal urls={proofUrls} onClose={() => setProofUrls([])} />
    </AppShell>
  );
}