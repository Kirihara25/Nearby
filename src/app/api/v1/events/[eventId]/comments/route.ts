import { requireUser } from "@/lib/auth";
import { jsonBody } from "@/lib/parse";
import { handleError, ok } from "@/lib/response";
import { eventIdSchema } from "@/server/schemas/event";
import { commentSchema, paginationSchema } from "@/server/schemas/social";
import { createComment, listComments } from "@/server/services/social";
import { enforceRateLimit } from "@/lib/rate-limit";

type Context = { params: Promise<{ eventId: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const eventId = eventIdSchema.parse((await context.params).eventId);
    const input = paginationSchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    const result = await listComments(eventId, input.cursor, input.limit);
    return ok(result.items, 200, { nextCursor: result.nextCursor });
  } catch (error) { return handleError(error); }
}

export async function POST(request: Request, context: Context) {
  try {
    const user = await requireUser();
    await enforceRateLimit({ request, scope: "comment-create", limit: 30, windowSeconds: 600, userId: user.id });
    const eventId = eventIdSchema.parse((await context.params).eventId);
    const input = commentSchema.parse(await jsonBody(request));
    return ok(await createComment(user.id, eventId, input.content), 201);
  } catch (error) { return handleError(error); }
}
