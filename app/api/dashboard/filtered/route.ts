import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabaseServer";

const QuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),

  orgId: z.string().uuid().optional(),
  sentiment: z.enum(["positive", "neutral", "negative"]).optional(),
  customerId: z.string().optional(),

  // comma-separated lists
  flags: z.string().optional(),
  products: z.string().optional(),
});

function splitCsv(v?: string): string[] | null {
  if (!v) return null;
  const arr = v
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return arr.length ? arr : null;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);

    const parsed = QuerySchema.safeParse({
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
      orgId: url.searchParams.get("orgId") ?? undefined,
      sentiment: url.searchParams.get("sentiment") ?? undefined,
      customerId: url.searchParams.get("customerId") ?? undefined,
      flags: url.searchParams.get("flags") ?? undefined,
      products: url.searchParams.get("products") ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid params", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const supabase = supabaseServer();

    const from = parsed.data.from ? `${parsed.data.from} 00:00:00` : null;
    const to = parsed.data.to ? `${parsed.data.to} 00:00:00` : null;

    const filterFlags = splitCsv(parsed.data.flags);
    const filterProducts = splitCsv(parsed.data.products);

    // IMPORTANT: function expects p_org_id (not org_id)
    const { data, error } = await supabase.rpc("get_filtered_dashboard_data", {
      start_date: from,
      end_date: to,
      p_org_id: parsed.data.orgId ?? null,
      filter_flags: filterFlags,
      filter_products: filterProducts,
      filter_sentiment: parsed.data.sentiment ?? null,
      filter_customer_id: parsed.data.customerId ?? null,
    });

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
