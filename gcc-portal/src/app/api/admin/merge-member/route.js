import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(req) {
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Missing Authorization header" }, { status: 401 });
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      { global: { headers: { Authorization: authHeader } } }
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: myProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!myProfile || (myProfile.role !== "admin" && myProfile.role !== "super_admin")) {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const { unlinkedClubMemberId, targetProfileId } = await req.json();
    if (!unlinkedClubMemberId || !targetProfileId) {
      return NextResponse.json(
        { error: "unlinkedClubMemberId and targetProfileId are required" },
        { status: 400 }
      );
    }

    // Check if target profile already has a linked club_members row
    const { data: existingTargetMember } = await supabase
      .from("club_members")
      .select("id")
      .eq("profile_id", targetProfileId)
      .maybeSingle();

    if (existingTargetMember) {
      // Move all payments from unlinkedClubMemberId to existingTargetMember.id
      const { data: oldPayments, error: fetchErr } = await supabase
        .from("membership_payments")
        .select("*")
        .eq("club_member_id", unlinkedClubMemberId);

      if (fetchErr) {
        return NextResponse.json({ error: fetchErr.message }, { status: 400 });
      }

      if (oldPayments && oldPayments.length > 0) {
        const rowsToUpsert = oldPayments.map((p) => ({
          club_member_id: existingTargetMember.id,
          year: p.year,
          month: p.month,
          status: p.status,
          amount: p.amount,
          payment_method: p.payment_method,
          payment_date: p.payment_date,
          marked_by: p.marked_by,
          notes: p.notes,
        }));

        const { error: upsertErr } = await supabase
          .from("membership_payments")
          .upsert(rowsToUpsert, { onConflict: "club_member_id,year,month" });

        if (upsertErr) {
          return NextResponse.json({ error: upsertErr.message }, { status: 400 });
        }
      }

      const { error: delErr } = await supabase
        .from("club_members")
        .delete()
        .eq("id", unlinkedClubMemberId)
        .is("profile_id", null);

      if (delErr) {
        return NextResponse.json({ error: delErr.message }, { status: 400 });
      }
    } else {
      // No existing club_members row for targetProfileId: link directly
      const { error: linkErr } = await supabase
        .from("club_members")
        .update({ profile_id: targetProfileId })
        .eq("id", unlinkedClubMemberId)
        .is("profile_id", null);

      if (linkErr) {
        return NextResponse.json({ error: linkErr.message }, { status: 400 });
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || "Internal server error" },
      { status: 500 }
    );
  }
}
