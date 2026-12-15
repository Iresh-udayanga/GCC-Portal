"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, Wallet, Users, ShieldCheck, LogOut } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { createClient } from "../lib/supabase/client";

export function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, setLang, t } = useLanguage();
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    async function verifyAccess() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push("/");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (!profile || profile.role === "pending") {
        router.push("/pending");
        return;
      }

      setRole(profile.role);
      setLoading(false);
    }
    verifyAccess();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gcc-bg text-sm text-gcc-muted">
        Loading....
      </div>
    );
  }

  const isAdmin = role === "admin" || role === "super_admin";

  const navItems = [
    { href: "/feed", label: t.navFeed, icon: Home },
    { href: "/finances", label: t.navFinances, icon: Wallet },
    { href: "/forms", label: t.navForms, icon: Users },
    ...(isAdmin ? [{ href: "/admin", label: t.navAdmin, icon: ShieldCheck }] : []),
  ];

  return (
    <div className="min-h-screen bg-gcc-bg pb-20 text-gcc-text md:pb-0 md:pl-64">
      {/* Top Header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-gcc-border bg-white px-4">
        <div className="flex items-center gap-2.5">
          <img src="/whitebg.png" alt="GCC Logo" className="h-9 w-9 object-contain" />
          <span className="text-sm font-bold text-gcc-green md:text-base">
            {t.clubName}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full border border-gcc-border bg-gcc-bg p-0.5">
            <button
              onClick={() => setLang("si")}
              className={`min-h-[32px] rounded-full px-3 text-xs font-semibold ${
                lang === "si" ? "bg-gcc-green text-white" : "text-gcc-muted"
              }`}
            >
              සිං
            </button>
            <button
              onClick={() => setLang("en")}
              className={`min-h-[32px] rounded-full px-3 text-xs font-semibold ${
                lang === "en" ? "bg-gcc-green text-white" : "text-gcc-muted"
              }`}
            >
              EN
            </button>
          </div>

          <button
            onClick={handleLogout}
            title={t.logout}
            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border border-gcc-border text-gcc-muted hover:bg-gray-50"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-gcc-border bg-white pt-16 md:flex">
        <nav className="flex-1 space-y-1 p-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition ${
                  active ? "bg-gcc-green text-white" : "text-gcc-muted hover:bg-gray-100"
                }`}
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="mx-auto max-w-3xl p-4 md:p-6">{children}</main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-gcc-border bg-white md:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                active ? "text-gcc-green" : "text-gcc-muted"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}