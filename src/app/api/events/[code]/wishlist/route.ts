import { publishEventUpdate } from "@/lib/realtime";
import {
  apiError, bearer, getEvent, participantForToken, signedWishlist, supabase, validHttpUrl,
} from "@/lib/server";

type Params = { params: Promise<{ code: string }> };

async function getOwner(request: Request, code: string) {
  const event = await getEvent(code);
  const participant = event ? await participantForToken(event.id, bearer(request)) : null;
  return event && participant ? { event, participant } : null;
}

function validate(body: Record<string, unknown>) {
  const title = typeof body.title === "string" ? body.title.trim().slice(0, 120) : "";
  const description = typeof body.description === "string" ? body.description.trim().slice(0, 1000) : "";
  const productUrl = body.productUrl ? body.productUrl : null;
  const price = body.price === "" || body.price === null || body.price === undefined ? null : Number(body.price);
  const imagePath = body.imagePath === "" || body.imagePath === null || body.imagePath === undefined
    ? null : body.imagePath;
  if (!title) return { error: "Give this gift idea a title." };
  if (productUrl && !validHttpUrl(productUrl)) return { error: "Use a valid http or https product link." };
  if (price !== null && (!Number.isFinite(price) || price < 0 || price > 1000000)) {
    return { error: "Enter a valid estimated price." };
  }
  if (imagePath !== null && typeof imagePath !== "string") return { error: "That image could not be saved." };
  return { title, description, productUrl, price, imagePath };
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { code } = await params;
    const access = await getOwner(request, code);
    if (!access) return Response.json({ error: "Open your personal participant link to edit this wishlist." }, { status: 403 });
    if (access.event.status !== "drawn") {
      return Response.json({ error: "Wishlists unlock after names have been drawn." }, { status: 409 });
    }
    const body = await request.json();
    const item = validate(body);
    if ("error" in item) return Response.json({ error: item.error }, { status: 400 });
    if (item.imagePath && !item.imagePath.startsWith(`${access.event.id}/${access.participant.id}/`)) {
      return Response.json({ error: "That image does not belong to your wishlist." }, { status: 403 });
    }
    const { error } = await supabase().from("wishlist_items").insert({
      event_id: access.event.id,
      participant_id: access.participant.id,
      title: item.title,
      description: item.description,
      product_url: item.productUrl,
      price: item.price,
      image_path: item.imagePath,
    });
    if (error) throw error;
    publishEventUpdate(code);
    return Response.json({ items: await signedWishlist(access.event.id, access.participant.id) }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { code } = await params;
    const access = await getOwner(request, code);
    if (!access) return Response.json({ error: "Open your personal participant link to edit this wishlist." }, { status: 403 });
    if (access.event.status !== "drawn") {
      return Response.json({ error: "Wishlists unlock after names have been drawn." }, { status: 409 });
    }
    const body = await request.json();
    const item = validate(body);
    if ("error" in item) return Response.json({ error: item.error }, { status: 400 });
    if (item.imagePath && !item.imagePath.startsWith(`${access.event.id}/${access.participant.id}/`)) {
      return Response.json({ error: "That image does not belong to your wishlist." }, { status: 403 });
    }
    const db = supabase();
    const { data: oldItem, error: findError } = await db.from("wishlist_items").select("image_path")
      .eq("id", body.id).eq("event_id", access.event.id).eq("participant_id", access.participant.id).maybeSingle();
    if (findError) throw findError;
    if (!oldItem) return Response.json({ error: "Wishlist item not found." }, { status: 404 });
    const imagePath = body.imagePath === undefined ? oldItem.image_path : item.imagePath;
    const { error } = await db.from("wishlist_items").update({
      title: item.title, description: item.description, product_url: item.productUrl,
      price: item.price, image_path: imagePath,
    }).eq("id", body.id).eq("participant_id", access.participant.id);
    if (error) throw error;
    if (oldItem.image_path && oldItem.image_path !== imagePath) {
      const { error: storageError } = await db.storage.from("wishlist-images").remove([oldItem.image_path]);
      if (storageError) throw storageError;
    }
    publishEventUpdate(code);
    return Response.json({ items: await signedWishlist(access.event.id, access.participant.id) });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request, { params }: Params) {
  try {
    const { code } = await params;
    const access = await getOwner(request, code);
    if (!access) return Response.json({ error: "Open your personal participant link to edit this wishlist." }, { status: 403 });
    if (access.event.status !== "drawn") {
      return Response.json({ error: "Wishlists unlock after names have been drawn." }, { status: 409 });
    }
    const body = await request.json();
    const db = supabase();
    const { data: item, error: findError } = await db.from("wishlist_items").select("image_path")
      .eq("id", body.id).eq("event_id", access.event.id).eq("participant_id", access.participant.id).maybeSingle();
    if (findError) throw findError;
    if (!item) return Response.json({ error: "Wishlist item not found." }, { status: 404 });
    const { error } = await db.from("wishlist_items").delete()
      .eq("id", body.id).eq("participant_id", access.participant.id);
    if (error) throw error;
    if (item.image_path) {
      const { error: storageError } = await db.storage.from("wishlist-images").remove([item.image_path]);
      if (storageError) throw storageError;
    }
    publishEventUpdate(code);
    return Response.json({ items: await signedWishlist(access.event.id, access.participant.id) });
  } catch (error) {
    return apiError(error);
  }
}
