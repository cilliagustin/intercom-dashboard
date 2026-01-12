import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabaseServer";

const QuerySchema = z.object({
  ids: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(",") : undefined)),
});

export async function GET(req: Request) {
  const supabase = supabaseServer();
  const url = new URL(req.url);

  const parse = QuerySchema.safeParse({
    ids: url.searchParams.get("ids"),
  });

  if (!parse.success) {
    return NextResponse.json(
      { error: "Invalid params", details: parse.error.format() },
      { status: 400 }
    );
  }

  const { ids } = parse.data;

  if (!ids || ids.length === 0) {
    return NextResponse.json({});
  }

  const { data, error } = await supabase
    .from("customers")
    .select("id, name")
    .in("id", ids);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const response: Record<string, string> = {};
  data?.forEach((c) => {
    response[c.id] = c.name;
  });

  return NextResponse.json(response);
}
