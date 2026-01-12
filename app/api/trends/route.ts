import { supabaseServer } from "@/lib/supabaseServer";
import { ok, fail, serverError } from "@/lib/apiResponse";
import { z } from "zod";

const QuerySchema = z.object({
  // main controls
  bucket: z.enum(["day", "week", "month"]).optional(),

  startDate: z.string().datetime(),
  endDate: z.string().datetime(),

  // filters
  orgId: z.string().optional(),
  customerId: z.string().optional(),
  sentiment: z.enum(["positive", "neutral", "negative"]).optional(),

  flags: z.string().optional(),     // comma-separated
  products: z.string().optional(),  // comma-separated
});

function splitCsv(v?: string): string[] | null {
  if (!v) return null;
  const arr = v.split(",").map((s) => s.trim()).filter(Boolean);
  return arr.length ? arr : null;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const params = Object.fromEntries(url.searchParams);

    const parsed = QuerySchema.safeParse(params);
    if (!parsed.success) {
      return fail("Invalid query parameters", 400, parsed.error.format());
    }

    const supabase = supabaseServer();

    const flags_filter = splitCsv(parsed.data.flags);
    const products_filter = splitCsv(parsed.data.products);

    const { data, error } = await supabase.rpc("get_trends_data", {
      bucket: parsed.data.bucket ?? "day",
      org_ids: parsed.data.orgId ? [parsed.data.orgId] : null,
      customer_ids: parsed.data.customerId ? [parsed.data.customerId] : null,
      sentiment_filter: parsed.data.sentiment ?? null,
      start_date: parsed.data.startDate,
      end_date: parsed.data.endDate,
      flags_filter,
      products_filter,
      top_n: 20,
    });

    if (error) return fail(error.message, 500, error);

    return ok(data);
  } catch (err) {
    return serverError(err);
  }
}
