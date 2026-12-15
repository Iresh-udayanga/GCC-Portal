"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";
import { useLanguage } from "../../context/LanguageContext";
import { Clock, LogOut } from "lucide-react";

export default function PendingPage() {
  const { t, lang } = useLanguage();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const supabase = createClient();
  const router = useRouter();

  useEffect(() => {
    async function checkUser() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push("/");
        return;
      }
      setUser(user);

      const { data: existing } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (existing) {
        if (existing.role !== "pending") {
          router.push("/feed");
          return;
        }
        setProfile(existing);
      } else {
        setFullName(user.user_metadata?.full_name || "");
      }
      setLoading(false);
    }
    checkUser();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim()) return;
    setSaving(true);

    const cleanName = fullName.trim();

    const { data, error } = await supabase
      .from("profiles")
      .insert({
        id: user.id,
        email: user.email,
        full_name_si: cleanName,
        full_name_en: cleanName,
        phone_number: phone.trim(),
        role: "pending",
        preferred_language: lang,
      })
      .select()
      .single();

    if (!error && data) {
      setProfile(data);
    }
    setSaving(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  if (loading) return null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-gcc-bg p-4">
      <div className="w-full max-w-md rounded-xl border border-gcc-border bg-white p-6">
        <div className="mb-5 flex items-center justify-between">
          <img src="/whitebg.png" alt="GCC" className="h-10 w-10 object-contain" />
          <button
            onClick={handleLogout}
            className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-gcc-border px-3 text-xs text-gcc-muted hover:bg-gray-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t.logout}
          </button>
        </div>

        <p className="mb-4 text-xs text-gcc-muted">{user?.email}</p>

        {!profile ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <h1 className="text-lg font-bold text-gcc-text">{t.completeProfile}</h1>

            <div>
              <label className="mb-1 block text-xs font-medium text-gcc-text">
                {t.fullName || "Full Name"} *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Iresh Udayanga"
                className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gcc-text">
                {t.phoneNumber} *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="07X XXXXXXX"
                className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] w-full rounded-xl bg-gcc-green text-sm font-medium text-white hover:opacity-95 disabled:opacity-50"
            >
              {saving ? "..." : t.submit}
            </button>
          </form>
        ) : (
          <div className="space-y-3 py-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gcc-gold/15 text-gcc-gold">
              <Clock className="h-6 w-6" />
            </div>
            <h1 className="text-lg font-bold text-gcc-text">{t.waitingApprovalTitle}</h1>
            <p className="text-sm text-gcc-muted">{t.waitingApprovalDesc}</p>
          </div>
        )}
      </div>
    </div>
  );
}