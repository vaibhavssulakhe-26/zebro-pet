import { NextResponse } from "next/server";
import { handleError, HttpError, requireUid } from "@/lib/api-helpers";
import { getDecayedPet, recentActivities, toView } from "@/lib/pet-store";
import { ChatTurn, petReply } from "@/lib/chat";

const MAX_LEN = 280;

export async function POST(req: Request) {
  try {
    const uid = await requireUid(req);
    const body = await req.json().catch(() => ({}));
    const message = typeof body.message === "string" ? body.message.trim().slice(0, MAX_LEN) : "";
    if (!message) throw new HttpError(400, "Say something first");

    const found = await getDecayedPet(uid);
    if (!found) throw new HttpError(404, "Hatch your pet first");
    const acts = await recentActivities(uid, 5);
    const view = toView(found.pet, found.now, acts);

    // only the text of previous turns comes from the client, never the pet stats
    const history: ChatTurn[] = (Array.isArray(body.history) ? body.history : [])
      .filter((t: ChatTurn) => (t?.role === "user" || t?.role === "assistant") && typeof t.content === "string")
      .slice(-6)
      .map((t: ChatTurn) => ({ role: t.role, content: t.content.slice(0, MAX_LEN) }));

    const { reply, source, action } = await petReply(
      {
        petName: view.petName,
        personality: view.personality,
        species: view.species,
        mood: view.mood,
        level: view.level,
        stats: { hunger: view.hunger, energy: view.energy, happiness: view.happiness },
        recent: acts.map((a) => a.actionType),
      },
      [...history, { role: "user", content: message }],
    );
    return NextResponse.json({ reply, source, action, mood: view.mood });
  } catch (e) {
    return handleError(e);
  }
}
