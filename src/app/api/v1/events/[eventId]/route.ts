import { optionalUser, requireUser } from "@/lib/auth";
import { jsonBody } from "@/lib/parse";
import { handleError, noContent, ok } from "@/lib/response";
import { eventIdSchema, updateEventSchema } from "@/server/schemas/event";
import { deleteEvent, getEvent, updateEvent } from "@/server/services/events";

type Context = { params: Promise<{ eventId: string }> };

export async function GET(_: Request, context: Context) {
  try {
    const eventId = eventIdSchema.parse((await context.params).eventId);
    const viewer = await optionalUser();
    return ok(await getEvent(eventId, viewer?.id ?? null));
  } catch (error) { return handleError(error); }
}

async function edit(request: Request, context: Context) {
  try {
    const user = await requireUser();
    const eventId = eventIdSchema.parse((await context.params).eventId);
    const input = updateEventSchema.parse(await jsonBody(request));
    return ok(await updateEvent(user.id, eventId, input));
  } catch (error) { return handleError(error); }
}

export const PATCH = edit;
export const PUT = edit;

export async function DELETE(_: Request, context: Context) {
  try {
    const user = await requireUser();
    const eventId = eventIdSchema.parse((await context.params).eventId);
    await deleteEvent(user.id, eventId);
    return noContent();
  } catch (error) { return handleError(error); }
}
