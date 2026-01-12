import { supabaseServer } from "@/lib/supabaseServer";
import { ok, fail, serverError } from "@/lib/apiResponse";
import { z } from "zod";

// Validate dynamic param
const ParamsSchema = z.object({
  id: z.string().min(1, "Organization ID is required")
});

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    // ⭐ Must await params because Next.js 14 makes it a Promise
    const { id } = await context.params;

    const parsed = ParamsSchema.safeParse({ id });
    if (!parsed.success) {
      return fail("Invalid organization ID parameter", 400, parsed.error.format());
    }

    const supabase = supabaseServer();

    const { data, error } = await supabase.rpc("get_organization_detail", {
      org_id_input: id
    });

    if (error) return fail(error.message, 500, error);
    if (!data) return fail("Organization not found", 404);

    return ok(data);
  } catch (err) {
    return serverError(err);
  }
}
