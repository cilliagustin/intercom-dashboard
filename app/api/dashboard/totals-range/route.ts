import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabaseServer";

const QuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);

    const parsed = QuerySchema.safeParse({
      from: url.searchParams.get("from"),
      to: url.searchParams.get("to"),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid params", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const supabase = supabaseServer();

    const start_date = `${parsed.data.from} 00:00:00`;
    const end_date = `${parsed.data.to} 00:00:00`;

    const { data, error } = await supabase.rpc("get_dashboard_totals_range", {
      start_date,
      end_date,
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
