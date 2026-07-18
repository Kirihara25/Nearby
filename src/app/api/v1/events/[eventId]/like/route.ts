import { requireUser } from "@/lib/auth";
import { handleError, noContent, ok } from "@/lib/response";
import { eventIdSchema } from "@/server/schemas/event";
import { setLike } from "@/server/services/events";

type Context = { params: Promise<{ eventId: string }> };
async function like(_: Request, context: Context) {
  try {
    const user = await requireUser();
    const result = await setLike(user.id, eventIdSchema.parse((await context.params).eventId), true);
    return ok(result);
  } catch (error) { return handleError(error); }
}
export const PUT = like;
export const POST = like;

export async function DELETE(_: Request, context: Context) {
  try {
    const user = await requireUser();
    await setLike(user.id, eventIdSchema.parse((await context.params).eventId), false);
    return noContent();
  } catch (error) { return handleError(error); }
}
