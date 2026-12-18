"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../lib/supabase/client";
import { useLanguage } from "../context/LanguageContext";
import { parseFileList } from "../lib/format";
import { FileText } from "lucide-react";

export default function PublicLandingPage() {
  const { lang, setLang, t, localizedField } = useLanguage();
  const [posts, setPosts] = useState([]);
  const [sponsors, setSponsors] = useState([]);
  const supabase = createClient();
  const router = useRouter();

  useEffect(() => {
    async function loadPublicData() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();
        if (!profile || profile.role === "pending") {
          router.push("/pending");
        } else {
          router.push("/feed");
        }
        return;
      }

      const [postsRes, sponsorsRes] = await Promise.all([
        supabase
          .from("feed_posts")
          .select("*")
          .eq("is_public", true)
          .order("published_at", { ascending: false }),
        supabase
          .from("donations_sponsorships")
          .select("*")
          .eq("is_public", true)
          .order("received_date", { ascending: false }),
      ]);

      setPosts(postsRes.data || []);
      setSponsors(sponsorsRes.data || []);
    }
    loadPublicData();
  }, []);

  const handleGoogleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
  };

  return (
    <div className="min-h-screen bg-gcc-bg">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-gcc-border bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <img src="/whitebg.png" alt="GCC Logo" className="h-9 w-9 object-contain" />
            <span className="text-sm font-bold text-gcc-green md:text-base">
              {t.clubName}
            </span>
          </div>

          <div className="inline-flex rounded-full border border-gcc-border bg-gcc-bg p-0.5">
            <button
              onClick={() => setLang("si")}
              className={`min-h-[32px] rounded-full px-3 text-xs font-semibold ${lang === "si" ? "bg-gcc-green text-white" : "text-gcc-muted"
                }`}
            >
              සිං
            </button>
            <button
              onClick={() => setLang("en")}
              className={`min-h-[32px] rounded-full px-3 text-xs font-semibold ${lang === "en" ? "bg-gcc-green text-white" : "text-gcc-muted"
                }`}
            >
              EN
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
        {/* Prominent Member Login Card */}
        <section className="rounded-xl border border-gcc-border bg-white p-6 text-center">
          <img
            src="/whitebg.png"
            alt="Gonagala Cricket Club"
            className="mx-auto mb-3 h-54 w-54 object-contain md:h-32 md:w-32"
          />
          <h1 className="text-lg font-bold text-gcc-text">{t.clubName}</h1>
          <p className="mt-1 text-xs text-gcc-muted">
            {lang === "si"
              ? "සාමාජික ද්වාරයට පිවිසීමට ඔබගේ Google ගිණුම භාවිතා කරන්න"
              : "Sign in with your Google account to access the members portal"}
          </p>
          <button
            onClick={handleGoogleLogin}
            className="mx-auto mt-4 inline-flex min-h-[44px] items-center justify-center gap-3 rounded-xl bg-gcc-green px-6 text-sm font-medium text-white hover:opacity-95"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white p-1">
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
            </span>
            <span>{t.loginGoogle}</span>
          </button>
        </section>

        {/* Public Announcements & Reports */}
        {posts.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gcc-muted">
              {t.publicAnnouncements}
            </h2>
            {posts.map((post) => {
              const postImages = parseFileList(post.image_url);
              return (
                <article
                  key={post.id}
                  className="rounded-xl border border-gcc-border bg-white p-4 md:p-5"
                >
                  <span className="inline-block rounded-md bg-gcc-green/10 px-2 py-0.5 text-[11px] font-medium text-gcc-green">
                    {post.post_type.replace("_", " ").toUpperCase()}
                  </span>
                  <h3 className="mt-2 text-base font-bold text-gcc-text">
                    {localizedField(post.title_si, post.title_en)}
                  </h3>
                  <p className="mt-1.5 whitespace-pre-line text-sm text-gcc-muted">
                    {localizedField(post.content_si, post.content_en)}
                  </p>
                  {postImages.length > 0 && (
                    <div
                      className={`mt-3 grid gap-2 ${
                        postImages.length === 1 ? "grid-cols-1" : "grid-cols-2"
                      }`}
                    >
                      {postImages.map((src, idx) => (
                        <img
                          key={`${post.id}-img-${idx}`}
                          src={src}
                          alt={`${localizedField(post.title_si, post.title_en)} ${idx + 1}`}
                          className={`w-full rounded-xl border border-gcc-border object-cover ${
                            postImages.length === 1 ? "max-h-80" : "h-44"
                          }`}
                        />
                      ))}
                    </div>
                  )}
                  {post.attachment_url && (
                    <a
                      href={post.attachment_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-gcc-border px-3.5 text-xs font-medium text-gcc-green hover:bg-gray-50"
                    >
                      <FileText className="h-4 w-4" />
                      {t.downloadPdf}
                    </a>
                  )}
                </article>
              );
            })}
          </section>
        )}

        {/* Public Sponsor Wall */}
        {sponsors.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gcc-muted">
              {t.sponsorsWall}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {sponsors.map((sp) => (
                <div
                  key={sp.id}
                  className="rounded-xl border border-gcc-gold/40 bg-white p-4"
                >
                  <span className="text-xs font-semibold text-gcc-gold">
                    {sp.type === "sponsorship" ? "SPONSOR" : "DONOR"}
                  </span>
                  <h4 className="mt-1 font-bold text-gcc-text">
                    {localizedField(sp.contributor_name_si, sp.contributor_name_en)}
                  </h4>
                  <p className="mt-0.5 text-xs text-gcc-muted">
                    {localizedField(sp.purpose_si, sp.purpose_en)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}