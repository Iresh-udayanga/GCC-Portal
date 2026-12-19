"use client";

import { useRef, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { createClient } from "../../lib/supabase/client";
import {
  EXPENSE_CATEGORIES,
  formatLKR,
  getCategoryLabel,
  getTodayIso,
  parseFileList,
  resolveStorageUrls,
  serializeFileList,
  uploadToStorage,
} from "../../lib/format";
import { ProofModal } from "../ProofModal";
import { Pencil, Receipt, Trash2, X } from "lucide-react";

export function ExpensesSection({ expenses, currentUserId, defaultDate, onRefresh }) {
  const { lang, t, localizedField } = useLanguage();
  const supabase = createClient();

  const [editingId, setEditingId] = useState(null);
  const [existingFiles, setExistingFiles] = useState([]);

  const [form, setForm] = useState({
    title_si: "",
    title_en: "",
    amount: "",
    category: "ground_fee",
    expense_date: defaultDate || "",
    notes: "",
  });
  const [files, setFiles] = useState([]);
  const fileInputRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [proofUrls, setProofUrls] = useState([]);

  const resetForm = () => {
    setEditingId(null);
    setExistingFiles([]);
    setForm({
      title_si: "",
      title_en: "",
      amount: "",
      category: "ground_fee",
      expense_date: getTodayIso(),
      notes: "",
    });
    setFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const startEdit = (exp) => {
    setErrorMsg("");
    setSuccessMsg("");
    setEditingId(exp.id);
    setExistingFiles(parseFileList(exp.bill_proof_url));
    setForm({
      title_si: exp.title_si || "",
      title_en: exp.title_en || "",
      amount: String(exp.amount ?? ""),
      category: exp.category || "ground_fee",
      expense_date: exp.expense_date || getTodayIso(),
      notes: exp.notes || "",
    });
    setFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (exp) => {
    const title = localizedField(exp.title_si, exp.title_en);
    const confirmed = window.confirm(
      lang === "en"
        ? `Delete expense "${title}"?`
        : `"${title}" වියදම් වාර්තාව මකන්නද?`
    );
    if (!confirmed) return;

    setBusyId(exp.id);
    setErrorMsg("");
    setSuccessMsg("");

    const { error } = await supabase.from("expenses").delete().eq("id", exp.id);

    if (error) {
      setErrorMsg(error.message);
    } else {
      if (editingId === exp.id) resetForm();
      setSuccessMsg(lang === "en" ? "Deleted successfully" : "සාර්ථකව මකන ලදී");
      await onRefresh();
    }
    setBusyId(null);
  };

  const handleFileSelect = (e) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length > 0) {
      setFiles((prev) => [...prev, ...picked]);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeFile = (idx) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const removeExistingFile = (idx) => {
    setExistingFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title_si.trim() || !form.amount) return;
    setSaving(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      let uploadedPaths = [];
      if (files.length > 0) {
        uploadedPaths = await Promise.all(
          files.map((f) =>
            uploadToStorage(supabase, f, "expenses", "receipts-and-attachments")
          )
        );
      }

      const finalPaths = editingId
        ? [...existingFiles, ...uploadedPaths]
        : uploadedPaths;
      const billProofPath = serializeFileList(finalPaths);

      const payload = {
        title_si: form.title_si.trim(),
        title_en: form.title_en.trim() || null,
        amount: Number(form.amount),
        category: form.category,
        expense_date: form.expense_date,
        bill_proof_url: billProofPath,
        notes: form.notes.trim() || null,
      };

      const { error } = editingId
        ? await supabase.from("expenses").update(payload).eq("id", editingId)
        : await supabase.from("expenses").insert({
            ...payload,
            logged_by: currentUserId,
          });

      if (error) throw error;

      resetForm();
      setSuccessMsg(t.savedSuccess);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openProof = async (path) => {
    const urls = await resolveStorageUrls(
      supabase,
      path,
      "receipts-and-attachments"
    );
    if (urls.length > 0) setProofUrls(urls);
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-xl border border-gcc-border bg-white p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-gcc-text">
            {editingId
              ? lang === "en"
                ? "Edit Expense"
                : "වියදම සංස්කරණය කරන්න"
              : t.logExpense}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-gcc-border px-2.5 text-xs font-medium text-gcc-muted hover:bg-gray-50"
            >
              <X className="h-3.5 w-3.5" />
              {t.cancel}
            </button>
          )}
        </div>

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
            {t.receiptOptional} ({existingFiles.length + files.length})
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf"
            multiple
            onChange={handleFileSelect}
            className="block w-full rounded-xl border border-gcc-border bg-gcc-bg p-2 text-xs text-gcc-muted file:mr-3 file:rounded-lg file:border-0 file:bg-gcc-green file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
          />

          {existingFiles.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {existingFiles.map((path, idx) => (
                <span
                  key={`existing-${idx}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-gcc-green/30 bg-gcc-green/5 px-2 py-1 text-[11px] text-gcc-green"
                >
                  <button
                    type="button"
                    onClick={() => openProof(path)}
                    className="hover:underline"
                  >
                    {lang === "en" ? `Saved Bill #${idx + 1}` : `සුරැකි බිල්පත #${idx + 1}`}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeExistingFile(idx)}
                    className="text-gcc-maroon hover:opacity-75"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {files.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {files.map((f, idx) => (
                <span
                  key={`${f.name}-${idx}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-gcc-border bg-gcc-bg px-2 py-1 text-[11px] text-gcc-text"
                >
                  <span className="max-w-[120px] truncate">{f.name}</span>
                  <button
                    type="button"
                    onClick={() => removeFile(idx)}
                    className="text-gcc-maroon hover:opacity-75"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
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
            className="flex flex-col justify-between gap-3 rounded-xl border border-gcc-border bg-white p-4 sm:flex-row sm:items-center"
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
              {exp.notes && (
                <p className="mt-0.5 text-xs text-gcc-muted">{exp.notes}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-gcc-maroon tabular-nums">
                -{formatLKR(exp.amount)}
              </span>
              {exp.bill_proof_url && (
                <button
                  type="button"
                  onClick={() => openProof(exp.bill_proof_url)}
                  className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-gcc-border text-gcc-maroon hover:bg-gray-50"
                  title={t.viewBill}
                >
                  <Receipt className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => startEdit(exp)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-gcc-border px-2.5 text-xs font-medium text-gcc-text hover:bg-gray-50"
                title={lang === "en" ? "Edit" : "සංස්කරණය"}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{lang === "en" ? "Edit" : "සංස්කරණය"}</span>
              </button>
              <button
                type="button"
                disabled={busyId === exp.id}
                onClick={() => handleDelete(exp)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-gcc-maroon/30 bg-gcc-maroon/5 px-2.5 text-xs font-medium text-gcc-maroon hover:bg-gcc-maroon/10 disabled:opacity-50"
                title={lang === "en" ? "Delete" : "මකන්න"}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{lang === "en" ? "Delete" : "මකන්න"}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      <ProofModal urls={proofUrls} onClose={() => setProofUrls([])} />
    </div>
  );
}