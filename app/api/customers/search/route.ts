// app/api/customers/search/route.ts
import { supabaseServer } from "../../../../lib/supabaseServer";
import { ok, fail, serverError } from "../../../../lib/apiResponse";
import { z } from "zod";

const QuerySchema = z.object({
  q: z.string().optional(),
  sortBy: z.enum(["name", "conversation_count"]).optional(),
  sortDir: z.enum(["asc", "desc"]).optional(),
  page: z.string().regex(/^\d+$/).optional(),
  pageSize: z.string().regex(/^\d+$/).optional(),
});

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);

    const parsed = QuerySchema.safeParse(Object.fromEntries(url.searchParams));
    if (!parsed.success) {
      return fail("Invalid query parameters", 400, parsed.error.format());
    }

    const { q, sortBy, sortDir, page, pageSize } = parsed.data;

    const supabase = supabaseServer();
    const { data, error } = await supabase.rpc("search_customers", {
      q: q ?? null,
      sort_by: sortBy ?? "name",
      sort_dir: sortDir ?? "asc",
      page_number: page ? Number(page) : 1,
      page_size: pageSize ? Number(pageSize) : 20,
    });

    if (error) return fail(error.message, 500, error);

    return ok(data);
  } catch (err) {
    return serverError(err);
  }
}
