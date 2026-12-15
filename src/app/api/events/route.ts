import { hashToken, newEventCode, newToken, supabase, apiError } from "@/lib/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
    const names = Array.isArray(body.participants)
      ? body.participants.map((person: unknown) => typeof person === "string" ? person.trim().slice(0, 80) : "")
      : [];
    if (!name || names.length < 2 || names.length > 100 || names.some((person: string) => !person)) {
      return Response.json({ error: "Add an event name and at least two participants." }, { status: 400 });
    }
    const normalized = names.map((person: string) => person.toLocaleLowerCase());
    if (new Set(normalized).size !== names.length) {
      return Response.json({ error: "Participant names must be unique." }, { status: 400 });
    }
    const organizerToken = newToken();
    const accessTokens = names.map(() => newToken());
    const db = supabase();
    let event: { id: string; code: string } | null = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      const result = await db.from("events").insert({
        code: newEventCode(),
        name,
        party_date: body.partyDate || null,
        organizer_token_hash: hashToken(organizerToken),
      }).select("id, code").single();
      if (!result.error) {
        event = result.data;
        break;
      }
      if (result.error.code !== "23505") throw result.error;
    }
    if (!event) throw new Error("Could not generate an event code. Please try again.");
    const inserted = await db.from("participants").insert(names.map((person: string, index: number) => ({
      event_id: event!.id,
      name: person,
      access_token_hash: hashToken(accessTokens[index]),
    })));
    if (inserted.error) {
      await db.from("events").delete().eq("id", event.id);
      throw inserted.error;
    }
    return Response.json({
      code: event.code,
      organizerToken,
      participantLinks: names.map((person: string, index: number) => ({
        name: person,
        token: accessTokens[index],
      })),
    }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
