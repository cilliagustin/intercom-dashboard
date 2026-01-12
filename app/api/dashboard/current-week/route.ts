import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabaseServer";

const QuerySchema = z.object({
  orgId: z.string().uuid().optional(),
});

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);

    const parsed = QuerySchema.safeParse({
      orgId: url.searchParams.get("orgId") ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid params", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const supabase = supabaseServer();

    // IMPORTANT: function expects org_id
    const { data, error } = await supabase.rpc("get_current_week_conversations", {
      org_id: parsed.data.orgId ?? null,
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
