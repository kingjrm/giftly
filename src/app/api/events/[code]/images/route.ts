import { randomUUID } from "node:crypto";
import { apiError, bearer, getEvent, participantForToken, signedWishlist, supabase } from "@/lib/server";

type Params = { params: Promise<{ code: string }> };
const maxBytes = 5 * 1024 * 1024;
const allowedTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request, { params }: Params) {
  try {
    const { code } = await params;
    const event = await getEvent(code);
    const participant = event ? await participantForToken(event.id, bearer(request)) : null;
    if (!event || !participant) return Response.json({ error: "Open your personal participant link to upload a picture." }, { status: 403 });
    const form = await request.formData();
    const file = form.get("file");
    if (!file || typeof file === "string") return Response.json({ error: "Choose an image to upload." }, { status: 400 });
    if (!allowedTypes[file.type] || file.size > maxBytes) {
      return Response.json({ error: "Choose a JPG, PNG, or WebP image smaller than 5 MB." }, { status: 400 });
    }
    const path = `${event.id}/${participant.id}/${randomUUID()}.${allowedTypes[file.type]}`;
    const db = supabase();
    const { error } = await db.storage.from("wishlist-images").upload(path, Buffer.from(await file.arrayBuffer()), {
      contentType: file.type,
      upsert: false,
    });
    if (error) throw error;
    const { data: signed, error: signedError } = await db.storage.from("wishlist-images").createSignedUrl(path, 60 * 60);
    if (signedError) throw signedError;
    return Response.json({ path, imageUrl: signed.signedUrl });
  } catch (error) {
    return apiError(error);
  }
}
