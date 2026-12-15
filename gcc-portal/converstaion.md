# GCC Members Portal — Project Specification & Architecture Blueprint
# GCC සාමාජික ද්වාරය — ව්‍යාපෘති පිරිවිතර සහ ගෘහ නිර්මාණ සැලැස්ම

This specification serves as the complete "Basement File" and architectural blueprint for an AI development agent to build the Gonagala Cricket Club (GCC) Members Portal.

---

## 1. Project Overview & Scope
- **Club Name:** Gonagala Cricket Club — GCC (ගොනාගල ක්‍රිකට් සමාජය / GCC ක්‍රිකට් ක්ලබ්)
- **Target Audience:** GCC Executive Committee (Admins), Approved Club Members, and Public Visitors.
- **Goal:** A modern, minimalist, mobile-first, bilingual (Sinhala default / English) web application for internal club management, member engagement, and financial transparency, engineered to expand seamlessly into a native mobile APK (Phase 2).
- **Core Principles:** Clean minimalist UI, mobile-first responsive layout, decoupled API architecture, offline/unregistered member payment tracking with profile linking, dual-language switching, and full financial transparency.

---

## 2. Technology Stack & Phase 2 Mobile Strategy

To ensure the Phase 2 mobile application connects to the exact same backend without rewriting logic:

### Frontend & App Architecture
- **Framework:** Next.js 14+ (App Router, Client-side React with clean REST/Supabase client hooks).
- **Styling:** Tailwind CSS + Shadcn/Radix UI (modern minimalist aesthetic, generous whitespace, clean borders, bottom navigation on mobile, left sidebar on desktop).
- **PWA Features:** `manifest.json`, service worker, and app icons for mobile home-screen installation immediately in Phase 1.

### Backend & Database (Supabase)
- **Database:** PostgreSQL (Hosted on Supabase).
- **Authentication:** Supabase Auth with Google OAuth ("Sign in with Google").
- **API Strategy:**
  - Standard client-to-database requests via Supabase JS SDK protected by Row-Level Security (RLS).
  - Custom Next.js Route Handlers (`app/api/*`) for administrative actions (account merging/linking, batch fee entry, financial rollups, CSV exports).
  - **Strict Rule:** DO NOT use Next.js Server Actions (`"use server"`) for data mutations, as a Phase 2 React Native / Flutter APK cannot directly invoke Next.js Server Actions. Use standard HTTP JSON API endpoints or direct Supabase client calls.
- **Storage:** Supabase Storage buckets (`receipts-and-attachments`, `club-media`).

---

## 3. Brand Identity & Modern Minimalist Design System

### Color Palette (Derived from GCC Logo `whitebg.png`)
| Role | Color Name | Hex Code | Purpose |
| :--- | :--- | :--- | :--- |
| **Primary** | Deep Forest Green | `#0D4533` | Primary buttons, active navigation states, key headers, positive balance badges |
| **Secondary** | Cricket Maroon | `#6B1D2F` | Expense indicators, secondary accents, critical alerts |
| **Accent** | Cricket Bat Gold | `#B8924A` | Subtle highlights, sponsor tags, verified/linked badges, active borders |
| **Background** | Clean Alabaster / Off-White | `#FAFAFA` | Primary page canvas (minimalist light mode) |
| **Surface** | Pure White | `#FFFFFF` | Elevated cards, modals, bottom bar, input fields |
| **Border / Divider** | Soft Mist Gray | `#E5E7EB` | Hairline 1px borders (`border-gray-200`) replacing heavy drop shadows |
| **Text Primary** | Deep Charcoal | `#111827` | High-contrast body copy and headings |
| **Text Secondary** | Muted Slate | `#6B7280` | Timestamps, subtitles, secondary metadata |

### Minimalist UI Guidelines
- **Visual Style:** Flat, clean surfaces with `1px solid #E5E7EB` borders, subtle rounded corners (`rounded-xl`), and zero visual clutter.
- **Spacing & Typography:** Generous padding (`p-4` / `p-6`), clear typographic hierarchy using **Noto Sans Sinhala** (primary) and **Inter** (English/numbers), with `tabular-nums` enabled for all financial figures (`රු. 25,000.00`).
- **Touch Targets:** Minimum `44px` height on all interactive buttons, toggles, and bottom nav tabs for effortless one-handed mobile use.

---

## 4. Internationalization (i18n) & Language Flow
- **Default Language:** Sinhala (`si`).
- **Secondary Language:** English (`en`).
- **First-Time User Experience:**
  - Check `localStorage.getItem('gcc_language')`. If not set, display a minimal overlay on first visit:
    - *"භාෂාව තෝරන්න / Select Language"*
    - **සිංහල (Sinhala)** [Default / Primary] | **English**
  - Save choice to `localStorage` and sync to `preferred_language` in the database once signed in.
  - Persistent minimal pill toggle (`සිං | EN`) in the top header.
- **Content Localization:**
  - Static UI labels stored in `locales/si.json` and `locales/en.json`.
  - Admin-created records (posts, expenses, donations, forms) store `title_si` (required) and `title_en` (optional), falling back gracefully if only Sinhala is entered.

---

## 5. User Roles & Permission Matrix

Every new Google sign-up starts with `role = 'pending'` until approved by an Admin.

| Role | Permissions |
| :--- | :--- |
| **Public Visitor** | View Public Landing Page (`/`), view public feed posts, view public sponsor wall, view/download published annual reports, sign in with Google. |
| **Pending Member** | Authenticate via Google, complete minimal profile form (Full Name & Phone Number), view "Waiting for Approval" screen. Cannot access internal club data. |
| **Approved Member** | View internal feed & real-time financial pulse, view own monthly payment history (including payments logged before they signed up), view full club ledger (fees, expenses, sponsorships/donations), submit custom forms, view member directory. |
| **Admin** | All Member permissions + approve/reject pending users, **link unregistered member records to newly approved profiles**, manually add unregistered members & log their monthly payments, log expenses with receipt uploads, log donations/sponsorships, publish posts/ads/reports (Internal or Public), build custom forms & export responses. |
| **Super Admin** | All Admin permissions + promote/demote Admins, manage system settings. |

---

## 6. Database Schema (Supabase / PostgreSQL)

### 6.1 `profiles` & `club_members` (Supports Unregistered Members + Later Account Linking)
To allow admins to record monthly payments for members who haven't signed up yet—and seamlessly link that payment history once they create an account later—separate **Club Member Roster Records** (`club_members`) from **Auth Profiles** (`profiles`):

```sql
-- 1. Authenticated User Profiles (Created on Google Sign-In)
create table profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  full_name_si text not null,
  full_name_en text,
  phone_number text not null,
  role text not null default 'pending' check (role in ('pending', 'member', 'admin', 'super_admin')),
  preferred_language text not null default 'si' check (preferred_language in ('si', 'en')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Master Club Roster (Holds both manually added unregistered members AND linked signed-up members)
create table club_members (
  id uuid default gen_random_uuid() primary key,
  profile_id uuid unique references profiles(id) on delete set null, -- NULL until member signs up & admin links them
  display_name_si text not null,
  display_name_en text,
  phone_number text,
  is_active boolean not null default true,
  created_by uuid references profiles(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table membership_payments (
  id uuid default gen_random_uuid() primary key,
  club_member_id uuid references club_members(id) on delete cascade not null,
  year integer not null,
  month integer not null check (month between 1 and 12),
  status text not null default 'paid' check (status in ('pending', 'paid')),
  amount numeric(10, 2) not null default 0.00,
  payment_method text check (payment_method in ('cash', 'bank_transfer')),
  payment_date date not null default current_date,
  marked_by uuid references profiles(id),
  notes text,
  unique (club_member_id, year, month)
);

create table expenses (
  id uuid default gen_random_uuid() primary key,
  logged_by uuid references profiles(id),
  title_si text not null,
  title_en text,
  amount numeric(10, 2) not null,
  category text not null check (category in (
    'ground_fee', 'equipment_balls', 'refreshments', 'transport',
    'tournament_fees', 'umpire_match_costs', 'utilities_admin', 'other'
  )),
  expense_date date not null,
  bill_proof_url text, -- Optional receipt/bill image or PDF in Supabase Storage
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table donations_sponsorships (
  id uuid default gen_random_uuid() primary key,
  logged_by uuid references profiles(id),
  contributor_name_si text not null,
  contributor_name_en text,
  type text not null check (type in ('donation', 'sponsorship')),
  amount numeric(10, 2) not null,
  purpose_si text not null,
  purpose_en text,
  received_date date not null,
  proof_url text, -- Optional receipt, voucher, or sponsor banner
  is_public boolean not null default false, -- True = displays on public landing page
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table feed_posts (
  id uuid default gen_random_uuid() primary key,
  created_by uuid references profiles(id),
  title_si text not null,
  title_en text,
  content_si text not null,
  content_en text,
  post_type text not null check (post_type in ('announcement', 'match_update', 'advertisement', 'annual_report', 'general')),
  image_url text,
  attachment_url text, -- PDF link for annual reports
  is_public boolean not null default false,
  published_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table custom_forms (
  id uuid default gen_random_uuid() primary key,
  created_by uuid references profiles(id),
  title_si text not null,
  title_en text,
  description_si text,
  description_en text,
  fields jsonb not null, -- [{id, label_si, label_en, type: 'text'|'number'|'select'|'checkbox', options?: []}]
  is_active boolean not null default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table form_responses (
  id uuid default gen_random_uuid() primary key,
  form_id uuid references custom_forms(id) on delete cascade,
  profile_id uuid references profiles(id) on delete cascade,
  answers jsonb not null,
  submitted_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (form_id, profile_id)
);

Public Landing Page (/):
- Minimal top navbar with GCC logo (whitebg.png), Gonagala Cricket Club, language toggle (සිං | EN), and a clean primary button: "පිවිසෙන්න / Member Login".
- Clean feed of public items (is_public = true): club announcements, sponsor highlights/advertisements, and downloadable Annual Reports.
Pending Approval Screen (/pending):
- Minimalist card displaying Google profile photo/email.
- Simple 2-field form (no cricket role needed):
  - සම්පූර්ණ නම / Full Name (Required)
  - දුරකථන අංකය / Phone Number (Required)
- Clear status notice in Sinhala & English explaining that a committee admin will review and activate their membership shortly.
Home Feed (/feed) — Default Authenticated View:
- Pinned Financial Pulse Card:
  - Clean segmented toggle: මෙම මාසය (This Month) | වාර්ෂික (Annual).
  - Minimal 2x2 metric grid (tabular-nums):
    - සාමාජික ගාස්තු / Member Fees: රු. XX,XXX
    - ආධාර සහ අනුග්‍රහ / Donations & Sponsors: රු. XX,XXX
    - වියදම් / Expenses: රු. XX,XXX (Maroon #6B1D2F accent)
    - ශේෂය / Club Balance: රු. XX,XXX (Forest Green #0D4533 accent)
- Chronological Feed: Clean bordered cards showing announcements, match updates, newly logged expenses (with "බිල්පත බලන්න / View Bill" modal trigger when bill_proof_url exists), and recognized sponsorships/donations.
Finances Tab (/finances):
- Sub-tab 1 — මගේ ගෙවීම් (My Payments): 12-month status grid for the current year showing ගෙවා ඇත / Paid (Green) or ගෙවිය යුතුය / Pending (Neutral/Amber), automatically reflecting payments logged both before and after the member signed up.
- Sub-tab 2 — සමාජ ගිණුම් (Club Ledger): Filterable list (All, Member Fees, Donations & Sponsorships, Expenses) with month selector and receipt/proof viewer.
Forms & Directory Tab (/forms):
- Active Forms: Clean mobile-friendly forms created by admins (e.g., tournament availability, jersey sizes).
- Member Directory: Minimal list of club members with search and one-tap call button.
Admin Panel (/admin):
- Member Approvals & Roster Linking:
  - View pending Google sign-ups.
  - Action modal: Approve & Link to Existing Unregistered Member (dropdown of unlinked club_members rows) OR Approve as New Member.
- Fee Collection & Manual Member Entry:
  - Searchable roster of all club_members (both registered and unregistered, clearly badged as Registered vs Offline/Unlinked).
  - "+ නව සාමාජිකයෙකු එක් කරන්න / Add Unregistered Member" button (Name + Phone) so admins can immediately log fees for members who haven't signed up yet.
  - 1-tap "Mark Paid" modal per member/month (Amount, Cash/Bank Transfer, Date).
- Log Expense: Form with Title (SI/EN), Amount, Category, Date, and Receipt/Bill upload (JPG/PNG/PDF).
- Log Donation / Sponsorship: Form with Contributor Name, Type (Donation | Sponsorship), Amount, Purpose, Date, Proof upload, and Show on Public Page toggle.
- Create Post / Report / Ad: Publish feed updates or Annual Report PDFs with Internal Only vs Public toggle.
- Form Builder: Create dynamic forms and export responses to CSV.

SQL
-- ============================================================================
-- 1. TABLES
-- ============================================================================

create table profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  full_name_si text not null,
  full_name_en text,
  phone_number text not null,
  role text not null default 'pending' check (role in ('pending', 'member', 'admin', 'super_admin')),
  preferred_language text not null default 'si' check (preferred_language in ('si', 'en')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table club_members (
  id uuid default gen_random_uuid() primary key,
  profile_id uuid unique references profiles(id) on delete set null,
  display_name_si text not null,
  display_name_en text,
  phone_number text,
  is_active boolean not null default true,
  created_by uuid references profiles(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table membership_payments (
  id uuid default gen_random_uuid() primary key,
  club_member_id uuid references club_members(id) on delete cascade not null,
  year integer not null,
  month integer not null check (month between 1 and 12),
  status text not null default 'paid' check (status in ('pending', 'paid')),
  amount numeric(10, 2) not null default 0.00,
  payment_method text check (payment_method in ('cash', 'bank_transfer')),
  payment_date date not null default current_date,
  marked_by uuid references profiles(id),
  notes text,
  unique (club_member_id, year, month)
);

create table expenses (
  id uuid default gen_random_uuid() primary key,
  logged_by uuid references profiles(id),
  title_si text not null,
  title_en text,
  amount numeric(10, 2) not null,
  category text not null check (category in (
    'ground_fee', 'equipment_balls', 'refreshments', 'transport',
    'tournament_fees', 'umpire_match_costs', 'utilities_admin', 'other'
  )),
  expense_date date not null,
  bill_proof_url text,
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table donations_sponsorships (
  id uuid default gen_random_uuid() primary key,
  logged_by uuid references profiles(id),
  contributor_name_si text not null,
  contributor_name_en text,
  type text not null check (type in ('donation', 'sponsorship')),
  amount numeric(10, 2) not null,
  purpose_si text not null,
  purpose_en text,
  received_date date not null,
  proof_url text,
  is_public boolean not null default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table feed_posts (
  id uuid default gen_random_uuid() primary key,
  created_by uuid references profiles(id),
  title_si text not null,
  title_en text,
  content_si text not null,
  content_en text,
  post_type text not null check (post_type in ('announcement', 'match_update', 'advertisement', 'annual_report', 'general')),
  image_url text,
  attachment_url text,
  is_public boolean not null default false,
  published_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table custom_forms (
  id uuid default gen_random_uuid() primary key,
  created_by uuid references profiles(id),
  title_si text not null,
  title_en text,
  description_si text,
  description_en text,
  fields jsonb not null,
  is_active boolean not null default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table form_responses (
  id uuid default gen_random_uuid() primary key,
  form_id uuid references custom_forms(id) on delete cascade,
  profile_id uuid references profiles(id) on delete cascade,
  answers jsonb not null,
  submitted_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (form_id, profile_id)
);

-- ============================================================================
-- 2. HELPER FUNCTIONS & ATOMIC RPCs (Phase 2 Mobile-Ready)
-- ============================================================================

create or replace function get_my_role()
returns text language sql security definer stable as $$
  select role from profiles where id = auth.uid();
$$;

-- Atomic RPC to approve a pending user and link to an existing unregistered member (or create a new roster entry)
create or replace function approve_and_link_member(
  target_profile_id uuid,
  existing_club_member_id uuid default null
)
returns void language plpgsql security definer as $$
declare
  v_profile record;
begin
  if get_my_role() not in ('admin', 'super_admin') then
    raise exception 'Unauthorized: Admin access required';
  end if;

  select * into v_profile from profiles where id = target_profile_id;
  if not found then
    raise exception 'Profile not found';
  end if;

  update profiles set role = 'member' where id = target_profile_id;

  if existing_club_member_id is not null then
    update club_members
    set profile_id = target_profile_id,
        phone_number = coalesce(phone_number, v_profile.phone_number)
    where id = existing_club_member_id and profile_id is null;
  else
    insert into club_members (profile_id, display_name_si, display_name_en, phone_number, created_by)
    values (target_profile_id, v_profile.full_name_si, v_profile.full_name_en, v_profile.phone_number, auth.uid());
  end if;
end;
$$;

-- ============================================================================
-- 3. ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

alter table profiles enable row level security;
alter table club_members enable row level security;
alter table membership_payments enable row level security;
alter table expenses enable row level security;
alter table donations_sponsorships enable row level security;
alter table feed_posts enable row level security;
alter table custom_forms enable row level security;
alter table form_responses enable row level security;

-- Profiles
create policy "Users can view own profile or approved members view all" on profiles
  for select using (id = auth.uid() or get_my_role() in ('member', 'admin', 'super_admin'));
create policy "Users can insert own pending profile" on profiles
  for insert with check (id = auth.uid() and role = 'pending');
create policy "Users update own language/name; admins update any" on profiles
  for update using (id = auth.uid() or get_my_role() in ('admin', 'super_admin'));

-- Club Members
create policy "Approved members view roster" on club_members
  for select using (get_my_role() in ('member', 'admin', 'super_admin'));
create policy "Admins manage roster" on club_members
  for all using (get_my_role() in ('admin', 'super_admin'));

-- Membership Payments
create policy "Approved members view payments" on membership_payments
  for select using (get_my_role() in ('member', 'admin', 'super_admin'));
create policy "Admins manage payments" on membership_payments
  for all using (get_my_role() in ('admin', 'super_admin'));

-- Expenses
create policy "Approved members view expenses" on expenses
  for select using (get_my_role() in ('member', 'admin', 'super_admin'));
create policy "Admins manage expenses" on expenses
  for all using (get_my_role() in ('admin', 'super_admin'));

-- Donations & Sponsorships (Public items visible to everyone)
create policy "Public or approved members view donations" on donations_sponsorships
  for select using (is_public = true or get_my_role() in ('member', 'admin', 'super_admin'));
create policy "Admins manage donations" on donations_sponsorships
  for all using (get_my_role() in ('admin', 'super_admin'));

-- Feed Posts (Public posts visible to everyone)
create policy "Public or approved members view posts" on feed_posts
  for select using (is_public = true or get_my_role() in ('member', 'admin', 'super_admin'));
create policy "Admins manage posts" on feed_posts
  for all using (get_my_role() in ('admin', 'super_admin'));

-- Custom Forms & Responses
create policy "Approved members view active forms" on custom_forms
  for select using (get_my_role() in ('member', 'admin', 'super_admin'));
create policy "Admins manage forms" on custom_forms
  for all using (get_my_role() in ('admin', 'super_admin'));

create policy "Members submit and view own responses; admins view all" on form_responses
  for select using (profile_id = auth.uid() or get_my_role() in ('admin', 'super_admin'));
create policy "Members insert own form response" on form_responses
  for insert with check (profile_id = auth.uid() and get_my_role() in ('member', 'admin', 'super_admin'));
Step 2: Project Initialization & Dependencies
Run the following commands in your terminal to initialize the Next.js 14+ App Router project:

Bash
npx create-next-app@latest gcc-portal --typescript --tailwind --eslint --app --src-dir
cd gcc-portal
npm install @supabase/supabase-js @supabase/ssr lucide-react
Create .env.local in the project root:

Code snippet
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
Step 3: Design System, Fonts & Bilingual Setup
1. tailwind.config.ts
Configure your exact GCC color palette and typography:

TypeScript
import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        gcc: {
          green: "#0D4533",
          maroon: "#6B1D2F",
          gold: "#B8924A",
          bg: "#FAFAFA",
          surface: "#FFFFFF",
          border: "#E5E7EB",
          text: "#111827",
          muted: "#6B7280",
        },
      },
      fontFamily: {
        sans: ["var(--font-noto-sinhala)", "var(--font-inter)", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
2. Localization Dictionaries (src/locales/si.json & src/locales/en.json)
src/locales/si.json

JSON
{
  "clubName": "ගොනාගල ක්‍රිකට් සමාජය",
  "login": "පිවිසෙන්න",
  "thisMonth": "මෙම මාසය",
  "annual": "වාර්ෂික",
  "memberFees": "සාමාජික ගාස්තු",
  "donationsSponsors": "ආධාර සහ අනුග්‍රහ",
  "expenses": "වියදම්",
  "clubBalance": "ශේෂය",
  "viewBill": "බිල්පත බලන්න",
  "myPayments": "මගේ ගෙවීම්",
  "clubLedger": "සමාජ ගිණුම්",
  "paid": "ගෙවා ඇත",
  "pending": "ගෙවිය යුතුය",
  "navFeed": "මුල් පිටුව",
  "navFinances": "ගිණුම්",
  "navForms": "පෝරම",
  "navAdmin": "පාලක"
}
src/locales/en.json

JSON
{
  "clubName": "Gonagala Cricket Club",
  "login": "Member Login",
  "thisMonth": "This Month",
  "annual": "Annual",
  "memberFees": "Member Fees",
  "donationsSponsors": "Donations & Sponsors",
  "expenses": "Expenses",
  "clubBalance": "Club Balance",
  "viewBill": "View Bill",
  "myPayments": "My Payments",
  "clubLedger": "Club Ledger",
  "paid": "Paid",
  "pending": "Pending",
  "navFeed": "Feed",
  "navFinances": "Finances",
  "navForms": "Forms",
  "navAdmin": "Admin"
}
3. Language Context & First-Visit Overlay (src/context/LanguageContext.tsx)
TypeScript
"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import si from "@/locales/si.json";
import en from "@/locales/en.json";
import { createClient } from "@/lib/supabase/client";

type Lang = "si" | "en";

interface LanguageContextType {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: typeof si;
  localizedField: (siVal?: string | null, enVal?: string | null) => string;
}

const LanguageContext = createContext<LanguageContextType | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("si");
  const [showPicker, setShowPicker] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    const saved = localStorage.getItem("gcc_language") as Lang | null;
    if (saved === "si" || saved === "en") {
      setLangState(saved);
    } else {
      setShowPicker(true);
    }
  }, []);

  const setLang = async (newLang: Lang) => {
    setLangState(newLang);
    localStorage.setItem("gcc_language", newLang);
    setShowPicker(false);

    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.from("profiles").update({ preferred_language: newLang }).eq("id", user.id);
    }
  };

  const localizedField = (siVal?: string | null, enVal?: string | null) => {
    if (lang === "en" && enVal && enVal.trim().length > 0) return enVal;
    return siVal || "";
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t: lang === "si" ? si : en, localizedField }}>
      {showPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-xl border border-gcc-border bg-white p-6 text-center">
            <h2 className="mb-1 text-lg font-semibold text-gcc-text">භාෂාව තෝරන්න</h2>
            <p className="mb-5 text-sm text-gcc-muted">Select Language</p>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setLang("si")}
                className="min-h-[44px] rounded-xl bg-gcc-green px-4 py-2.5 text-sm font-medium text-white"
              >
                සිංහල (Sinhala)
              </button>
              <button
                onClick={() => setLang("en")}
                className="min-h-[44px] rounded-xl border border-gcc-border bg-white px-4 py-2.5 text-sm font-medium text-gcc-text hover:bg-gray-50"
              >
                English
              </button>
            </div>
          </div>
        </div>
      )}
      {children}
    </LanguageContext.Provider>
  );
}

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
};
Step 4: Supabase Client & Phase 2-Compatible REST APIs
1. Supabase Browser Client (src/lib/supabase/client.ts)
TypeScript
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
2. REST API Endpoint for Account Linking (src/app/api/admin/link-member/route.ts)
Using standard JSON HTTP endpoints instead of "use server" ensures your future React Native / Flutter APK can call the exact same route with a Bearer token.

TypeScript
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Missing Authorization header" }, { status: 401 });
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { targetProfileId, existingClubMemberId } = await req.json();

    const { error } = await supabase.rpc("approve_and_link_member", {
      target_profile_id: targetProfileId,
      existing_club_member_id: existingClubMemberId || null,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}
3. REST API Endpoint for Financial Pulse (src/app/api/finances/summary/route.ts)
TypeScript
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { headers: { Authorization: authHeader } } }
  );

  const { searchParams } = new URL(req.url);
  const period = searchParams.get("period") || "month"; // 'month' | 'year'
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  // Fetch fees, donations, and expenses
  let feesQuery = supabase.from("membership_payments").select("amount").eq("status", "paid").eq("year", year);
  let donationsQuery = supabase.from("donations_sponsorships").select("amount, received_date");
  let expensesQuery = supabase.from("expenses").select("amount, expense_date");

  if (period === "month") {
    feesQuery = feesQuery.eq("month", month);
    const startOfMonth = `${year}-${String(month).padStart(2, "0")}-01`;
    donationsQuery = donationsQuery.gte("received_date", startOfMonth);
    expensesQuery = expensesQuery.gte("expense_date", startOfMonth);
  } else {
    const startOfYear = `${year}-01-01`;
    donationsQuery = donationsQuery.gte("received_date", startOfYear);
    expensesQuery = expensesQuery.gte("expense_date", startOfYear);
  }

  const [feesRes, donationsRes, expensesRes] = await Promise.all([
    feesQuery,
    donationsQuery,
    expensesQuery,
  ]);

  const totalFees = (feesRes.data || []).reduce((acc, r) => acc + Number(r.amount), 0);
  const totalDonations = (donationsRes.data || []).reduce((acc, r) => acc + Number(r.amount), 0);
  const totalExpenses = (expensesRes.data || []).reduce((acc, r) => acc + Number(r.amount), 0);
  const balance = totalFees + totalDonations - totalExpenses;

  return NextResponse.json({
    totalFees,
    totalDonations,
    totalExpenses,
    balance,
  });
}
Step 5: Core UI Components
1. Financial Pulse Card (src/components/FinancialPulseCard.tsx)
TypeScript
"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { createClient } from "@/lib/supabase/client";

export function FinancialPulseCard() {
  const { t } = useLanguage();
  const [period, setPeriod] = useState<"month" | "year">("month");
  const [stats, setStats] = useState({
    totalFees: 0,
    totalDonations: 0,
    totalExpenses: 0,
    balance: 0,
  });

  useEffect(() => {
    async function loadSummary() {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const res = await fetch(`/api/finances/summary?period=${period}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.ok) {
        setStats(await res.json());
      }
    }
    loadSummary();
  }, [period]);

  const formatLKR = (num: number) =>
    `රු. ${num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="rounded-xl border border-gcc-border bg-white p-4">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-gcc-muted">
          GCC Financial Pulse
        </span>
        <div className="inline-flex rounded-lg border border-gcc-border bg-gcc-bg p-0.5">
          <button
            onClick={() => setPeriod("month")}
            className={`min-h-[32px] rounded-md px-3 text-xs font-medium transition ${
              period === "month" ? "bg-gcc-green text-white" : "text-gcc-muted"
            }`}
          >
            {t.thisMonth}
          </button>
          <button
            onClick={() => setPeriod("year")}
            className={`min-h-[32px] rounded-md px-3 text-xs font-medium transition ${
              period === "year" ? "bg-gcc-green text-white" : "text-gcc-muted"
            }`}
          >
            {t.annual}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 tabular-nums">
        <div className="rounded-xl border border-gcc-border bg-gcc-bg p-3">
          <p className="text-xs text-gcc-muted">{t.memberFees}</p>
          <p className="mt-1 text-base font-bold text-gcc-text">{formatLKR(stats.totalFees)}</p>
        </div>
        <div className="rounded-xl border border-gcc-border bg-gcc-bg p-3">
          <p className="text-xs text-gcc-muted">{t.donationsSponsors}</p>
          <p className="mt-1 text-base font-bold text-gcc-gold">{formatLKR(stats.totalDonations)}</p>
        </div>
        <div className="rounded-xl border border-gcc-border bg-gcc-bg p-3">
          <p className="text-xs text-gcc-muted">{t.expenses}</p>
          <p className="mt-1 text-base font-bold text-gcc-maroon">{formatLKR(stats.totalExpenses)}</p>
        </div>
        <div className="rounded-xl border border-gcc-green/30 bg-gcc-green/5 p-3">
          <p className="text-xs text-gcc-green">{t.clubBalance}</p>
          <p className="mt-1 text-base font-bold text-gcc-green">{formatLKR(stats.balance)}</p>
        </div>
      </div>
    </div>
  );
}
2. Responsive Shell & Navigation (src/components/AppShell.tsx)
TypeScript
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Wallet, Users, ShieldCheck } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export function AppShell({
  children,
  isAdmin = false,
}: {
  children: React.ReactNode;
  isAdmin?: boolean;
}) {
  const pathname = usePathname();
  const { lang, setLang, t } = useLanguage();

  const navItems = [
    { href: "/feed", label: t.navFeed, icon: Home },
    { href: "/finances", label: t.navFinances, icon: Wallet },
    { href: "/forms", label: t.navForms, icon: Users },
    ...(isAdmin ? [{ href: "/admin", label: t.navAdmin, icon: ShieldCheck }] : []),
  ];

  return (
    <div className="min-h-screen bg-gcc-bg text-gcc-text pb-20 md:pb-0 md:pl-64">
      {/* Top Header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-gcc-border bg-white px-4">
        <div className="flex items-center gap-2.5">
          <img src="/whitebg.png" alt="GCC Logo" className="h-9 w-9 object-contain" />
          <span className="font-bold text-gcc-green text-sm md:text-base">{t.clubName}</span>
        </div>

        {/* Language Pill Toggle */}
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