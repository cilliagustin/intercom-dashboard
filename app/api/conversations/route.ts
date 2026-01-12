import { supabaseServer } from "@/lib/supabaseServer";
import { ok, fail, serverError } from "@/lib/apiResponse";
import { z } from "zod";

const IntString = z.string().regex(/^\d+$/);

const QuerySchema = z.object({
  search: z.string().optional(),

  orgId: z.string().optional(),
  customerId: z.string().optional(),
  sentiment: z.string().optional(),
  flags: z.string().optional(),
  products: z.string().optional(),

  // Allow either style
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),

  // sorting
  sortBy: z.enum(["created_at", "last_closed_at"]).optional(),
  sortDir: z.enum(["asc", "desc"]).optional(),

  page: IntString.optional(),
  pageSize: IntString.optional(),
});

function ymdToIsoStartUtc(ymd: string) {
  // Start of day in UTC
  return `${ymd}T00:00:00.000Z`;
}

function ymdToIsoExclusiveEndUtc(ymd: string) {
  // Exclusive end: next day start in UTC
  const d = new Date(`${ymd}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString();
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const params = Object.fromEntries(url.searchParams);

    const parsed = QuerySchema.safeParse(params);
    if (!parsed.success) {
      return fail("Invalid query parameters", 400, parsed.error.format());
    }

    const {
      search,
      orgId,
      customerId,
      sentiment,
      flags,
      products,
      from,
      to,
      startDate,
      endDate,
      sortBy,
      sortDir,
      page,
      pageSize,
    } = parsed.data;

    const supabase = supabaseServer();

    // If using YYYY-MM-DD, make end_date exclusive end (next day)
    const start_date = from ? ymdToIsoStartUtc(from) : startDate ?? null;
    const end_date = to ? ymdToIsoExclusiveEndUtc(to) : endDate ?? null;

    const { data, error } = await supabase.rpc("get_conversations", {
      search: search ?? null,

      org_id: orgId ?? null,
      customer_id_filter: customerId ?? null,
      sentiment: sentiment ?? null,
      flags: flags ? flags.split(",").filter(Boolean) : null,
      products: products ? products.split(",").filter(Boolean) : null,

      start_date,
      end_date,

      page_number: page ? Number(page) : 1,
      page_size: pageSize ? Number(pageSize) : 20,

      sort_by: sortBy ?? "created_at",
      sort_dir: sortDir ?? "desc",
    });

    if (error) return fail(error.message, 500, error);

    return ok(data);
  } catch (err) {
    return serverError(err);
  }
}
