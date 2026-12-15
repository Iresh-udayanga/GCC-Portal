"use client";

import { useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { createClient } from "../../lib/supabase/client";
import { Download, Eye, Plus, Trash2, X } from "lucide-react";

const createEmptyField = () => ({
  id: `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  label_si: "",
  label_en: "",
  type: "text",
  optionsRaw: "",
});

export function FormBuilderSection({
  forms,
  responsesByForm,
  profilesById,
  currentUserId,
  onRefresh,
}) {
  const { t, localizedField } = useLanguage();
  const supabase = createClient();

  const [titleSi, setTitleSi] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [descSi, setDescSi] = useState("");
  const [descEn, setDescEn] = useState("");
  const [fields, setFields] = useState([createEmptyField()]);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [viewingForm, setViewingForm] = useState(null);

  const updateField = (idx, patch) => {
    setFields((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const removeField = (idx) => {
    setFields((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleCreateForm = async (e) => {
    e.preventDefault();
    if (!titleSi.trim()) return;
    setSaving(true);
    setErrorMsg("");
    setSuccessMsg("");

    const preparedFields = fields
      .filter((f) => f.label_si.trim().length > 0)
      .map((f) => ({
        id: f.id,
        label_si: f.label_si.trim(),
        label_en: f.label_en.trim() || null,
        type: f.type,
        ...(f.type === "select"
          ? {
              options: f.optionsRaw
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            }
          : {}),
      }));

    if (preparedFields.length === 0) {
      setErrorMsg("Please add at least one field.");
      setSaving(false);
      return;
    }

    const { error } = await supabase.from("custom_forms").insert({
      created_by: currentUserId,
      title_si: titleSi.trim(),
      title_en: titleEn.trim() || null,
      description_si: descSi.trim() || null,
      description_en: descEn.trim() || null,
      fields: preparedFields,
      is_active: true,
    });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setTitleSi("");
      setTitleEn("");
      setDescSi("");
      setDescEn("");
      setFields([createEmptyField()]);
      setSuccessMsg(t.savedSuccess);
      await onRefresh();
    }
    setSaving(false);
  };

  const toggleActive = async (form) => {
    await supabase
      .from("custom_forms")
      .update({ is_active: !form.is_active })
      .eq("id", form.id);
    await onRefresh();
  };

  const exportCsv = (form) => {
    const formFields = Array.isArray(form.fields) ? form.fields : [];
    const responses = responsesByForm[form.id] || [];

    const escapeCsv = (val) => {
      const str = String(val ?? "").replace(/"/g, '""');
      return `"${str}"`;
    };

    const headers = [
      "Member Name",
      "Phone",
      "Submitted At",
      ...formFields.map((f) => localizedField(f.label_si, f.label_en)),
    ];

    const rows = responses.map((r) => {
      const prof = profilesById[r.profile_id];
      const name = prof
        ? localizedField(prof.full_name_si, prof.full_name_en)
        : r.profile_id;
      const phone = prof?.phone_number || "";
      const answers = r.answers || {};
      return [
        name,
        phone,
        r.submitted_at,
        ...formFields.map((f) => answers[f.id] ?? ""),
      ]
        .map(escapeCsv)
        .join(",");
    });

    const csvContent = "\uFEFF" + [headers.map(escapeCsv).join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `gcc-form-${form.id.slice(0, 8)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleCreateForm}
        className="space-y-3 rounded-xl border border-gcc-border bg-white p-4"
      >
        <h2 className="text-sm font-bold text-gcc-text">{t.formBuilder}</h2>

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
              {t.formTitleSi} *
            </label>
            <input
              type="text"
              required
              value={titleSi}
              onChange={(e) => setTitleSi(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.formTitleEn}
            </label>
            <input
              type="text"
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.formDescSi}
            </label>
            <input
              type="text"
              value={descSi}
              onChange={(e) => setDescSi(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.formDescEn}
            </label>
            <input
              type="text"
              value={descEn}
              onChange={(e) => setDescEn(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
            />
          </div>
        </div>

        <div className="space-y-3 pt-2">
          {fields.map((field, idx) => (
            <div
              key={field.id}
              className="space-y-2 rounded-xl border border-gcc-border bg-gcc-bg p-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gcc-muted">
                  #{idx + 1}
                </span>
                {fields.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeField(idx)}
                    className="text-gcc-maroon hover:opacity-80"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder={`${t.fieldLabelSi} *`}
                  value={field.label_si}
                  onChange={(e) =>
                    updateField(idx, { label_si: e.target.value })
                  }
                  className="min-h-[40px] rounded-xl border border-gcc-border bg-white px-3 text-xs outline-none focus:border-gcc-green"
                />
                <input
                  type="text"
                  placeholder={t.fieldLabelEn}
                  value={field.label_en}
                  onChange={(e) =>
                    updateField(idx, { label_en: e.target.value })
                  }
                  className="min-h-[40px] rounded-xl border border-gcc-border bg-white px-3 text-xs outline-none focus:border-gcc-green"
                />
                <select
                  value={field.type}
                  onChange={(e) => updateField(idx, { type: e.target.value })}
                  className="min-h-[40px] rounded-xl border border-gcc-border bg-white px-3 text-xs outline-none focus:border-gcc-green"
                >
                  <option value="text">Text</option>
                  <option value="number">Number</option>
                  <option value="select">Select (Dropdown)</option>
                  <option value="checkbox">Checkbox</option>
                </select>
              </div>

              {field.type === "select" && (
                <input
                  type="text"
                  placeholder={t.optionsComma}
                  value={field.optionsRaw}
                  onChange={(e) =>
                    updateField(idx, { optionsRaw: e.target.value })
                  }
                  className="min-h-[40px] w-full rounded-xl border border-gcc-border bg-white px-3 text-xs outline-none focus:border-gcc-green"
                />
              )}
            </div>
          ))}

          <button
            type="button"
            onClick={() => setFields((prev) => [...prev, createEmptyField()])}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-gcc-border bg-white px-3.5 text-xs font-semibold text-gcc-green hover:bg-gray-50"
          >
            <Plus className="h-4 w-4" />
            {t.addField.replace(/^\+\s*/, "")}
          </button>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] w-full rounded-xl bg-gcc-green text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
        >
          {saving ? "..." : t.createForm}
        </button>
      </form>

      {/* Existing Forms List */}
      <div className="space-y-2.5">
        {forms.map((form) => {
          const count = (responsesByForm[form.id] || []).length;
          return (
            <div
              key={form.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-gcc-border bg-white p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-gcc-text">
                    {localizedField(form.title_si, form.title_en)}
                  </h3>
                  <button
                    onClick={() => toggleActive(form)}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                      form.is_active
                        ? "bg-gcc-green/10 text-gcc-green"
                        : "bg-gray-100 text-gcc-muted"
                    }`}
                  >
                    {form.is_active ? t.active : t.inactive}
                  </button>
                </div>
                <p className="mt-0.5 text-xs text-gcc-muted tabular-nums">
                  {t.responses}: {count}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setViewingForm(form)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-gcc-border px-3 text-xs font-semibold text-gcc-text hover:bg-gray-50"
                >
                  <Eye className="h-3.5 w-3.5" />
                  {t.responses}
                </button>
                <button
                  onClick={() => exportCsv(form)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gcc-green px-3 text-xs font-semibold text-white hover:opacity-95"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t.exportCsv}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Responses Viewer Modal */}
      {viewingForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setViewingForm(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-xl border border-gcc-border bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-gcc-text">
                {localizedField(viewingForm.title_si, viewingForm.title_en)} —{" "}
                {t.responses}
              </h3>
              <button
                onClick={() => setViewingForm(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-gcc-border"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {(responsesByForm[viewingForm.id] || []).length === 0 ? (
              <p className="py-6 text-center text-xs text-gcc-muted">
                {t.noRecords}
              </p>
            ) : (
              <div className="space-y-3">
                {(responsesByForm[viewingForm.id] || []).map((resp) => {
                  const prof = profilesById[resp.profile_id];
                  const formFields = Array.isArray(viewingForm.fields)
                    ? viewingForm.fields
                    : [];
                  return (
                    <div
                      key={resp.id}
                      className="rounded-xl border border-gcc-border bg-gcc-bg p-3"
                    >
                      <p className="text-xs font-bold text-gcc-text">
                        {prof
                          ? localizedField(prof.full_name_si, prof.full_name_en)
                          : resp.profile_id}
                        {prof?.phone_number ? ` • ${prof.phone_number}` : ""}
                      </p>
                      <div className="mt-2 space-y-1">
                        {formFields.map((f) => (
                          <div
                            key={f.id}
                            className="flex justify-between gap-2 text-xs"
                          >
                            <span className="text-gcc-muted">
                              {localizedField(f.label_si, f.label_en)}:
                            </span>
                            <span className="font-semibold text-gcc-text">
                              {typeof resp.answers?.[f.id] === "boolean"
                                ? resp.answers[f.id]
                                  ? "✓"
                                  : "—"
                                : String(resp.answers?.[f.id] ?? "—")}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
