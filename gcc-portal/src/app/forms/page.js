"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell } from "../../components/AppShell";
import { useLanguage } from "../../context/LanguageContext";
import { createClient } from "../../lib/supabase/client";
import { CheckCircle2, ClipboardList, Phone, Search, Users } from "lucide-react";

export default function FormsAndDirectoryPage() {
  const { t, localizedField } = useLanguage();
  const supabase = createClient();

  const [activeTab, setActiveTab] = useState("forms");
  const [userId, setUserId] = useState(null);
  const [forms, setForms] = useState([]);
  const [responsesMap, setResponsesMap] = useState({});
  const [draftAnswers, setDraftAnswers] = useState({});
  const [submittingFormId, setSubmittingFormId] = useState(null);
  const [formError, setFormError] = useState("");

  const [members, setMembers] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadData() {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !active) return;
      setUserId(user.id);

      const [formsRes, respRes, membersRes] = await Promise.all([
        supabase
          .from("custom_forms")
          .select("*")
          .eq("is_active", true)
          .order("created_at", { ascending: false }),
        supabase
          .from("form_responses")
          .select("*")
          .eq("profile_id", user.id),
        supabase
          .from("club_members")
          .select("*")
          .eq("is_active", true)
          .order("display_name_si", { ascending: true }),
      ]);

      if (!active) return;
      setForms(formsRes.data || []);

      const map = {};
      for (const r of respRes.data || []) {
        map[r.form_id] = r.answers || {};
      }
      setResponsesMap(map);
      setMembers(membersRes.data || []);
      setLoading(false);
    }
    loadData();
    return () => {
      active = false;
    };
  }, []);

  const updateDraftField = (formId, fieldId, value) => {
    setDraftAnswers((prev) => ({
      ...prev,
      [formId]: {
        ...(prev[formId] || {}),
        [fieldId]: value,
      },
    }));
  };

  const handleFormSubmit = async (e, form) => {
    e.preventDefault();
    if (!userId) return;
    setFormError("");
    setSubmittingFormId(form.id);

    const fields = Array.isArray(form.fields) ? form.fields : [];
    const formDraft = draftAnswers[form.id] || {};
    const answers = {};
    for (const f of fields) {
      if (f.type === "checkbox") {
        answers[f.id] = Boolean(formDraft[f.id]);
      } else {
        answers[f.id] = formDraft[f.id] ?? "";
      }
    }

    const { error } = await supabase.from("form_responses").insert({
      form_id: form.id,
      profile_id: userId,
      answers,
    });

    if (error) {
      setFormError(error.message);
    } else {
      setResponsesMap((prev) => ({ ...prev, [form.id]: answers }));
    }
    setSubmittingFormId(null);
  };

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) => {
      const si = (m.display_name_si || "").toLowerCase();
      const en = (m.display_name_en || "").toLowerCase();
      const ph = (m.phone_number || "").toLowerCase();
      return si.includes(q) || en.includes(q) || ph.includes(q);
    });
  }, [members, searchQuery]);

  return (
    <AppShell>
      <div className="space-y-5">
        {/* Sub-tab Switcher */}
        <div className="inline-flex rounded-xl border border-gcc-border bg-white p-1">
          <button
            onClick={() => setActiveTab("forms")}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 text-xs font-semibold transition ${
              activeTab === "forms"
                ? "bg-gcc-green text-white"
                : "text-gcc-muted hover:text-gcc-text"
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            {t.activeForms}
          </button>
          <button
            onClick={() => setActiveTab("directory")}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 text-xs font-semibold transition ${
              activeTab === "directory"
                ? "bg-gcc-green text-white"
                : "text-gcc-muted hover:text-gcc-text"
            }`}
          >
            <Users className="h-4 w-4" />
            {t.memberDirectory}
          </button>
        </div>

        {loading ? (
          <div className="rounded-xl border border-gcc-border bg-white p-6 text-center text-sm text-gcc-muted">
            ...
          </div>
        ) : activeTab === "forms" ? (
          <section className="space-y-4">
            {formError && (
              <div className="rounded-xl border border-gcc-maroon/30 bg-gcc-maroon/10 p-3 text-xs text-gcc-maroon">
                {formError}
              </div>
            )}

            {forms.length === 0 ? (
              <div className="rounded-xl border border-gcc-border bg-white p-6 text-center text-sm text-gcc-muted">
                {t.noActiveForms}
              </div>
            ) : (
              forms.map((form) => {
                const submittedAnswers = responsesMap[form.id];
                const isSubmitted = Boolean(submittedAnswers);
                const fields = Array.isArray(form.fields) ? form.fields : [];
                const formDraft = draftAnswers[form.id] || {};

                return (
                  <div
                    key={form.id}
                    className="rounded-xl border border-gcc-border bg-white p-4 md:p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-base font-bold text-gcc-text">
                          {localizedField(form.title_si, form.title_en)}
                        </h2>
                        {(form.description_si || form.description_en) && (
                          <p className="mt-1 text-xs text-gcc-muted">
                            {localizedField(
                              form.description_si,
                              form.description_en
                            )}
                          </p>
                        )}
                      </div>

                      {isSubmitted && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-gcc-green/10 px-2.5 py-1 text-[11px] font-semibold text-gcc-green">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {t.submitted}
                        </span>
                      )}
                    </div>

                    {isSubmitted ? (
                      <div className="mt-4 space-y-2 border-t border-gcc-border pt-3">
                        {fields.map((field) => {
                          const val = submittedAnswers[field.id];
                          return (
                            <div
                              key={field.id}
                              className="flex flex-wrap justify-between gap-2 rounded-lg bg-gcc-bg px-3 py-2 text-xs"
                            >
                              <span className="font-medium text-gcc-muted">
                                {localizedField(field.label_si, field.label_en)}
                              </span>
                              <span className="font-semibold text-gcc-text">
                                {typeof val === "boolean"
                                  ? val
                                    ? "✓"
                                    : "—"
                                  : String(val || "—")}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <form
                        onSubmit={(e) => handleFormSubmit(e, form)}
                        className="mt-4 space-y-3 border-t border-gcc-border pt-4"
                      >
                        {fields.map((field) => {
                          const label = localizedField(
                            field.label_si,
                            field.label_en
                          );
                          const val = formDraft[field.id];

                          if (field.type === "checkbox") {
                            return (
                              <label
                                key={field.id}
                                className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-gcc-border bg-gcc-bg px-3.5"
                              >
                                <input
                                  type="checkbox"
                                  checked={Boolean(val)}
                                  onChange={(e) =>
                                    updateDraftField(
                                      form.id,
                                      field.id,
                                      e.target.checked
                                    )
                                  }
                                  className="h-4 w-4 accent-gcc-green"
                                />
                                <span className="text-sm text-gcc-text">
                                  {label}
                                </span>
                              </label>
                            );
                          }

                          if (field.type === "select") {
                            const opts = Array.isArray(field.options)
                              ? field.options
                              : [];
                            return (
                              <div key={field.id}>
                                <label className="mb-1 block text-xs font-medium text-gcc-text">
                                  {label}
                                </label>
                                <select
                                  required
                                  value={val || ""}
                                  onChange={(e) =>
                                    updateDraftField(
                                      form.id,
                                      field.id,
                                      e.target.value
                                    )
                                  }
                                  className="min-h-[44px] w-full rounded-xl border border-gcc-border bg-white px-3.5 text-sm outline-none focus:border-gcc-green"
                                >
                                  <option value="" disabled>
                                    —
                                  </option>
                                  {opts.map((opt, idx) => (
                                    <option key={idx} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            );
                          }

                          return (
                            <div key={field.id}>
                              <label className="mb-1 block text-xs font-medium text-gcc-text">
                                {label}
                              </label>
                              <input
                                type={field.type === "number" ? "number" : "text"}
                                required
                                value={val || ""}
                                onChange={(e) =>
                                  updateDraftField(
                                    form.id,
                                    field.id,
                                    e.target.value
                                  )
                                }
                                className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
                              />
                            </div>
                          );
                        })}

                        <button
                          type="submit"
                          disabled={submittingFormId === form.id}
                          className="min-h-[44px] w-full rounded-xl bg-gcc-green px-4 text-sm font-medium text-white hover:opacity-95 disabled:opacity-50"
                        >
                          {submittingFormId === form.id ? "..." : t.submitForm}
                        </button>
                      </form>
                    )}
                  </div>
                );
              })
            )}
          </section>
        ) : (
          <section className="space-y-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-gcc-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchMembers}
                className="min-h-[44px] w-full rounded-xl border border-gcc-border bg-white pr-4 pl-10 text-sm text-gcc-text outline-none focus:border-gcc-green"
              />
            </div>

            {filteredMembers.length === 0 ? (
              <div className="rounded-xl border border-gcc-border bg-white p-6 text-center text-sm text-gcc-muted">
                {t.noMembersFound}
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredMembers.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-gcc-border bg-white p-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-sm font-bold text-gcc-text">
                          {localizedField(m.display_name_si, m.display_name_en)}
                        </h3>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                            m.profile_id
                              ? "bg-gcc-green/10 text-gcc-green"
                              : "bg-gray-100 text-gcc-muted"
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

                    {m.phone_number && (
                      <a
                        href={`tel:${m.phone_number}`}
                        className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-gcc-border bg-gcc-bg px-3.5 text-xs font-semibold text-gcc-green hover:bg-gray-100"
                      >
                        <Phone className="h-4 w-4" />
                        <span>{t.call}</span>
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}
