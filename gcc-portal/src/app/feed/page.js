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
import { CheckCircle2, Clock, FileText, Newspaper, Receipt, Users } from "lucide-react";

export default function FeedPage() {
  const { lang, t, localizedField } = useLanguage();
  const [activeTab, setActiveTab] = useState("feed");
  const [items, setItems] = useState([]);
  const [members, setMembers] = useState([]);
  const [monthPayments, setMonthPayments] = useState([]);
  const [period, setPeriod] = useState(null);
  const [loading, setLoading] = useState(true);
  const [proofUrls, setProofUrls] = useState([]);
  const supabase = createClient();

  useEffect(() => {
    let active = true;
    async function loadFeed() {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;

      const [postsRes, expensesRes, donationsRes, membersRes, paymentsRes] =
        await Promise.all([
          supabase
            .from("feed_posts")
            .select("*")
            .order("published_at", { ascending: false })
            .limit(20),
          supabase
            .from("expenses")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(15),
          supabase
            .from("donations_sponsorships")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(15),
          supabase
            .from("club_members")
            .select("id, display_name_si, display_name_en, profile_id")
            .eq("is_active", true)
            .order("display_name_si", { ascending: true }),
          supabase
            .from("membership_payments")
            .select("club_member_id, amount, status")
            .eq("year", year)
            .eq("month", month)
            .eq("status", "paid"),
        ]);

      if (!active) return;
      setPeriod({ year, month });
      setMembers(membersRes.data || []);
      setMonthPayments(paymentsRes.data || []);

      const postsWithUrls = await Promise.all(
        (postsRes.data || []).map(async (p) => ({
          id: `post-${p.id}`,
          kind: "post",
          date: p.published_at,
          badge: p.post_type.replace(/_/g, " ").toUpperCase(),
          title: localizedField(p.title_si, p.title_en),
          body: localizedField(p.content_si, p.content_en),
          imageUrls: p.image_url
            ? await resolveStorageUrls(supabase, p.image_url, "club-media")
            : [],
          attachmentPath: p.attachment_url,
        }))
      );

      if (!active) return;

      const merged = [
        ...postsWithUrls,
        ...(expensesRes.data || []).map((e) => ({
          id: `exp-${e.id}`,
          kind: "expense",
          date: e.created_at,
          badge: `${t.expenses} • ${getCategoryLabel(e.category, lang)}`,
          title: localizedField(e.title_si, e.title_en),
          amount: Number(e.amount),
          billPath: e.bill_proof_url,
          body: e.notes || e.expense_date,
        })),
        ...(donationsRes.data || []).map((d) => ({
          id: `don-${d.id}`,
          kind: "donation",
          date: d.created_at,
          badge: d.type === "sponsorship" ? t.sponsorship : t.donation,
          title: localizedField(d.contributor_name_si, d.contributor_name_en),
          amount: Number(d.amount),
          billPath: d.proof_url,
          body: localizedField(d.purpose_si, d.purpose_en),
        })),
      ].sort((a, b) => new Date(b.date) - new Date(a.date));

      setItems(merged);
      setLoading(false);
    }
    loadFeed();
    return () => {
      active = false;
    };
  }, [lang, t]);

  const paidByMemberId = useMemo(() => {
    const map = {};
    for (const p of monthPayments) {
      map[p.club_member_id] = p;
    }
    return map;
  }, [monthPayments]);

  const paidCount = useMemo(
    () => members.filter((m) => Boolean(paidByMemberId[m.id])).length,
    [members, paidByMemberId]
  );

  const openProof = async (path, bucket = "receipts-and-attachments") => {
    const urls = await resolveStorageUrls(supabase, path, bucket);
    if (urls.length > 0) setProofUrls(urls);
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <FinancialPulseCard />

        {/* Highlight Tab Switcher: Feed | Monthly Member Fees */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex w-full rounded-xl border border-gcc-border bg-white p-1 sm:w-auto">
            <button
              onClick={() => setActiveTab("feed")}
              className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-lg px-4 text-xs font-semibold transition sm:flex-initial ${
                activeTab === "feed"
                  ? "bg-gcc-green text-white"
                  : "text-gcc-muted hover:text-gcc-text"
              }`}
            >
              <Newspaper className="h-4 w-4" />
              {t.feedTab}
            </button>
            <button
              onClick={() => setActiveTab("members")}
              className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-lg px-4 text-xs font-semibold transition sm:flex-initial ${
                activeTab === "members"
                  ? "bg-gcc-green text-white"
                  : "text-gcc-muted hover:text-gcc-text"
              }`}
            >
              <Users className="h-4 w-4" />
              <span>{t.monthlyFeesStatus}</span>
              {members.length > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                    activeTab === "members"
                      ? "bg-white text-gcc-green"
                      : "bg-gcc-green/10 text-gcc-green"
                  }`}
                >
                  {paidCount}/{members.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="rounded-xl border border-gcc-border bg-white p-6 text-center text-sm text-gcc-muted">
            ...
          </div>
        ) : activeTab === "members" ? (
          <section className="rounded-xl border border-gcc-border bg-white p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-gcc-text">
                  {t.monthlyFeesStatus}
                </h2>
                {period && (
                  <p className="text-xs text-gcc-muted">
                    {getMonthName(period.month, lang)} {period.year}
                  </p>
                )}
              </div>
              <span className="rounded-lg bg-gcc-green/10 px-2.5 py-1 text-xs font-semibold text-gcc-green tabular-nums">
                {t.paid}: {paidCount} / {members.length}
              </span>
            </div>

            {members.length === 0 ? (
              <p className="py-4 text-center text-xs text-gcc-muted">
                {t.noMembersFound}
              </p>
            ) : (
              <div className="space-y-2">
                {members.map((m) => {
                  const payment = paidByMemberId[m.id];
                  const isPaid = Boolean(payment);
                  return (
                    <div
                      key={m.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                        isPaid
                          ? "border-gcc-green/30 bg-gcc-green/5"
                          : "border-gcc-border bg-gcc-bg"
                      }`}
                    >
                      <span className="min-w-0 truncate text-sm font-semibold text-gcc-text">
                        {localizedField(m.display_name_si, m.display_name_en)}
                      </span>

                      {isPaid ? (
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-xs font-bold text-gcc-green tabular-nums">
                            {formatLKR(payment.amount)}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md bg-gcc-green px-2 py-0.5 text-[11px] font-semibold text-white">
                            <CheckCircle2 className="h-3 w-3" />
                            {t.paid}
                          </span>
                        </div>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-gcc-border bg-white px-2 py-0.5 text-[11px] font-medium text-gcc-muted">
                          <Clock className="h-3 w-3" />
                          {t.pending}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-gcc-border bg-white p-6 text-center text-sm text-gcc-muted">
            {t.noFeedItems}
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-gcc-border bg-white p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                      item.kind === "expense"
                        ? "bg-gcc-maroon/10 text-gcc-maroon"
                        : item.kind === "donation"
                        ? "bg-gcc-gold/15 text-gcc-gold"
                        : "bg-gcc-green/10 text-gcc-green"
                    }`}
                  >
                    {item.badge}
                  </span>
                  {item.amount !== undefined &&
                    (item.kind === "donation" && item.amount === 0 ? (
                      <span className="rounded-md bg-gcc-gold/15 px-2 py-0.5 text-xs font-semibold text-gcc-gold">
                        {t.itemDonationBadge}
                      </span>
                    ) : (
                      <span
                        className={`text-sm font-bold tabular-nums ${
                          item.kind === "expense" ? "text-gcc-maroon" : "text-gcc-green"
                        }`}
                      >
                        {item.kind === "expense" ? "-" : "+"} {formatLKR(item.amount)}
                      </span>
                    ))}
                </div>

                <h3 className="mt-2 text-base font-bold text-gcc-text">{item.title}</h3>
                {item.body && (
                  <p className="mt-1 whitespace-pre-line text-sm text-gcc-muted">{item.body}</p>
                )}

                {item.imageUrls?.length > 0 && (
                  <div
                    className={`mt-3 grid gap-2 ${
                      item.imageUrls.length === 1 ? "grid-cols-1" : "grid-cols-2"
                    }`}
                  >
                    {item.imageUrls.map((src, idx) => (
                      <img
                        key={`${item.id}-img-${idx}`}
                        src={src}
                        alt={`${item.title} ${idx + 1}`}
                        onClick={() => setProofUrls(item.imageUrls)}
                        className={`w-full cursor-pointer rounded-xl border border-gcc-border object-cover ${
                          item.imageUrls.length === 1 ? "max-h-80" : "h-44"
                        }`}
                      />
                    ))}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  {item.attachmentPath && (
                    <button
                      onClick={() => openProof(item.attachmentPath, "club-media")}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-gcc-border px-3 text-xs font-medium text-gcc-green hover:bg-gray-50"
                    >
                      <FileText className="h-4 w-4" />
                      {t.downloadPdf}
                    </button>
                  )}

                  {item.billPath && (
                    <button
                      onClick={() => openProof(item.billPath, "receipts-and-attachments")}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-gcc-border px-3 text-xs font-medium text-gcc-text hover:bg-gray-50"
                    >
                      <Receipt className="h-4 w-4 text-gcc-maroon" />
                      {t.viewBill}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <ProofModal urls={proofUrls} onClose={() => setProofUrls([])} />
    </AppShell>
  );
}