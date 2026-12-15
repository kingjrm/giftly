import { publishEventUpdate } from "@/lib/realtime";
import { apiError, getEvent, hashToken, newToken, supabase } from "@/lib/server";

type Params = { params: Promise<{ code: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const { code } = await params;
    const event = await getEvent(code);
    if (!event) return Response.json({ error: "We couldn't find that exchange." }, { status: 404 });

    const body = await request.json();
    const participantId = typeof body.participantId === "string" ? body.participantId.trim() : "";
    if (!participantId) {
      return Response.json({ error: "Choose your name from the list." }, { status: 400 });
    }

    const db = supabase();
    const accessToken = newToken();
    const claimedHash = `claimed:${hashToken(accessToken)}`;

    // Atomically lock this name so no one else can claim it once picked
    const { data: claimed, error } = await db
      .from("participants")
      .update({ access_token_hash: claimedHash })
      .eq("event_id", event.id)
      .eq("id", participantId)
      .not("access_token_hash", "like", "claimed:%")
      .select("id, name")
      .maybeSingle();

    if (error) throw error;

    if (!claimed) {
      const { data: existing, error: findError } = await db
        .from("participants")
        .select("id")
        .eq("event_id", event.id)
        .eq("id", participantId)
        .maybeSingle();
      if (findError) throw findError;
      if (existing) {
        return Response.json(
          { error: "This name has already been claimed. Ask your organizer to unlock it if that's you." },
          { status: 409 },
        );
      }
      return Response.json({ error: "That participant was not found in this exchange." }, { status: 404 });
    }

    publishEventUpdate(code);
    return Response.json({ accessToken, participant: claimed });
  } catch (error) {
    return apiError(error);
  }
}
