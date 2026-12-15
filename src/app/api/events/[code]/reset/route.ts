import { publishEventUpdate } from "@/lib/realtime";
import { apiError, bearer, getEvent, hashToken, supabase } from "@/lib/server";

type Params = { params: Promise<{ code: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const { code } = await params;
    const event = await getEvent(code);
    const token = bearer(request);
    if (!event || !token || hashToken(token) !== event.organizer_token_hash) {
      return Response.json({ error: "Organizer access is required." }, { status: 403 });
    }
    const { error } = await supabase().rpc("reset_secret_santa_draw", { p_event_id: event.id });
    if (error) throw error;
    publishEventUpdate(code);
    return Response.json({ status: "setup" });
  } catch (error) {
    return apiError(error);
  }
}
