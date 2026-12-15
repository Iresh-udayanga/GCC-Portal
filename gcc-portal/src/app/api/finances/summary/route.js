import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET(req) {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { global: { headers: { Authorization: authHeader } } }
  );

  const { searchParams } = new URL(req.url);
  const period = searchParams.get("period") || "month";
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  let feesQuery = supabase
    .from("membership_payments")
    .select("amount")
    .eq("status", "paid")
    .eq("year", year);
  let donationsQuery = supabase
    .from("donations_sponsorships")
    .select("amount, received_date");
  let expensesQuery = supabase
    .from("expenses")
    .select("amount, expense_date");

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

  return NextResponse.json({ totalFees, totalDonations, totalExpenses, balance });
}