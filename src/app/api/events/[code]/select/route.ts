import { apiError, getEvent, signParticipantToken, supabase } from "@/lib/server";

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

    const { data: participant, error } = await supabase()
      .from("participants")
      .select("id, name")
      .eq("event_id", event.id)
      .eq("id", participantId)
      .maybeSingle();

    if (error) throw error;
    if (!participant) {
      return Response.json({ error: "That participant was not found in this exchange." }, { status: 404 });
    }

    const accessToken = signParticipantToken(event.id, participant.id);
    return Response.json({ accessToken, participant });
  } catch (error) {
    return apiError(error);
  }
}
