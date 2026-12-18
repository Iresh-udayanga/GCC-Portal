"use client";

import { useRef, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { createClient } from "../../lib/supabase/client";
import { serializeFileList, uploadToStorage } from "../../lib/format";
import { FileText, Globe, Lock, X } from "lucide-react";

const POST_TYPES = [
  { value: "announcement", si: "නිවේදන (Announcement)", en: "Announcement" },
  { value: "match_update", si: "තරඟ පුවත් (Match Update)", en: "Match Update" },
  { value: "advertisement", si: "දැන්වීම් / අනුග්‍රහ (Advertisement)", en: "Advertisement" },
  { value: "annual_report", si: "වාර්ෂික වාර්තා (Annual Report)", en: "Annual Report" },
  { value: "general", si: "සාමාන්‍ය (General)", en: "General" },
];

export function PostsSection({ posts, currentUserId, onRefresh }) {
  const { lang, t, localizedField } = useLanguage();
  const supabase = createClient();

  const [form, setForm] = useState({
    post_type: "announcement",
    title_si: "",
    title_en: "",
    content_si: "",
    content_en: "",
    is_public: false,
  });
  const [imageFiles, setImageFiles] = useState([]);
  const [attachmentFile, setAttachmentFile] = useState(null);
  const imageInputRef = useRef(null);
  const attachmentInputRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const uploadPublicMedia = async (file, folder) => {
    const path = await uploadToStorage(supabase, file, folder, "club-media");
    const { data } = supabase.storage.from("club-media").getPublicUrl(path);
    return data?.publicUrl || path;
  };

  const handleImageSelect = (e) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length > 0) {
      setImageFiles((prev) => [...prev, ...picked]);
    }
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  const removeImageFile = (idx) => {
    setImageFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title_si.trim() || !form.content_si.trim()) return;
    setSaving(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      let imageUrl = null;
      let attachmentUrl = null;

      if (imageFiles.length > 0) {
        const uploadedUrls = await Promise.all(
          imageFiles.map((f) => uploadPublicMedia(f, "images"))
        );
        imageUrl = serializeFileList(uploadedUrls);
      }
      if (attachmentFile) {
        attachmentUrl = await uploadPublicMedia(attachmentFile, "reports");
      }

      const { error } = await supabase.from("feed_posts").insert({
        created_by: currentUserId,
        post_type: form.post_type,
        title_si: form.title_si.trim(),
        title_en: form.title_en.trim() || null,
        content_si: form.content_si.trim(),
        content_en: form.content_en.trim() || null,
        image_url: imageUrl,
        attachment_url: attachmentUrl,
        is_public: form.is_public,
      });

      if (error) throw error;

      setForm({
        post_type: "announcement",
        title_si: "",
        title_en: "",
        content_si: "",
        content_en: "",
        is_public: false,
      });
      setImageFiles([]);
      setAttachmentFile(null);
      if (imageInputRef.current) imageInputRef.current.value = "";
      if (attachmentInputRef.current) attachmentInputRef.current.value = "";
      setSuccessMsg(t.savedSuccess);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-xl border border-gcc-border bg-white p-4"
      >
        <h2 className="text-sm font-bold text-gcc-text">{t.createPost}</h2>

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

        <div>
          <label className="mb-1 block text-xs font-medium text-gcc-text">
            {t.postType}
          </label>
          <select
            value={form.post_type}
            onChange={(e) => setForm((p) => ({ ...p, post_type: e.target.value }))}
            className="min-h-[44px] w-full rounded-xl border border-gcc-border bg-white px-3 text-sm outline-none focus:border-gcc-green"
          >
            {POST_TYPES.map((pt) => (
              <option key={pt.value} value={pt.value}>
                {lang === "en" ? pt.en : pt.si}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.titleSi} *
            </label>
            <input
              type="text"
              required
              value={form.title_si}
              onChange={(e) => setForm((p) => ({ ...p, title_si: e.target.value }))}
              className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.titleEn}
            </label>
            <input
              type="text"
              value={form.title_en}
              onChange={(e) => setForm((p) => ({ ...p, title_en: e.target.value }))}
              className="min-h-[44px] w-full rounded-xl border border-gcc-border px-3.5 text-sm outline-none focus:border-gcc-green"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.contentSi} *
            </label>
            <textarea
              rows={4}
              required
              value={form.content_si}
              onChange={(e) =>
                setForm((p) => ({ ...p, content_si: e.target.value }))
              }
              className="w-full rounded-xl border border-gcc-border p-3 text-sm outline-none focus:border-gcc-green"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.contentEn}
            </label>
            <textarea
              rows={4}
              value={form.content_en}
              onChange={(e) =>
                setForm((p) => ({ ...p, content_en: e.target.value }))
              }
              className="w-full rounded-xl border border-gcc-border p-3 text-sm outline-none focus:border-gcc-green"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.imageOptional} ({imageFiles.length})
            </label>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageSelect}
              className="block w-full rounded-xl border border-gcc-border bg-gcc-bg p-2 text-xs text-gcc-muted file:mr-3 file:rounded-lg file:border-0 file:bg-gcc-green file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
            />
            {imageFiles.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {imageFiles.map((f, idx) => (
                  <span
                    key={`${f.name}-${idx}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-gcc-border bg-gcc-bg px-2 py-1 text-[11px] text-gcc-text"
                  >
                    <span className="max-w-[120px] truncate">{f.name}</span>
                    <button
                      type="button"
                      onClick={() => removeImageFile(idx)}
                      className="text-gcc-maroon hover:opacity-75"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gcc-text">
              {t.attachmentOptional}
            </label>
            <input
              ref={attachmentInputRef}
              type="file"
              accept=".pdf"
              onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
              className="block w-full rounded-xl border border-gcc-border bg-gcc-bg p-2 text-xs text-gcc-muted file:mr-3 file:rounded-lg file:border-0 file:bg-gcc-green file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
            />
          </div>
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
            {form.is_public ? t.publicVisible : t.internalOnly} ({t.showOnPublic})
          </span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] w-full rounded-xl bg-gcc-green text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
        >
          {saving ? "..." : t.publish}
        </button>
      </form>

      <div className="space-y-2.5">
        {posts.map((post) => (
          <div
            key={post.id}
            className="rounded-xl border border-gcc-border bg-white p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-gcc-green/10 px-2 py-0.5 text-[11px] font-semibold text-gcc-green">
                  {post.post_type.replace(/_/g, " ").toUpperCase()}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-gcc-bg px-2 py-0.5 text-[10px] font-medium text-gcc-muted">
                  {post.is_public ? (
                    <>
                      <Globe className="h-3 w-3 text-gcc-green" /> Public
                    </>
                  ) : (
                    <>
                      <Lock className="h-3 w-3" /> Internal
                    </>
                  )}
                </span>
              </div>
              {post.attachment_url && (
                <a
                  href={post.attachment_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-gcc-green hover:underline"
                >
                  <FileText className="h-3.5 w-3.5" />
                  PDF
                </a>
              )}
            </div>

            <h3 className="mt-2 text-sm font-bold text-gcc-text">
              {localizedField(post.title_si, post.title_en)}
            </h3>
            <p className="mt-1 line-clamp-2 text-xs text-gcc-muted">
              {localizedField(post.content_si, post.content_en)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}