import { supabase } from "@/lib/server";

type Check = { ok: boolean; message: string };

export async function GET() {
  const checks: Record<string, Check> = {};
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    checks.environment = {
      ok: false,
      message: "Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel, then redeploy.",
    };
    return Response.json({ ok: false, checks }, { status: 503 });
  }

  try {
    new URL(url);
  } catch {
    checks.environment = {
      ok: false,
      message: "NEXT_PUBLIC_SUPABASE_URL must be the full Supabase project URL.",
    };
    return Response.json({ ok: false, checks }, { status: 503 });
  }

  checks.environment = { ok: true, message: "Required server variables are present." };
  const db = supabase();

  const tables = ["events", "participants", "wishlist_items"];
  const tableResults = await Promise.all(tables.map(async (table) => {
    const { error } = await db.from(table).select("*", { head: true, count: "exact" }).limit(0);
    if (error) {
      console.error("[health] table check failed", { table, code: error.code, message: error.message });
      return [table, { ok: false, message: `Table check failed (${error.code || "database error"}). Run supabase/schema.sql in the Supabase SQL Editor.` }] as const;
    }
    return [table, { ok: true, message: "Table is accessible." }] as const;
  }));
  for (const [table, result] of tableResults) checks[table] = result;

  const { data: buckets, error: bucketError } = await db.storage.listBuckets();
  if (bucketError) {
    console.error("[health] storage check failed", { message: bucketError.message });
    checks.storage = {
      ok: false,
      message: "Could not check Supabase Storage. Verify the service-role key and run supabase/schema.sql.",
    };
  } else if (!buckets.some((bucket) => bucket.name === "wishlist-images")) {
    checks.storage = { ok: false, message: "The private wishlist-images bucket is missing. Run supabase/schema.sql." };
  } else {
    checks.storage = { ok: true, message: "The private wishlist-images bucket is available." };
  }

  const ok = Object.values(checks).every((check) => check.ok);
  return Response.json({
    ok,
    checks,
    ...(ok ? {} : { message: "Fix the failed checks above, then redeploy if you changed Vercel environment variables." }),
  }, { status: ok ? 200 : 503 });
}
