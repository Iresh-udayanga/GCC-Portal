export function formatLKR(num) {
  return `රු. ${Number(num || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const MONTHS_SI = [
  "ජනවාරි",
  "පෙබරවාරි",
  "මාර්තු",
  "අප්‍රේල්",
  "මැයි",
  "ජූනි",
  "ජූලි",
  "අගෝස්තු",
  "සැප්තැම්බර්",
  "ඔක්තෝබර්",
  "නොවැම්බර්",
  "දෙසැම්බර්",
];

export const MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function getMonthName(monthNum, lang = "si") {
  const idx = Number(monthNum) - 1;
  if (idx < 0 || idx > 11) return String(monthNum);
  return lang === "en" ? MONTHS_EN[idx] : MONTHS_SI[idx];
}

export const EXPENSE_CATEGORIES = [
  { value: "ground_fee", si: "ක්‍රීඩාංගණ ගාස්තු", en: "Ground Fee" },
  { value: "equipment_balls", si: "ක්‍රීඩා උපකරණ සහ පන්දු", en: "Equipment & Balls" },
  { value: "refreshments", si: "ආහාර පාන", en: "Refreshments" },
  { value: "transport", si: "ප්‍රවාහන වියදම්", en: "Transport" },
  { value: "tournament_fees", si: "තරඟාවලි ගාස්තු", en: "Tournament Fees" },
  { value: "umpire_match_costs", si: "විනිසුරු සහ තරඟ වියදම්", en: "Umpire & Match Costs" },
  { value: "utilities_admin", si: "පරිපාලන සහ උපයෝගිතා", en: "Utilities & Admin" },
  { value: "other", si: "වෙනත්", en: "Other" },
];

export function getCategoryLabel(value, lang = "si") {
  const found = EXPENSE_CATEGORIES.find((c) => c.value === value);
  if (!found) return value;
  return lang === "en" ? found.en : found.si;
}

export function isPdfUrl(url) {
  if (!url) return false;
  const clean = url.split("?")[0].toLowerCase();
  return clean.endsWith(".pdf");
}

export function parseFileList(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean);
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed.filter(Boolean);
      } catch {
        return [trimmed];
      }
    }
    return [trimmed];
  }
  return [];
}

export function serializeFileList(list) {
  const clean = (list || []).filter(Boolean);
  if (clean.length === 0) return null;
  if (clean.length === 1) return clean[0];
  return JSON.stringify(clean);
}

export async function resolveStorageUrl(supabase, path, bucket = "receipts-and-attachments") {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  const { data } = await supabase.storage.from(bucket).createSignedUrl(path, 300);
  if (data?.signedUrl) return data.signedUrl;
  const { data: pub } = supabase.storage.from(bucket).getPublicUrl(path);
  return pub?.publicUrl || null;
}

export async function resolveStorageUrls(supabase, raw, bucket = "receipts-and-attachments") {
  const paths = parseFileList(raw);
  if (paths.length === 0) return [];
  const urls = await Promise.all(
    paths.map((p) => resolveStorageUrl(supabase, p, bucket))
  );
  return urls.filter(Boolean);
}

export function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

export async function uploadToStorage(supabase, file, folder, bucket = "receipts-and-attachments") {
  const rawExt = file.name.includes(".") ? file.name.split(".").pop() : "bin";
  const ext = rawExt.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const path = `${folder}/${safeName}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) {
    if (/row[- ]level security/i.test(error.message || "")) {
      throw new Error(
        `Storage RLS blocked upload to "${bucket}". Run supabase/storage_policies.sql in your Supabase SQL Editor to grant upload permissions.`
      );
    }
    throw error;
  }
  return path;
}