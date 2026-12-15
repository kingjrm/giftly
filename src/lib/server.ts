import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export function supabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase is not configured. Add the project URL and service role key to .env.local.");
  }
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function newToken() {
  return randomBytes(32).toString("base64url");
}

export function newEventCode() {
  return randomBytes(4).toString("hex").toUpperCase();
}

export function bearer(request: Request) {
  const header = request.headers.get("authorization");
  return header?.startsWith("Bearer ") ? header.slice(7) : "";
}

export async function getEvent(code: string) {
  const db = supabase();
  const { data, error } = await db.from("events").select("*").eq("code", code.toUpperCase()).maybeSingle();
  if (error) throw error;
  return data;
}

export async function participantForToken(eventId: string, token: string) {
  if (!token) return null;
  const hashed = hashToken(token);
  const { data, error } = await supabase()
    .from("participants")
    .select("id, name, assigned_to")
    .eq("event_id", eventId)
    .in("access_token_hash", [hashed, `claimed:${hashed}`])
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function signedWishlist(eventId: string, participantId: string) {
  const db = supabase();
  const { data, error } = await db.from("wishlist_items").select("*")
    .eq("event_id", eventId).eq("participant_id", participantId).order("created_at");
  if (error) throw error;
  return Promise.all((data ?? []).map(async (item) => {
    let imageUrl: string | null = null;
    if (item.image_path) {
      const signed = await db.storage.from("wishlist-images").createSignedUrl(item.image_path, 60 * 60);
      if (signed.error) throw signed.error;
      imageUrl = signed.data.signedUrl;
    }
    return {
      id: item.id,
      title: item.title,
      description: item.description,
      productUrl: item.product_url,
      price: item.price,
      imageUrl,
    };
  }));
}

export function apiError(error: unknown) {
  const requestId = randomUUID();
  const message = error instanceof Error
    ? error.message
    : error && typeof error === "object" && "message" in error && typeof error.message === "string"
      ? error.message
      : "Unknown server error";
  const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
  console.error("[api] request failed", { requestId, message, code, error });

  if (message.includes("not configured")) {
    return Response.json({
      error: "Supabase server configuration is missing. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel, then redeploy.",
      requestId,
    }, { status: 503 });
  }
  return Response.json({
    error: `The server couldn't complete this request. Check /api/health and Vercel function logs (reference ${requestId}).`,
    requestId,
  }, { status: 500 });
}

export function validHttpUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2000) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}
