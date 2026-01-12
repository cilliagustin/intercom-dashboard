import { supabaseServer } from "@/lib/supabaseServer";
import { ok, fail, serverError } from "@/lib/apiResponse";
import { z } from "zod";

const IntString = z.string().regex(/^\d+$/);

const QuerySchema = z.object({
  q: z.string().optional(),
  page: IntString.optional(),
  pageSize: IntString.optional(),
});

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);

    const parsed = QuerySchema.safeParse(Object.fromEntries(url.searchParams));
    if (!parsed.success) {
      return fail("Invalid query parameters", 400, parsed.error.format());
    }

    const { q, page, pageSize } = parsed.data;

    const pageNum = page ? Math.max(1, Number(page)) : 1;
    const size = pageSize ? Math.max(1, Math.min(100, Number(pageSize))) : 20;
    const offset = (pageNum - 1) * size;

    const supabase = supabaseServer();

    const { data, error } = await supabase.rpc("search_organizations", {
      q: q ?? null,
      limit_count: size,
      offset_count: offset,
    });

    if (error) return fail(error.message, 500, error);

    const rows = (data ?? []) as Array<{
      id: string;
      name: string | null;
      conversation_count: number;
      closed_conversation_count: number;
      last_closed_at: string | null;
      customer_count: number;
      total_count: number;
    }>;

    const total = rows.length ? Number(rows[0]!.total_count ?? 0) : 0;

    return ok({
      page: pageNum,
      pageSize: size,
      total,
      rows,
    });
  } catch (err) {
    return serverError(err);
  }
}
