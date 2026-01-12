// app/api/customers/[id]/route.ts
import { supabaseServer } from "@/lib/supabaseServer";
import { ok, fail, serverError } from "@/lib/apiResponse";
import { z } from "zod";

const ParamsSchema = z.object({
  id: z.string().min(1, "Customer ID is required"),
});

const QuerySchema = z.object({
  page: z.string().regex(/^\d+$/).optional(),
  pageSize: z.string().regex(/^\d+$/).optional(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;

    const parsedParams = ParamsSchema.safeParse({ id });
    if (!parsedParams.success) {
      return fail("Invalid customer ID parameter", 400, parsedParams.error.format());
    }

    const url = new URL(req.url);
    const parsedQuery = QuerySchema.safeParse(Object.fromEntries(url.searchParams));
    if (!parsedQuery.success) {
      return fail("Invalid query parameters", 400, parsedQuery.error.format());
    }

    const pageNumber = parsedQuery.data.page ? Number(parsedQuery.data.page) : 1;
    const pageSize = parsedQuery.data.pageSize ? Number(parsedQuery.data.pageSize) : 20;

    const supabase = supabaseServer();

    const { data, error } = await supabase.rpc("get_customer_detail", {
      customer_id_input: id,
      page_number: pageNumber,
      page_size: pageSize,
    });

    if (error) return fail(error.message, 500, error);
    if (!data) return fail("Customer not found", 404);

    return ok(data);
  } catch (err) {
    return serverError(err);
  }
}
