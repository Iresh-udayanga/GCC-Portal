"use client";

import { useEffect, useState } from "react";
import { AppShell } from "../../components/AppShell";
import { FinancialPulseCard } from "../../components/FinancialPulseCard";
import { useLanguage } from "../../context/LanguageContext";
import { createClient } from "../../lib/supabase/client";
import { Receipt, X } from "lucide-react";

export default function FeedPage() {
  const { t, localizedField } = useLanguage();
  const [items, setItems] = useState([]);
  const [billUrl, setBillUrl] = useState(null);
  const supabase = createClient();

  useEffect(() => {
    async function loadFeed() {
      const [postsRes, expensesRes, donationsRes] = await Promise.all([
        supabase.from("feed_posts").select("*").order("published_at", { ascending: false }).limit(20),
        supabase.from("expenses").select("*").order("created_at", { ascending: false }).limit(15),
        supabase.from("donations_sponsorships").select("*").order("created_at", { ascending: false }).limit(15),
      ]);

      const merged = [
        ...(postsRes.data || []).map((p) => ({
          id: `post-${p.id}`,
          kind: "post",
          date: p.published_at,
          badge: p.post_type.replace("_", " ").toUpperCase(),
          title: localizedField(p.title_si, p.title_en),
          body: localizedField(p.content_si, p.content_en),
          attachment: p.attachment_url,
        })),
        ...(expensesRes.data || []).map((e) => ({
          id: `exp-${e.id}`,
          kind: "expense",
          date: e.created_at,
          badge: t.expenses,
          title: localizedField(e.title_si, e.title_en),
          amount: Number(e.amount),
          billPath: e.bill_proof_url,
          body: e.notes || e.expense_date,
        })),
        ...(donationsRes.data || []).map((d) => ({
          id: `don-${d.id}`,
          kind: "donation",
          date: d.created_at,
          badge: t.donationsSponsors,
          title: localizedField(d.contributor_name_si, d.contributor_name_en),
          amount: Number(d.amount),
          body: localizedField(d.purpose_si, d.purpose_en),
        })),
      ].sort((a, b) => new Date(b.date) - new Date(a.date));

      setItems(merged);
    }
    loadFeed();
  }, [t]);

  const openBill = async (path) => {
    if (path.startsWith("http")) {
      setBillUrl(path);
      return;
    }
    const { data } = await supabase.storage
      .from("receipts-and-attachments")
      .createSignedUrl(path, 300);
    if (data?.signedUrl) setBillUrl(data.signedUrl);
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <FinancialPulseCard />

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
                    {item.kind === "expense" ? "-" : "+"} රු.{" "}
                    {item.amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </span>
                )}
              </div>

              <h3 className="mt-2 text-base font-bold text-gcc-text">{item.title}</h3>
              {item.body && (
                <p className="mt-1 whitespace-pre-line text-sm text-gcc-muted">{item.body}</p>
              )}

              {item.billPath && (
                <button
                  onClick={() => openBill(item.billPath)}
                  className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-gcc-border px-3 text-xs font-medium text-gcc-text hover:bg-gray-50"
                >
                  <Receipt className="h-4 w-4 text-gcc-maroon" />
                  {t.viewBill}
                </button>
              )}
            </article>
          ))}
        </div>
      </div>

      {/* Receipt Preview Modal */}
      {billUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="relative max-h-[90vh] w-full max-w-lg overflow-auto rounded-xl bg-white p-4">
            <button
              onClick={() => setBillUrl(null)}
              className="mb-2 ml-auto flex h-9 w-9 items-center justify-center rounded-lg border border-gcc-border"
            >
              <X className="h-4 w-4" />
            </button>
            <img src={billUrl} alt="Receipt" className="w-full rounded-lg object-contain" />
          </div>
        </div>
      )}
    </AppShell>
  );
}