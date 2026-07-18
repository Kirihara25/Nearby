import { requireUser } from "@/lib/auth";
import { handleError, ok } from "@/lib/response";
import { eventIdSchema } from "@/server/schemas/event";
import { endEvent } from "@/server/services/events";

export async function POST(_: Request, { params }: { params: Promise<{ eventId: string }> }) {
  try {
    const user = await requireUser();
    return ok(await endEvent(user.id, eventIdSchema.parse((await params).eventId)));
  } catch (error) { return handleError(error); }
}
