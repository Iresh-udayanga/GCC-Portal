"use client";

import { useMemo, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { createClient } from "../../lib/supabase/client";
import { formatLKR, getMonthName } from "../../lib/format";
import { CheckCircle2, Plus, Search, X } from "lucide-react";

export function FeesRosterSection({
  members,
  payments,
  selectedYear,
  selectedMonth,
  onYearChange,
  onMonthChange,
  currentUserId,
  onRefresh,
}) {
  const { lang, t, localizedField } = useLanguage();
  const supabase = createClient();

  const currentYear = new Date().getFullYear();
  const [search, setSearch] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [newMember, setNewMember] = useState({
    display_name_si: "",
    display_name_en: "",
    phone_number: "",
  });

  const [payTarget, setPayTarget] = useState(null);
  const [payForm, setPayForm] = useState({
    amount: "500",
    payment_method: "cash",
    payment_date: new Date().toISOString().slice(0, 10),
    notes: "",
  });

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const paidByMemberId = useMemo(() => {
    const map = {};
    for (const p of payments) {
      if (p.year === selectedYear && p.month === selectedMonth && p.status === "paid") {
        map[p.club_member_id] = p;
      }
    }
    return map;
  }, [payments, selectedYear, selectedMonth]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) => {
      const si = (m.display_name_si || "").toLowerCase();
      const en = (m.display_name_en || "").toLowerCase();
      const ph = (m.phone_number || "").toLowerCase();
      return si.includes(q) || en.includes(q) || ph.includes(q);
    });
  }, [members, search]);

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!newMember.display_name_si.trim()) return;
    setSaving(true);
    setErrorMsg("");

    const { error } = await supabase.from("club_members").insert({
      profile_id: null,
      display_name_si: newMember.display_name_si.trim(),
      display_name_en: newMember.display_name_en.trim() || null,
      phone_number: newMember.phone_number.trim() || null,
      is_active: true,
      created_by: currentUserId,
    });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setNewMember({ display_name_si: "", display_name_en: "", phone_number: "" });
      setShowAddModal(false);
      await onRefresh();
    }
    setSaving(false);
  };

  const openPayModal = (member) => {
    const existing = paidByMemberId[member.id];
    setPayTarget(member);
    setPayForm({
      amount: existing ? String(existing.amount) : "500",
      payment_method: existing?.payment_method || "cash",
      payment_date: existing?.payment_date || new Date().toISOString().slice(0, 10),
      notes: existing?.notes || "",
    });
  };

  const handleMarkPaid = async (e) => {
    e.preventDefault();
    if (!payTarget) return;
    setSaving(true);
    setErrorMsg("");

    const { error } = await supabase.from("membership_payments").upsert(
      {
        club_member_id: payTarget.id,
        year: selectedYear,
        month: selectedMonth,
        status: "paid",
        amount: Number(payForm.amount || 0),
        payment_method: payForm.payment_method,
        payment_date: payForm.payment_date,
        marked_by: currentUserId,
        notes: payForm.notes.trim() || null,
      },
      { onConflict: "club_member_id,year,month" }
    );

    if (error) {
      setErrorMsg(error.message);
    } else {
      setPayTarget(null);
      await onRefresh();
    }
    setSaving(false);
  };

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="rounded-xl border border-gcc-maroon/30 bg-gcc-maroon/10 p-3 text-xs text-gcc-maroon">
          {errorMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-gcc-border bg-white p-3">
        <div className="flex items-center gap-2">
          <select
            value={selectedYear}
            onChange={(e) => onYearChange(Number(e.target.value))}
            className="min-h-[44px] rounded-xl border border-gcc-border bg-gcc-bg px-3 text-xs font-semibold text-gcc-text outline-none focus:border-gcc-green"
          >
            {[currentYear + 1, currentYear, currentYear - 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <select
            value={selectedMonth}
            onChange={(e) => onMonthChange(Number(e.target.value))}
            className="min-h-[44px] rounded-xl border border-gcc-border bg-gcc-bg px-3 text-xs font-semibold text-gcc-text outline-none focus:border-gcc-green"
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {getMonthName(m, lang)}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-gcc-green px-3.5 text-xs font-semibold text-white hover:opacity-95"
        >
          <Plus className="h-4 w-4" />
          {t.addUnregisteredMember.replace(/^\+\s*/, "")}
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-gcc-muted" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.searchMembers}
          className="min-h-[44px] w-full rounded-xl border border-gcc-border bg-white pr-4 pl-10 text-sm outline-none focus:border-gcc-green"
        />
      </div>

      <div className="space-y-2.5">
        {filteredMembers.map((m) => {
          const paidRecord = paidByMemberId[m.id];
          return (
            <div
              key={m.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-gcc-border bg-white p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-gcc-text">
                    {localizedField(m.display_name_si, m.display_name_en)}
                  </h3>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                      m.profile_id
                        ? "bg-gcc-green/10 text-gcc-green"
                        : "bg-gcc-gold/15 text-gcc-gold"
                    }`}
                  >
                    {m.profile_id ? t.registered : t.offlineUnlinked}
                  </span>
                </div>
                {m.phone_number && (
                  <p className="mt-0.5 text-xs text-gcc-muted tabular-nums">
                    {m.phone_number}
                  </p>
                )}
              </div>

              {paidRecord ? (
                <button
                  onClick={() => openPayModal(m)}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-gcc-green/30 bg-gcc-green/10 px-3.5 text-xs font-semibold text-gcc-green tabular-nums"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {t.alreadyPaid} ({formatLKR(paidRecord.amount)})
                  </span>
                </button>
              ) : (
                <button
                  onClick={() => openPayModal(m)}
                  className="min-h-[44px] shrink-0 rounded-xl bg-gcc-green px-4 text-xs font-semibold text-white hover:opacity-95"
                >
                  {t.markPaid}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Unregistered Member Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-gcc-border bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-gcc-text">
                {t.addUnregisteredMember.replace(/^\+\s*/, "")}
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-gcc-border"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddMember} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gcc-text">
                  {t.fullNameSi} *
                </label>
                <input
                  type="text"
                  required
                  value={newMember.display_name_si}
                  onChange={(e) =>
                    setNewMember((p) => ({ ...p, display_name_si: e.target.value }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gcc-text">
                  {t.fullNameEn}
                </label>
                <input
                  type="text"
                  value={newMember.display_name_en}
                  onChange={(e) =>
                    setNewMember((p) => ({ ...p, display_name_en: e.target.value }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gcc-text">
                  {t.phoneNumber}
                </label>
                <input
                  type="tel"
                  value={newMember.phone_number}
                  onChange={(e) =>
                    setNewMember((p) => ({ ...p, phone_number: e.target.value }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] w-full rounded-xl bg-gcc-green text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
              >
                {saving ? "..." : t.save}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Mark Paid Modal */}
      {payTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setPayTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-gcc-border bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-gcc-text">
                  {t.markPaid}
                </h3>
                <p className="text-xs text-gcc-muted">
                  {localizedField(
                    payTarget.display_name_si,
                    payTarget.display_name_en
                  )}{" "}
                  • {getMonthName(selectedMonth, lang)} {selectedYear}
                </p>
              </div>
              <button
                onClick={() => setPayTarget(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-gcc-border"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleMarkPaid} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gcc-text">
                  {t.amountLkr} *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={payForm.amount}
                  onChange={(e) =>
                    setPayForm((p) => ({ ...p, amount: e.target.value }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm tabular-nums outline-none focus:border-gcc-green"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gcc-text">
                  {t.paymentMethod}
                </label>
                <select
                  value={payForm.payment_method}
                  onChange={(e) =>
                    setPayForm((p) => ({ ...p, payment_method: e.target.value }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-gcc-border bg-white px-3.5 text-sm outline-none focus:border-gcc-green"
                >
                  <option value="cash">{t.cash}</option>
                  <option value="bank_transfer">{t.bankTransfer}</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gcc-text">
                  {t.date} *
                </label>
                <input
                  type="date"
                  required
                  value={payForm.payment_date}
                  onChange={(e) =>
                    setPayForm((p) => ({ ...p, payment_date: e.target.value }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gcc-text">
                  {t.notes}
                </label>
                <input
                  type="text"
                  value={payForm.notes}
                  onChange={(e) =>
                    setPayForm((p) => ({ ...p, notes: e.target.value }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] w-full rounded-xl bg-gcc-green text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
              >
                {saving ? "..." : t.save}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
