import { randomInt } from "node:crypto";
import { publishEventUpdate } from "@/lib/realtime";
import { apiError, bearer, getEvent, hashToken, supabase } from "@/lib/server";

type Params = { params: Promise<{ code: string }> };

function shuffled<T>(items: T[]) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swap = randomInt(index + 1);
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { code } = await params;
    const event = await getEvent(code);
    const token = bearer(request);
    if (!event || !token || hashToken(token) !== event.organizer_token_hash) {
      return Response.json({ error: "Organizer access is required." }, { status: 403 });
    }
    if (event.status !== "setup") return Response.json({ error: "This exchange has already been drawn." }, { status: 409 });
    const db = supabase();
    const { data: participants, error } = await db.from("participants")
      .select("id").eq("event_id", event.id);
    if (error) throw error;
    if (!participants || participants.length < 2) {
      return Response.json({ error: "Add at least two participants before drawing." }, { status: 400 });
    }
    const ids = participants.map((person) => person.id);
    let recipients: string[] = [];
    for (let attempt = 0; attempt < 1000; attempt++) {
      recipients = shuffled(ids);
      if (recipients.every((recipient, index) => recipient !== ids[index])) break;
    }
    if (recipients.length !== ids.length || recipients.some((recipient, index) => recipient === ids[index])) {
      throw new Error("Could not create a valid draw. Please try again.");
    }
    const { error: drawError } = await db.rpc("complete_secret_santa_draw", {
      p_event_id: event.id,
      p_assignments: ids.map((personId, index) => ({ participant_id: personId, recipient_id: recipients[index] })),
    });
    if (drawError) throw drawError;
    publishEventUpdate(code);
    return Response.json({ status: "drawn" });
  } catch (error) {
    return apiError(error);
  }
}
