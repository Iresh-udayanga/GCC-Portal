"use client";

import { useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { createClient } from "../../lib/supabase/client";
import { Check, Link2, Shield, UserCheck } from "lucide-react";

export function ApprovalsSection({
  pendingProfiles,
  unlinkedMembers,
  approvedProfiles,
  currentUserId,
  currentUserRole,
  onRefresh,
}) {
  const { t, localizedField } = useLanguage();
  const supabase = createClient();

  const [selectedLink, setSelectedLink] = useState({});
  const [mergeOfflineId, setMergeOfflineId] = useState("");
  const [mergeProfileId, setMergeProfileId] = useState("");
  const [merging, setMerging] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleApprove = async (profileId) => {
    setBusyId(profileId);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      const existingClubMemberId = selectedLink[profileId] || null;

      const res = await fetch("/api/admin/link-member", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          targetProfileId: profileId,
          existingClubMemberId,
        }),
      });

      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to approve member");

      setSuccessMsg(t.savedSuccess);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleRoleChange = async (targetId, nextRole) => {
    setBusyId(targetId);
    setErrorMsg("");
    setSuccessMsg("");

    const { error } = await supabase
      .from("profiles")
      .update({ role: nextRole })
      .eq("id", targetId);

    if (error) {
      setErrorMsg(error.message);
    } else {
      setSuccessMsg(t.savedSuccess);
      await onRefresh();
    }
    setBusyId(null);
  };

  const handleMergeOffline = async (e) => {
    e.preventDefault();
    if (!mergeOfflineId || !mergeProfileId) return;
    setMerging(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      const res = await fetch("/api/admin/merge-member", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          unlinkedClubMemberId: mergeOfflineId,
          targetProfileId: mergeProfileId,
        }),
      });

      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to assign payments");

      setMergeOfflineId("");
      setMergeProfileId("");
      setSuccessMsg(t.savedSuccess);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setMerging(false);
    }
  };

  return (
    <div className="space-y-5">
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

      <div className="rounded-xl border border-gcc-border bg-white p-4">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-gcc-text">
          <UserCheck className="h-4 w-4 text-gcc-green" />
          {t.pendingApprovals}
        </h2>

        {pendingProfiles.length === 0 ? (
          <p className="py-4 text-center text-xs text-gcc-muted">
            {t.noPendingUsers}
          </p>
        ) : (
          <div className="space-y-3">
            {pendingProfiles.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-gcc-border bg-gcc-bg p-3.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-gcc-text">
                      {localizedField(p.full_name_si, p.full_name_en)}
                    </h3>
                    <p className="text-xs text-gcc-muted">{p.email}</p>
                    <p className="mt-0.5 text-xs font-medium text-gcc-text tabular-nums">
                      {p.phone_number}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <select
                    value={selectedLink[p.id] || ""}
                    onChange={(e) =>
                      setSelectedLink((prev) => ({
                        ...prev,
                        [p.id]: e.target.value,
                      }))
                    }
                    className="min-h-[44px] flex-1 rounded-xl border border-gcc-border bg-white px-3 text-xs text-gcc-text outline-none focus:border-gcc-green"
                  >
                    <option value="">{t.approveAsNew}</option>
                    {unlinkedMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {t.approveAndLink}:{" "}
                        {localizedField(m.display_name_si, m.display_name_en)}
                        {m.phone_number ? ` (${m.phone_number})` : ""}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={() => handleApprove(p.id)}
                    disabled={busyId === p.id}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gcc-green px-4 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" />
                    {busyId === p.id ? "..." : t.approve}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {unlinkedMembers.length > 0 && approvedProfiles.length > 0 && (
        <form
          onSubmit={handleMergeOffline}
          className="space-y-3 rounded-xl border border-gcc-border bg-white p-4"
        >
          <h2 className="flex items-center gap-2 text-sm font-bold text-gcc-text">
            <Link2 className="h-4 w-4 text-gcc-green" />
            {t.assignOldPayments}
          </h2>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <select
              required
              value={mergeOfflineId}
              onChange={(e) => setMergeOfflineId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-gcc-border bg-gcc-bg px-3 text-xs text-gcc-text outline-none focus:border-gcc-green"
            >
              <option value="">{t.selectOfflineRecord}</option>
              {unlinkedMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {localizedField(m.display_name_si, m.display_name_en)}
                  {m.phone_number ? ` (${m.phone_number})` : ""}
                </option>
              ))}
            </select>

            <select
              required
              value={mergeProfileId}
              onChange={(e) => setMergeProfileId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-gcc-border bg-gcc-bg px-3 text-xs text-gcc-text outline-none focus:border-gcc-green"
            >
              <option value="">{t.selectRegisteredMember}</option>
              {approvedProfiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {localizedField(p.full_name_si, p.full_name_en)} ({p.email})
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={merging || !mergeOfflineId || !mergeProfileId}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gcc-green px-4 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
          >
            <Link2 className="h-4 w-4" />
            {merging ? "..." : t.assignPaymentsBtn}
          </button>
        </form>
      )}

      {currentUserRole === "super_admin" && (
        <div className="rounded-xl border border-gcc-border bg-white p-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-gcc-text">
            <Shield className="h-4 w-4 text-gcc-gold" />
            {t.memberRoles}
          </h2>
          <div className="space-y-2">
            {approvedProfiles
              .filter((p) => p.id !== currentUserId && p.role !== "super_admin")
              .map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-gcc-border bg-gcc-bg p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gcc-text">
                      {localizedField(p.full_name_si, p.full_name_en)}
                    </p>
                    <p className="truncate text-xs text-gcc-muted">
                      {p.email} • {p.role}
                    </p>
                  </div>
                  <button
                    disabled={busyId === p.id}
                    onClick={() =>
                      handleRoleChange(
                        p.id,
                        p.role === "admin" ? "member" : "admin"
                      )
                    }
                    className={`min-h-[40px] shrink-0 rounded-xl px-3 text-xs font-semibold ${
                      p.role === "admin"
                        ? "border border-gcc-maroon/30 bg-gcc-maroon/10 text-gcc-maroon"
                        : "border border-gcc-green/30 bg-gcc-green/10 text-gcc-green"
                    }`}
                  >
                    {p.role === "admin" ? t.demoteMember : t.promoteAdmin}
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
