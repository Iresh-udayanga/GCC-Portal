"use client";

import { useRef, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { createClient } from "../../lib/supabase/client";
import {
  formatLKR,
  getTodayIso,
  parseFileList,
  resolveStorageUrls,
  serializeFileList,
  uploadToStorage,
} from "../../lib/format";
import { ProofModal } from "../ProofModal";
import { Globe, Pencil, Receipt, Trash2, X } from "lucide-react";

export function DonationsSection({ donations, currentUserId, defaultDate, onRefresh }) {
  const { lang, t, localizedField } = useLanguage();
  const supabase = createClient();

  const [editingId, setEditingId] = useState(null);
  const [existingFiles, setExistingFiles] = useState([]);

  const [form, setForm] = useState({
    contributor_name_si: "",
    contributor_name_en: "",
    type: "donation",
    amount: "",
    purpose_si: "",
    purpose_en: "",
    received_date: defaultDate || "",
    is_public: false,
    is_item: false,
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
      contributor_name_si: "",
      contributor_name_en: "",
      type: "donation",
      amount: "",
      purpose_si: "",
      purpose_en: "",
      received_date: getTodayIso(),
      is_public: false,
      is_item: false,
    });
    setFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const startEdit = (d) => {
    setErrorMsg("");
    setSuccessMsg("");
    const isItem = Number(d.amount) === 0;
    setEditingId(d.id);
    setExistingFiles(parseFileList(d.proof_url));
    setForm({
      contributor_name_si: d.contributor_name_si || "",
      contributor_name_en: d.contributor_name_en || "",
      type: d.type || "donation",
      amount: isItem ? "0" : String(d.amount ?? ""),
      purpose_si: d.purpose_si || "",
      purpose_en: d.purpose_en || "",
      received_date: d.received_date || getTodayIso(),
      is_public: Boolean(d.is_public),
      is_item: isItem,
    });
    setFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (d) => {
    const name = localizedField(d.contributor_name_si, d.contributor_name_en);
    const confirmed = window.confirm(
      lang === "en"
        ? `Delete donation/sponsorship from "${name}"?`
        : `"${name}" ආධාර / අනුග්‍රහ වාර්තාව මකන්නද?`
    );
    if (!confirmed) return;

    setBusyId(d.id);
    setErrorMsg("");
    setSuccessMsg("");

    const { error } = await supabase
      .from("donations_sponsorships")
      .delete()
      .eq("id", d.id);

    if (error) {
      setErrorMsg(error.message);
    } else {
      if (editingId === d.id) resetForm();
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
    if (
      !form.contributor_name_si.trim() ||
      !form.purpose_si.trim() ||
      (!form.is_item && !form.amount)
    )
      return;
    setSaving(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      let uploadedPaths = [];
      if (files.length > 0) {
        uploadedPaths = await Promise.all(
          files.map((f) =>
            uploadToStorage(supabase, f, "donations", "receipts-and-attachments")
          )
        );
      }

      const finalPaths = editingId
        ? [...existingFiles, ...uploadedPaths]
        : uploadedPaths;
      const proofPath = serializeFileList(finalPaths);

      const payload = {
        contributor_name_si: form.contributor_name_si.trim(),
        contributor_name_en: form.contributor_name_en.trim() || null,
        type: form.type,
        amount: form.is_item ? 0 : Number(form.amount),
        purpose_si: form.purpose_si.trim(),
        purpose_en: form.purpose_en.trim() || null,
        received_date: form.received_date,
        proof_url: proofPath,
        is_public: form.is_public,
      };

      const { error } = editingId
        ? await supabase
            .from("donations_sponsorships")
            .update(payload)
            .eq("id", editingId)
        : await supabase.from("donations_sponsorships").insert({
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
                ? "Edit Donation / Sponsorship"
                : "ආධාර / අනුග්‍රහ සංස්කරණය කරන්න"
              : t.logDonation}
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
              {t.contributorNameSi} *
            </label>
            <input
              type="text"
              required
              value={form.contributor_name_si}
              onChange={(e) =>
                setForm((p) => ({ ...p, contributor_name_si: e.target.value }))
              }
              className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.contributorNameEn}
            </label>
            <input
              type="text"
              value={form.contributor_name_en}
              onChange={(e) =>
                setForm((p) => ({ ...p, contributor_name_en: e.target.value }))
              }
              className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
            />
          </div>
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-gcc-border bg-gcc-bg px-3.5">
          <input
            type="checkbox"
            checked={form.is_item}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                is_item: e.target.checked,
                amount: e.target.checked ? "0" : p.amount,
              }))
            }
            className="h-4 w-4 accent-gcc-green"
          />
          <span className="text-xs font-medium text-gcc-text">
            {t.itemDonationToggle}
          </span>
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.category}
            </label>
            <select
              value={form.type}
              onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
              className="min-h-[44px] w-full rounded-xl border border-gcc-border bg-white px-3 text-sm outline-none focus:border-gcc-green"
            >
              <option value="donation">{t.donation}</option>
              <option value="sponsorship">{t.sponsorship}</option>
            </select>
          </div>

          {!form.is_item && (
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
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.date} *
            </label>
            <input
              type="date"
              required
              value={form.received_date}
              onChange={(e) =>
                setForm((p) => ({ ...p, received_date: e.target.value }))
              }
              className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.purposeSi} *
            </label>
            <input
              type="text"
              required
              value={form.purpose_si}
              onChange={(e) => setForm((p) => ({ ...p, purpose_si: e.target.value }))}
              className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.purposeEn}
            </label>
            <input
              type="text"
              value={form.purpose_en}
              onChange={(e) => setForm((p) => ({ ...p, purpose_en: e.target.value }))}
              className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
            />
          </div>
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
                    {lang === "en" ? `Saved Proof #${idx + 1}` : `සුරැකි රිසිට්පත #${idx + 1}`}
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

        <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-gcc-border bg-gcc-bg px-3.5">
          <input
            type="checkbox"
            checked={form.is_public}
            onChange={(e) =>
              setForm((p) => ({ ...p, is_public: e.target.checked }))
            }
            className="h-4 w-4 accent-gcc-green"
          />
          <span className="text-xs font-medium text-gcc-text">
            {t.showOnPublic}
          </span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] w-full rounded-xl bg-gcc-green text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
        >
          {saving ? "..." : t.save}
        </button>
      </form>

      <div className="space-y-2.5">
        {donations.map((d) => (
          <div
            key={d.id}
            className="flex flex-col justify-between gap-3 rounded-xl border border-gcc-border bg-white p-4 sm:flex-row sm:items-center"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-gcc-gold/15 px-2 py-0.5 text-[11px] font-semibold text-gcc-gold">
                  {d.type === "sponsorship" ? t.sponsorship : t.donation}
                </span>
                {d.is_public && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-gcc-green/10 px-2 py-0.5 text-[10px] font-semibold text-gcc-green">
                    <Globe className="h-3 w-3" />
                    Public
                  </span>
                )}
                <span className="text-xs text-gcc-muted tabular-nums">
                  {d.received_date}
                </span>
              </div>
              <p className="mt-1 text-sm font-bold text-gcc-text">
                {localizedField(d.contributor_name_si, d.contributor_name_en)}
              </p>
              <p className="text-xs text-gcc-muted">
                {localizedField(d.purpose_si, d.purpose_en)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {Number(d.amount) === 0 ? (
                <span className="rounded-md bg-gcc-gold/15 px-2 py-0.5 text-xs font-semibold text-gcc-gold">
                  {t.itemDonationBadge}
                </span>
              ) : (
                <span className="text-sm font-bold text-gcc-green tabular-nums">
                  +{formatLKR(d.amount)}
                </span>
              )}
              {d.proof_url && (
                <button
                  type="button"
                  onClick={() => openProof(d.proof_url)}
                  className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-gcc-border text-gcc-text hover:bg-gray-50"
                  title={t.viewBill}
                >
                  <Receipt className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => startEdit(d)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-gcc-border px-2.5 text-xs font-medium text-gcc-text hover:bg-gray-50"
                title={lang === "en" ? "Edit" : "සංස්කරණය"}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{lang === "en" ? "Edit" : "සංස්කරණය"}</span>
              </button>
              <button
                type="button"
                disabled={busyId === d.id}
                onClick={() => handleDelete(d)}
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