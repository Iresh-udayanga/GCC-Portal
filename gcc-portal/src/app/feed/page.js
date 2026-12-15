"use client";

import { useEffect, useState } from "react";
import { AppShell } from "../../components/AppShell";
import { FinancialPulseCard } from "../../components/FinancialPulseCard";
import { ProofModal } from "../../components/ProofModal";
import { useLanguage } from "../../context/LanguageContext";
import { createClient } from "../../lib/supabase/client";
import { formatLKR, getCategoryLabel, resolveStorageUrl } from "../../lib/format";
import { FileText, Receipt } from "lucide-react";

export default function FeedPage() {
  const { lang, t, localizedField } = useLanguage();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [proofUrl, setProofUrl] = useState(null);
  const supabase = createClient();

  useEffect(() => {
    let active = true;
    async function loadFeed() {
      const [postsRes, expensesRes, donationsRes] = await Promise.all([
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
      ]);

      if (!active) return;

      const postsWithUrls = await Promise.all(
        (postsRes.data || []).map(async (p) => ({
          id: `post-${p.id}`,
          kind: "post",
          date: p.published_at,
          badge: p.post_type.replace(/_/g, " ").toUpperCase(),
          title: localizedField(p.title_si, p.title_en),
          body: localizedField(p.content_si, p.content_en),
          imageUrl: p.image_url
            ? await resolveStorageUrl(supabase, p.image_url, "club-media")
            : null,
          attachmentPath: p.attachment_url,
        }))
      );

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

  const openProof = async (path, bucket = "receipts-and-attachments") => {
    const url = await resolveStorageUrl(supabase, path, bucket);
    if (url) setProofUrl(url);
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <FinancialPulseCard />

        {loading ? (
          <div className="rounded-xl border border-gcc-border bg-white p-6 text-center text-sm text-gcc-muted">
            ...
          </div>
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
                  {item.amount !== undefined && (
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        item.kind === "expense" ? "text-gcc-maroon" : "text-gcc-green"
                      }`}
                    >
                      {item.kind === "expense" ? "-" : "+"} {formatLKR(item.amount)}
                    </span>
                  )}
                </div>

                <h3 className="mt-2 text-base font-bold text-gcc-text">{item.title}</h3>
                {item.body && (
                  <p className="mt-1 whitespace-pre-line text-sm text-gcc-muted">{item.body}</p>
                )}

                {item.imageUrl && (
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="mt-3 max-h-80 w-full rounded-xl border border-gcc-border object-cover"
                  />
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

      <ProofModal url={proofUrl} onClose={() => setProofUrl(null)} />
    </AppShell>
  );
}
