// app/api/conversations/[id]/sentiment/route.ts
import { supabaseServer } from "@/lib/supabaseServer";
import { ok, fail, serverError } from "@/lib/apiResponse";
import { z } from "zod";

const BodySchema = z.object({
  sentiment_label: z.enum(["positive", "neutral", "negative"]),
  sentiment_reason: z.string().min(1),
});

async function handleUpdate(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id } = await ctx.params;

  const body = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) return fail("Invalid body", 400, parsed.error.format());

  const supabase = supabaseServer();

  const { data, error } = await supabase
    .from("conversations")
    .update({
      sentiment_label: parsed.data.sentiment_label,
      sentiment_reason: parsed.data.sentiment_reason.trim(),
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error) return fail(error.message, 500, error);
  return ok(data);
}

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    return await handleUpdate(req, ctx);
  } catch (err) {
    return serverError(err);
  }
}

// Optional: support PUT too
export async function PUT(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    return await handleUpdate(req, ctx);
  } catch (err) {
    return serverError(err);
  }
}
