import { randomBytes } from "node:crypto";
import { publishEventUpdate } from "@/lib/realtime";
import {
  apiError, bearer, getEvent, hashToken, newToken, participantForToken, signedWishlist, supabase,
} from "@/lib/server";

type Params = { params: Promise<{ code: string }> };

export async function GET(request: Request, { params }: Params) {
  try {
    const { code } = await params;
    const event = await getEvent(code);
    if (!event) return Response.json({ error: "We couldn't find that exchange." }, { status: 404 });
    const token = bearer(request);
    const isOrganizer = Boolean(token && hashToken(token) === event.organizer_token_hash);
    const participant = isOrganizer ? null : await participantForToken(event.id, token);
    const { data: participants, error } = await supabase().from("participants")
      .select("id, name, access_token_hash").eq("event_id", event.id).order("created_at");
    if (error) throw error;

    let assignedRecipient = null;
    let ownWishlist = null;
    let recipientWishlist = null;
    if (participant) {
      if (event.status === "drawn" && participant.assigned_to) {
        const { data, error: recipientError } = await supabase().from("participants")
          .select("id, name").eq("id", participant.assigned_to).single();
        if (recipientError) throw recipientError;
        assignedRecipient = data;
        recipientWishlist = await signedWishlist(event.id, data.id);
      }
      ownWishlist = await signedWishlist(event.id, participant.id);
    }
    return Response.json({
      event: { code: event.code, name: event.name, partyDate: event.party_date, status: event.status },
      participants: (participants ?? []).map((p) => ({
        id: p.id,
        name: p.name,
        claimed: p.access_token_hash.startsWith("claimed:"),
      })),
      role: isOrganizer ? "organizer" : participant ? "participant" : "visitor",
      participant: participant ? { id: participant.id, name: participant.name } : null,
      assignedRecipient,
      ownWishlist,
      recipientWishlist,
    });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { code } = await params;
    const event = await getEvent(code);
    const token = bearer(request);
    if (!event || !token || hashToken(token) !== event.organizer_token_hash) {
      return Response.json({ error: "Organizer access is required." }, { status: 403 });
    }
    const body = await request.json();
    const db = supabase();
    if (body.action === "unlock") {
      const freshToken = newToken();
      const { data: updated, error } = await db.from("participants")
        .update({ access_token_hash: hashToken(freshToken) })
        .eq("event_id", event.id)
        .eq("id", body.id)
        .select("name")
        .maybeSingle();
      if (error) throw error;
      if (!updated) return Response.json({ error: "Participant not found." }, { status: 404 });
      publishEventUpdate(code);
      return Response.json({ participantLink: { name: updated.name, token: freshToken } });
    }
    if (event.status !== "setup") {
      return Response.json({ error: "The participant list is locked after the draw." }, { status: 409 });
    }
    if (body.action === "event") {
      const eventName = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
      if (!eventName) return Response.json({ error: "Enter an event name." }, { status: 400 });
      const { error } = await db.from("events").update({
        name: eventName,
        party_date: body.partyDate || null,
      }).eq("id", event.id);
      if (error) throw error;
    } else if (body.action === "add") {
      const personName = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
      if (!personName) return Response.json({ error: "Enter a participant name." }, { status: 400 });
      const { data: people, error: listError } = await db.from("participants").select("name").eq("event_id", event.id);
      if (listError) throw listError;
      if ((people?.length ?? 0) >= 100) return Response.json({ error: "This exchange can have up to 100 participants." }, { status: 400 });
      if (people?.some((person) => person.name.toLocaleLowerCase() === personName.toLocaleLowerCase())) {
        return Response.json({ error: "That name is already on the list." }, { status: 409 });
      }
      const accessToken = randomBytes(32).toString("base64url");
      const { error } = await db.from("participants").insert({
        event_id: event.id, name: personName, access_token_hash: hashToken(accessToken),
      });
      if (error?.code === "23505") return Response.json({ error: "That name is already on the list." }, { status: 409 });
      if (error) throw error;
      publishEventUpdate(code);
      return Response.json({ participantLink: { name: personName, token: accessToken } });
    } else if (body.action === "edit" || body.action === "remove") {
      if (body.action === "remove") {
        const { count, error: countError } = await db.from("participants")
          .select("id", { count: "exact", head: true }).eq("event_id", event.id);
        if (countError) throw countError;
        if ((count ?? 0) <= 2) return Response.json({ error: "An exchange needs at least two participants." }, { status: 400 });
        const { data: wishlist, error: wishlistError } = await db.from("wishlist_items").select("image_path")
          .eq("event_id", event.id).eq("participant_id", body.id);
        if (wishlistError) throw wishlistError;
        const { error } = await db.from("participants").delete().eq("event_id", event.id).eq("id", body.id);
        if (error) throw error;
        const imagePaths = (wishlist ?? []).flatMap((item) => item.image_path ? [item.image_path] : []);
        if (imagePaths.length) {
          const { error: storageError } = await db.storage.from("wishlist-images").remove(imagePaths);
          if (storageError) throw storageError;
        }
      } else {
        const personName = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
        if (!personName) return Response.json({ error: "Enter a participant name." }, { status: 400 });
        const { data: people, error: listError } = await db.from("participants").select("id, name").eq("event_id", event.id);
        if (listError) throw listError;
        if (people?.some((person) => person.id !== body.id && person.name.toLocaleLowerCase() === personName.toLocaleLowerCase())) {
          return Response.json({ error: "That name is already on the list." }, { status: 409 });
        }
        const { error } = await db.from("participants").update({ name: personName })
          .eq("event_id", event.id).eq("id", body.id);
        if (error?.code === "23505") return Response.json({ error: "That name is already on the list." }, { status: 409 });
        if (error) throw error;
      }
    } else {
      return Response.json({ error: "Unknown event update." }, { status: 400 });
    }
    publishEventUpdate(code);
    return Response.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
