"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "../../components/AppShell";
import { useLanguage } from "../../context/LanguageContext";
import { createClient } from "../../lib/supabase/client";
import { getTodayIso } from "../../lib/format";
import { ApprovalsSection } from "../../components/admin/ApprovalsSection";
import { FeesRosterSection } from "../../components/admin/FeesRosterSection";
import { ExpensesSection } from "../../components/admin/ExpensesSection";
import { DonationsSection } from "../../components/admin/DonationsSection";
import { EventReportsSection } from "../../components/admin/EventReportsSection";
import { PostsSection } from "../../components/admin/PostsSection";
import { FormBuilderSection } from "../../components/admin/FormBuilderSection";
import {
  CalendarDays,
  ClipboardCheck,
  FilePlus2,
  HandHeart,
  Newspaper,
  Receipt,
  Users,
} from "lucide-react";

export default function AdminPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const supabase = createClient();

  const [activeTab, setActiveTab] = useState("approvals");
  const [selectedYear, setSelectedYear] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(null);
  const [todayIso, setTodayIso] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const [currentUserId, setCurrentUserId] = useState(null);
  const [currentUserRole, setCurrentUserRole] = useState(null);
  const [loading, setLoading] = useState(true);

  const [profiles, setProfiles] = useState([]);
  const [members, setMembers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [donations, setDonations] = useState([]);
  const [posts, setPosts] = useState([]);
  const [forms, setForms] = useState([]);
  const [formResponses, setFormResponses] = useState([]);

  useEffect(() => {
    let active = true;
    async function loadAdminData() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active) return;
      if (!user) {
        router.push("/");
        return;
      }
      setCurrentUserId(user.id);

      const { data: myProfile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (!active) return;
      if (
        !myProfile ||
        (myProfile.role !== "admin" && myProfile.role !== "super_admin")
      ) {
        router.push("/feed");
        return;
      }
      setCurrentUserRole(myProfile.role);

      const now = new Date();
      const targetYear = selectedYear ?? now.getFullYear();
      const targetMonth = selectedMonth ?? now.getMonth() + 1;
      setTodayIso(getTodayIso());
      if (selectedYear === null) setSelectedYear(targetYear);
      if (selectedMonth === null) setSelectedMonth(targetMonth);

      const [
        profilesRes,
        membersRes,
        paymentsRes,
        expensesRes,
        donationsRes,
        postsRes,
        formsRes,
        responsesRes,
      ] = await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        supabase.from("club_members").select("*").order("display_name_si", { ascending: true }),
        supabase.from("membership_payments").select("*").eq("year", targetYear),
        supabase.from("expenses").select("*").order("expense_date", { ascending: false }).limit(25),
        supabase
          .from("donations_sponsorships")
          .select("*")
          .order("received_date", { ascending: false })
          .limit(25),
        supabase.from("feed_posts").select("*").order("published_at", { ascending: false }).limit(25),
        supabase.from("custom_forms").select("*").order("created_at", { ascending: false }),
        supabase.from("form_responses").select("*"),
      ]);

      if (!active) return;
      setProfiles(profilesRes.data || []);
      setMembers(membersRes.data || []);
      setPayments(paymentsRes.data || []);
      setExpenses(expensesRes.data || []);
      setDonations(donationsRes.data || []);
      setPosts(postsRes.data || []);
      setForms(formsRes.data || []);
      setFormResponses(responsesRes.data || []);
      setLoading(false);
    }

    loadAdminData();
    return () => {
      active = false;
    };
  }, [selectedYear, reloadTick]);

  const handleRefresh = () => setReloadTick((prev) => prev + 1);

  const pendingProfiles = useMemo(
    () => profiles.filter((p) => p.role === "pending"),
    [profiles]
  );

  const approvedProfiles = useMemo(
    () => profiles.filter((p) => p.role !== "pending"),
    [profiles]
  );

  const unlinkedMembers = useMemo(
    () => members.filter((m) => !m.profile_id),
    [members]
  );

  const profilesById = useMemo(() => {
    const map = {};
    for (const p of profiles) map[p.id] = p;
    return map;
  }, [profiles]);

  const responsesByForm = useMemo(() => {
    const map = {};
    for (const r of formResponses) {
      if (!map[r.form_id]) map[r.form_id] = [];
      map[r.form_id].push(r);
    }
    return map;
  }, [formResponses]);

  const tabs = [
    {
      id: "approvals",
      label: t.approvals,
      icon: ClipboardCheck,
      badge: pendingProfiles.length,
    },
    { id: "fees", label: t.feesRoster, icon: Users },
    { id: "expenses", label: t.logExpense, icon: Receipt },
    { id: "donations", label: t.logDonation, icon: HandHeart },
    { id: "events", label: t.eventReports || "Event Reports", icon: CalendarDays },
    { id: "posts", label: t.createPost, icon: Newspaper },
    { id: "forms", label: t.formBuilder, icon: FilePlus2 },
  ];

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold text-gcc-text">{t.adminPanel}</h1>
        </div>

        {/* Scrollable Admin Sub-Navigation */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition ${
                  active
                    ? "border-gcc-green bg-gcc-green text-white"
                    : "border-gcc-border bg-white text-gcc-muted hover:text-gcc-text"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      active
                        ? "bg-white text-gcc-green"
                        : "bg-gcc-maroon text-white"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="rounded-xl border border-gcc-border bg-white p-6 text-center text-sm text-gcc-muted">
            ...
          </div>
        ) : activeTab === "approvals" ? (
          <ApprovalsSection
            pendingProfiles={pendingProfiles}
            unlinkedMembers={unlinkedMembers}
            approvedProfiles={approvedProfiles}
            currentUserId={currentUserId}
            currentUserRole={currentUserRole}
            onRefresh={handleRefresh}
          />
        ) : activeTab === "fees" ? (
          <FeesRosterSection
            members={members}
            payments={payments}
            selectedYear={selectedYear}
            selectedMonth={selectedMonth}
            onYearChange={setSelectedYear}
            onMonthChange={setSelectedMonth}
            currentUserId={currentUserId}
            currentUserRole={currentUserRole}
            onRefresh={handleRefresh}
          />
        ) : activeTab === "expenses" ? (
          <ExpensesSection
            expenses={expenses}
            currentUserId={currentUserId}
            defaultDate={todayIso}
            onRefresh={handleRefresh}
          />
        ) : activeTab === "donations" ? (
          <DonationsSection
            donations={donations}
            currentUserId={currentUserId}
            defaultDate={todayIso}
            onRefresh={handleRefresh}
          />
        ) : activeTab === "events" ? (
          <EventReportsSection expenses={expenses} donations={donations} />
        ) : activeTab === "posts" ? (
          <PostsSection
            posts={posts}
            currentUserId={currentUserId}
            currentUserRole={currentUserRole}
            onRefresh={handleRefresh}
          />
        ) : (
          <FormBuilderSection
            forms={forms}
            responsesByForm={responsesByForm}
            profilesById={profilesById}
            currentUserId={currentUserId}
            onRefresh={handleRefresh}
          />
        )}
      </div>
    </AppShell>
  );
}
