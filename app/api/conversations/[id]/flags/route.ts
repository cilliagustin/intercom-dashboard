// app/api/conversations/[id]/flags/route.ts
import { supabaseServer } from "@/lib/supabaseServer";
import { ok, fail, serverError } from "@/lib/apiResponse";
import { z } from "zod";

const BodySchema = z.object({
  flags_detected: z.array(z.string()).min(1, "At least one flag is required"),
  flag_explanations: z.record(z.string(), z.string().min(1)).default({}),
});

function normalizeMapForKeys(keys: string[], map: Record<string, string>) {
  const out: Record<string, string> = {};

  for (const k of keys) {
    const v = (map[k] ?? "").trim();
    if (!v) return { ok: false as const, error: `Reason required for ${k}` };
    out[k] = v;
  }

  return { ok: true as const, map: out };
}

async function handleUpdate(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id } = await ctx.params;

  const body = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) return fail("Invalid body", 400, parsed.error.format());

  const flags = parsed.data.flags_detected;
  const normalized = normalizeMapForKeys(flags, parsed.data.flag_explanations);
  if (!normalized.ok) return fail(normalized.error, 400);

  const supabase = supabaseServer();

  const { data, error } = await supabase
    .from("conversations")
    .update({
      flags_detected: flags,
      flag_explanations: normalized.map, // drops removed keys automatically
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

// Optional: support PUT too, so frontend can use PUT or PATCH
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
