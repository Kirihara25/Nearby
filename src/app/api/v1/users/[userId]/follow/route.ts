import { requireUser } from "@/lib/auth";
import { handleError, noContent, ok } from "@/lib/response";
import { eventIdSchema } from "@/server/schemas/event";
import { setFollow } from "@/server/services/social";

type Context = { params: Promise<{ userId: string }> };
async function follow(_: Request, context: Context) {
  try {
    const user = await requireUser();
    const targetId = eventIdSchema.parse((await context.params).userId);
    return ok(await setFollow(user.id, targetId, true));
  } catch (error) { return handleError(error); }
}
export const PUT = follow;
export const POST = follow;

export async function DELETE(_: Request, context: Context) {
  try {
    const user = await requireUser();
    await setFollow(user.id, eventIdSchema.parse((await context.params).userId), false);
    return noContent();
  } catch (error) { return handleError(error); }
}
