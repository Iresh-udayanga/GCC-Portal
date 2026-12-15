"use client";

import { useRef, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { createClient } from "../../lib/supabase/client";
import {
  EXPENSE_CATEGORIES,
  formatLKR,
  getCategoryLabel,
  getTodayIso,
  resolveStorageUrl,
  uploadToStorage,
} from "../../lib/format";
import { ProofModal } from "../ProofModal";
import { Receipt } from "lucide-react";

export function ExpensesSection({ expenses, currentUserId, defaultDate, onRefresh }) {
  const { lang, t, localizedField } = useLanguage();
  const supabase = createClient();

  const [form, setForm] = useState({
    title_si: "",
    title_en: "",
    amount: "",
    category: "ground_fee",
    expense_date: defaultDate || "",
    notes: "",
  });
  const [file, setFile] = useState(null);
  const fileInputRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [proofUrl, setProofUrl] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title_si.trim() || !form.amount) return;
    setSaving(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      let billProofPath = null;
      if (file) {
        billProofPath = await uploadToStorage(
          supabase,
          file,
          "expenses",
          "receipts-and-attachments"
        );
      }

      const { error } = await supabase.from("expenses").insert({
        logged_by: currentUserId,
        title_si: form.title_si.trim(),
        title_en: form.title_en.trim() || null,
        amount: Number(form.amount),
        category: form.category,
        expense_date: form.expense_date,
        bill_proof_url: billProofPath,
        notes: form.notes.trim() || null,
      });

      if (error) throw error;

      setForm({
        title_si: "",
        title_en: "",
        amount: "",
        category: "ground_fee",
        expense_date: getTodayIso(),
        notes: "",
      });
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSuccessMsg(t.savedSuccess);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openProof = async (path) => {
    const url = await resolveStorageUrl(supabase, path, "receipts-and-attachments");
    if (url) setProofUrl(url);
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-xl border border-gcc-border bg-white p-4"
      >
        <h2 className="text-sm font-bold text-gcc-text">{t.logExpense}</h2>

        {errorMsg && (
          <div className="rounded-xl border border-gcc-maroon/30 bg-gcc-maroon/10 p-3 text-xs text-gcc-maroon">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="rounded-xl border border-gcc-green/30 bg-gcc-green/10 p-3 text-xs text-gcc-green">
            {successMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.titleSi} *
            </label>
            <input
              type="text"
              required
              value={form.title_si}
              onChange={(e) => setForm((p) => ({ ...p, title_si: e.target.value }))}
              className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.titleEn}
            </label>
            <input
              type="text"
              value={form.title_en}
              onChange={(e) => setForm((p) => ({ ...p, title_en: e.target.value }))}
              className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.amountLkr} *
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={form.amount}
              onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
              className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm tabular-nums outline-none focus:border-gcc-green"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.category}
            </label>
            <select
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="min-h-[44px] w-full rounded-xl border border-gcc-border bg-white px-3 text-sm outline-none focus:border-gcc-green"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {lang === "en" ? c.en : c.si}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.date} *
            </label>
            <input
              type="date"
              required
              value={form.expense_date}
              onChange={(e) =>
                setForm((p) => ({ ...p, expense_date: e.target.value }))
              }
              className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-gcc-text">
            {t.notes}
          </label>
          <input
            type="text"
            value={form.notes}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-gcc-text">
            {t.receiptOptional}
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="block w-full rounded-xl border border-gcc-border bg-gcc-bg p-2 text-xs text-gcc-muted file:mr-3 file:rounded-lg file:border-0 file:bg-gcc-green file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] w-full rounded-xl bg-gcc-maroon text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
        >
          {saving ? "..." : t.save}
        </button>
      </form>

      {/* Recent Expenses */}
      <div className="space-y-2.5">
        {expenses.map((exp) => (
          <div
            key={exp.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-gcc-border bg-white p-4"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-gcc-maroon/10 px-2 py-0.5 text-[11px] font-semibold text-gcc-maroon">
                  {getCategoryLabel(exp.category, lang)}
                </span>
                <span className="text-xs text-gcc-muted tabular-nums">
                  {exp.expense_date}
                </span>
              </div>
              <p className="mt-1 text-sm font-bold text-gcc-text">
                {localizedField(exp.title_si, exp.title_en)}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-gcc-maroon tabular-nums">
                -{formatLKR(exp.amount)}
              </span>
              {exp.bill_proof_url && (
                <button
                  onClick={() => openProof(exp.bill_proof_url)}
                  className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-gcc-border text-gcc-maroon hover:bg-gray-50"
                  title={t.viewBill}
                >
                  <Receipt className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <ProofModal url={proofUrl} onClose={() => setProofUrl(null)} />
    </div>
  );
}
