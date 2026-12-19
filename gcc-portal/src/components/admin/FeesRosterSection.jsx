"use client";

import { useMemo, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { createClient } from "../../lib/supabase/client";
import { formatLKR, getMonthName, getTodayIso } from "../../lib/format";
import { MonthlyFeesExportButton } from "./MonthlyFeesExportButton";
import { Check, Pencil, Plus, Search, Trash2, X } from "lucide-react";

const SHORT_MONTHS_EN = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const SHORT_MONTHS_SI = [
  "ජන", "පෙබ", "මාර්", "අප්‍රේ", "මැයි", "ජූනි",
  "ජූලි", "අගෝ", "සැප්", "ඔක්", "නොවැ", "දෙසැ",
];

export function FeesRosterSection({
  members,
  payments,
  selectedYear,
  selectedMonth,
  onYearChange,
  onMonthChange,
  currentUserId,
  currentUserRole,
  onRefresh,
}) {
  const { lang, t, localizedField } = useLanguage();
  const supabase = createClient();
  const isSuperAdmin = currentUserRole === "super_admin";

  const currentYear = selectedYear;
  const [defaultFee, setDefaultFee] = useState("300");
  const [search, setSearch] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [newMember, setNewMember] = useState({
    display_name_si: "",
    display_name_en: "",
    phone_number: "",
  });

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    display_name_si: "",
    display_name_en: "",
    phone_number: "",
  });

  const [payTarget, setPayTarget] = useState(null);
  const [selectedMonths, setSelectedMonths] = useState([]);
  const [payForm, setPayForm] = useState({
    amount: "300",
    payment_method: "cash",
    payment_date: "",
    notes: "",
  });

  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  // Map: memberId -> { [month]: paymentRow }
  const paymentsByMember = useMemo(() => {
    const map = {};
    for (const p of payments) {
      if (p.year === selectedYear && p.status === "paid") {
        if (!map[p.club_member_id]) map[p.club_member_id] = {};
        map[p.club_member_id][p.month] = p;
      }
    }
    return map;
  }, [payments, selectedYear]);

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

  const existingPaidMonths = useMemo(() => {
    if (!payTarget) return [];
    return Object.keys(paymentsByMember[payTarget.id] || {})
      .map(Number)
      .sort((a, b) => a - b);
  }, [payTarget, paymentsByMember]);

  const monthsToRemove = useMemo(
    () => existingPaidMonths.filter((m) => !selectedMonths.includes(m)),
    [existingPaidMonths, selectedMonths]
  );

  const canSavePayments = selectedMonths.length > 0 || monthsToRemove.length > 0;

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

  const openEditMember = (member) => {
    setErrorMsg("");
    setEditTarget(member);
    setEditForm({
      display_name_si: member.display_name_si || "",
      display_name_en: member.display_name_en || "",
      phone_number: member.phone_number || "",
    });
  };

  const handleSaveEditMember = async (e) => {
    e.preventDefault();
    if (!isSuperAdmin || !editTarget || !editForm.display_name_si.trim()) return;
    setSaving(true);
    setErrorMsg("");

    const { error } = await supabase
      .from("club_members")
      .update({
        display_name_si: editForm.display_name_si.trim(),
        display_name_en: editForm.display_name_en.trim() || null,
        phone_number: editForm.phone_number.trim() || null,
      })
      .eq("id", editTarget.id);

    if (error) {
      setErrorMsg(error.message);
    } else {
      setEditTarget(null);
      await onRefresh();
    }
    setSaving(false);
  };

  const handleDeleteMember = async (member) => {
    if (!isSuperAdmin) return;
    const name = localizedField(member.display_name_si, member.display_name_en);
    const confirmed = window.confirm(
      lang === "en"
        ? `Remove member "${name}" from the club roster?`
        : `"${name}" සාමාජිකයා නාමාවලියෙන් ඉවත් කරන්නද?`
    );
    if (!confirmed) return;

    setBusyId(member.id);
    setErrorMsg("");

    const { error } = await supabase
      .from("club_members")
      .delete()
      .eq("id", member.id);

    if (error) {
      setErrorMsg(error.message);
    } else {
      await onRefresh();
    }
    setBusyId(null);
  };

  const openPayModal = (member, initialMonth = selectedMonth) => {
    const memberMonths = paymentsByMember[member.id] || {};
    const paidList = Object.keys(memberMonths)
      .map(Number)
      .sort((a, b) => a - b);
    const initialSelection =
      initialMonth && !paidList.includes(initialMonth)
        ? [...paidList, initialMonth].sort((a, b) => a - b)
        : paidList.length > 0
        ? paidList
        : initialMonth
        ? [initialMonth]
        : [];
    const existing =
      (initialMonth && memberMonths[initialMonth]) ||
      (paidList.length > 0 ? memberMonths[paidList[0]] : null);

    setErrorMsg("");
    setPayTarget(member);
    setSelectedMonths(initialSelection);
    setPayForm({
      amount: existing ? String(existing.amount) : defaultFee || "300",
      payment_method: existing?.payment_method || "cash",
      payment_date: existing?.payment_date || getTodayIso(),
      notes: existing?.notes || "",
    });
  };

  const toggleMonth = (m) => {
    setSelectedMonths((prev) =>
      prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m].sort((a, b) => a - b)
    );
  };

  const handleMarkPaid = async (e) => {
    e.preventDefault();
    if (!payTarget || !canSavePayments) return;
    setSaving(true);
    setErrorMsg("");

    try {
      // 1. Delete any previously paid months that were deselected
      if (monthsToRemove.length > 0) {
        const { error: deleteError } = await supabase
          .from("membership_payments")
          .delete()
          .eq("club_member_id", payTarget.id)
          .eq("year", selectedYear)
          .in("month", monthsToRemove);

        if (deleteError) throw deleteError;
      }

      // 2. Upsert all currently selected months as paid
      if (selectedMonths.length > 0) {
        const rows = selectedMonths.map((m) => ({
          club_member_id: payTarget.id,
          year: selectedYear,
          month: m,
          status: "paid",
          amount: Number(payForm.amount || 0),
          payment_method: payForm.payment_method,
          payment_date: payForm.payment_date,
          marked_by: currentUserId,
          notes: payForm.notes.trim() || null,
        }));

        const { error: upsertError } = await supabase
          .from("membership_payments")
          .upsert(rows, { onConflict: "club_member_id,year,month" });

        if (upsertError) throw upsertError;
      }

      setPayTarget(null);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const shortMonths = lang === "en" ? SHORT_MONTHS_EN : SHORT_MONTHS_SI;

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="rounded-xl border border-gcc-maroon/30 bg-gcc-maroon/10 p-3 text-xs text-gcc-maroon">
          {errorMsg}
        </div>
      )}

      {/* Top Controls: Year, Highlight Month, Editable Monthly Fee, Export & Add Member */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-gcc-border bg-white p-3">
        <div className="flex flex-wrap items-center gap-2">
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

          <div className="flex items-center gap-1.5 rounded-xl border border-gcc-border bg-gcc-bg px-2.5">
            <span className="text-[11px] font-medium text-gcc-muted">
              {t.defaultMonthlyFee}:
            </span>
            <input
              type="number"
              min="0"
              step="10"
              value={defaultFee}
              onChange={(e) => setDefaultFee(e.target.value)}
              className="min-h-[40px] w-20 bg-transparent text-xs font-bold text-gcc-text tabular-nums outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <MonthlyFeesExportButton
            members={members}
            paymentsByMember={paymentsByMember}
            selectedYear={selectedYear}
            selectedMonth={selectedMonth}
            lang={lang}
            t={t}
            localizedField={localizedField}
          />

          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-gcc-green px-3.5 text-xs font-semibold text-white hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            {t.addUnregisteredMember.replace(/^\+\s*/, "")}
          </button>
        </div>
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

      {/* Member Cards with 12-Month Paid / Unpaid Grid */}
      <div className="space-y-3">
        {filteredMembers.map((m) => {
          const memberMonths = paymentsByMember[m.id] || {};
          const paidCount = Object.keys(memberMonths).length;

          return (
            <div
              key={m.id}
              className="rounded-xl border border-gcc-border bg-white p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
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
                    <span className="rounded-md bg-gcc-bg px-2 py-0.5 text-[10px] font-semibold text-gcc-muted tabular-nums">
                      {paidCount}/12 {t.paid}
                    </span>
                  </div>
                  {m.phone_number && (
                    <p className="mt-0.5 text-xs text-gcc-muted tabular-nums">
                      {m.phone_number}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {isSuperAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditMember(m)}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-gcc-border px-2.5 text-gcc-text hover:bg-gray-50"
                        title={lang === "en" ? "Edit member" : "සංස්කරණය කරන්න"}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => handleDeleteMember(m)}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-gcc-maroon/30 bg-gcc-maroon/5 px-2.5 text-gcc-maroon hover:bg-gcc-maroon/10 disabled:opacity-50"
                        title={lang === "en" ? "Remove member" : "ඉවත් කරන්න"}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}

                  <button
                    onClick={() => openPayModal(m, selectedMonth)}
                    className="min-h-[40px] shrink-0 rounded-xl bg-gcc-green px-3.5 text-xs font-semibold text-white hover:opacity-95"
                  >
                    {t.markPaid}
                  </button>
                </div>
              </div>

              {/* 12-month Paid vs Unpaid strip */}
              <div className="mt-3 grid grid-cols-6 gap-1.5 sm:grid-cols-12">
                {Array.from({ length: 12 }, (_, i) => i + 1).map((monthNum) => {
                  const rec = memberMonths[monthNum];
                  const isPaid = Boolean(rec);
                  return (
                    <button
                      key={monthNum}
                      type="button"
                      onClick={() => openPayModal(m, monthNum)}
                      title={
                        isPaid
                          ? `${getMonthName(monthNum, lang)}: ${formatLKR(rec.amount)}`
                          : `${getMonthName(monthNum, lang)}: ${t.pending}`
                      }
                      className={`flex min-h-[36px] flex-col items-center justify-center rounded-lg border px-1 text-[10px] font-semibold transition ${
                        isPaid
                          ? "border-gcc-green/40 bg-gcc-green/10 text-gcc-green"
                          : "border-gcc-border bg-gcc-bg text-gcc-muted hover:border-gcc-green/40"
                      }`}
                    >
                      <span>{shortMonths[monthNum - 1]}</span>
                      {isPaid && <Check className="h-2.5 w-2.5" />}
                    </button>
                  );
                })}
              </div>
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

      {/* Edit Member Modal (Super Admin) */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setEditTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-gcc-border bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-gcc-text">
                {lang === "en" ? "Edit Member" : "සාමාජික තොරතුරු සංස්කරණය"}
              </h3>
              <button
                onClick={() => setEditTarget(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-gcc-border"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditMember} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gcc-text">
                  {t.fullNameSi} *
                </label>
                <input
                  type="text"
                  required
                  value={editForm.display_name_si}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, display_name_si: e.target.value }))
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
                  value={editForm.display_name_en}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, display_name_en: e.target.value }))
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
                  value={editForm.phone_number}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, phone_number: e.target.value }))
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

      {/* Multi-Month Mark Paid / Unpaid Modal */}
      {payTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setPayTarget(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-auto rounded-xl border border-gcc-border bg-white p-5"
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
                  • {selectedYear}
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
                <label className="mb-1.5 block text-xs font-medium text-gcc-text">
                  {t.selectMonths} ({selectedMonths.length})
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                    const isSelected = selectedMonths.includes(m);
                    const alreadyPaid = Boolean(
                      paymentsByMember[payTarget.id]?.[m]
                    );
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => toggleMonth(m)}
                        className={`min-h-[38px] rounded-lg border px-2 text-xs font-semibold transition ${
                          isSelected
                            ? "border-gcc-green bg-gcc-green text-white"
                            : alreadyPaid
                            ? "border-gcc-maroon/40 bg-gcc-maroon/10 text-gcc-maroon line-through"
                            : "border-gcc-border bg-gcc-bg text-gcc-muted"
                        }`}
                      >
                        {shortMonths[m - 1]}
                      </button>
                    );
                  })}
                </div>
                {monthsToRemove.length > 0 && (
                  <p className="mt-1.5 text-[11px] font-medium text-gcc-maroon">
                    {lang === "en"
                      ? `Will remove payment for: ${monthsToRemove.map((m) => shortMonths[m - 1]).join(", ")}`
                      : `ගෙවීම් ඉවත් කෙරෙන මාස: ${monthsToRemove.map((m) => shortMonths[m - 1]).join(", ")}`}
                  </p>
                )}
              </div>

              {selectedMonths.length > 0 && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gcc-text">
                      {t.amountLkr} ({t.perMonth}) *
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
                    <p className="mt-1 text-xs font-semibold text-gcc-green tabular-nums">
                      {t.total}:{" "}
                      {formatLKR(Number(payForm.amount || 0) * selectedMonths.length)}
                    </p>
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
                </>
              )}

              <button
                type="submit"
                disabled={saving || !canSavePayments}
                className={`min-h-[44px] w-full rounded-xl text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50 ${
                  selectedMonths.length === 0 && monthsToRemove.length > 0
                    ? "bg-gcc-maroon"
                    : "bg-gcc-green"
                }`}
              >
                {saving
                  ? "..."
                  : selectedMonths.length === 0 && monthsToRemove.length > 0
                  ? lang === "en"
                    ? "Remove Selected Payments"
                    : "තෝරාගත් ගෙවීම් ඉවත් කරන්න"
                  : t.save}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}