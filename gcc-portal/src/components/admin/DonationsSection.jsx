"use client";

import { useRef, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { createClient } from "../../lib/supabase/client";
import {
  formatLKR,
  getTodayIso,
  resolveStorageUrls,
  serializeFileList,
  uploadToStorage,
} from "../../lib/format";
import { ProofModal } from "../ProofModal";
import { Globe, Receipt, X } from "lucide-react";

export function DonationsSection({ donations, currentUserId, defaultDate, onRefresh }) {
  const { t, localizedField } = useLanguage();
  const supabase = createClient();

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
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [proofUrls, setProofUrls] = useState([]);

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
      let proofPath = null;
      if (files.length > 0) {
        const uploaded = await Promise.all(
          files.map((f) =>
            uploadToStorage(supabase, f, "donations", "receipts-and-attachments")
          )
        );
        proofPath = serializeFileList(uploaded);
      }

      const { error } = await supabase.from("donations_sponsorships").insert({
        logged_by: currentUserId,
        contributor_name_si: form.contributor_name_si.trim(),
        contributor_name_en: form.contributor_name_en.trim() || null,
        type: form.type,
        amount: form.is_item ? 0 : Number(form.amount),
        purpose_si: form.purpose_si.trim(),
        purpose_en: form.purpose_en.trim() || null,
        received_date: form.received_date,
        proof_url: proofPath,
        is_public: form.is_public,
      });

      if (error) throw error;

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
        <h2 className="text-sm font-bold text-gcc-text">{t.logDonation}</h2>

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
            {t.receiptOptional} ({files.length})
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf"
            multiple
            onChange={handleFileSelect}
            className="block w-full rounded-xl border border-gcc-border bg-gcc-bg p-2 text-xs text-gcc-muted file:mr-3 file:rounded-lg file:border-0 file:bg-gcc-green file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
          />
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
            className="flex items-center justify-between gap-3 rounded-xl border border-gcc-border bg-white p-4"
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

            <div className="flex items-center gap-2">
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
                  onClick={() => openProof(d.proof_url)}
                  className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-gcc-border text-gcc-text hover:bg-gray-50"
                  title={t.viewBill}
                >
                  <Receipt className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <ProofModal urls={proofUrls} onClose={() => setProofUrls([])} />
    </div>
  );
}