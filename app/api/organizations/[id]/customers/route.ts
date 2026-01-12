import { supabaseServer } from "@/lib/supabaseServer";
import { ok, fail, serverError } from "@/lib/apiResponse";
import { z } from "zod";

const IntString = z.string().regex(/^\d+$/);

const ParamsSchema = z.object({
  id: z.string().min(1, "Organization ID is required"),
});

const QuerySchema = z.object({
  page: IntString.optional(),
  pageSize: IntString.optional(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;

    const paramsParsed = ParamsSchema.safeParse({ id });
    if (!paramsParsed.success) {
      return fail("Invalid organization ID parameter", 400, paramsParsed.error.format());
    }

    const url = new URL(req.url);
    const queryParsed = QuerySchema.safeParse(Object.fromEntries(url.searchParams));
    if (!queryParsed.success) {
      return fail("Invalid query parameters", 400, queryParsed.error.format());
    }

    const pageNum = queryParsed.data.page ? Math.max(1, Number(queryParsed.data.page)) : 1;
    const size = queryParsed.data.pageSize ? Math.max(1, Math.min(100, Number(queryParsed.data.pageSize))) : 20;
    const offset = (pageNum - 1) * size;

    const supabase = supabaseServer();

    const { data, error } = await supabase.rpc("get_organization_customers", {
      org_id_input: id,
      limit_count: size,
      offset_count: offset,
    });

    if (error) return fail(error.message, 500, error);

    const rows = (data ?? []) as Array<{
      id: string;
      name: string | null;
      email: string | null;
      conversation_count: number;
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
