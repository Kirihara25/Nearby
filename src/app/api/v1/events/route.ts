import { optionalUser, requireUser } from "@/lib/auth";
import { jsonBody } from "@/lib/parse";
import { handleError, ok } from "@/lib/response";
import { createEventSchema, mapQuerySchema } from "@/server/schemas/event";
import { createEvent, mapEvents } from "@/server/services/events";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  try {
    await optionalUser();
    const query = mapQuerySchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    return ok(await mapEvents(query));
  } catch (error) { return handleError(error); }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    await enforceRateLimit({ request, scope: "event-create", limit: 10, windowSeconds: 3600, userId: user.id });
    const input = createEventSchema.parse(await jsonBody(request));
    return ok(await createEvent(user.id, input), 201);
  } catch (error) { return handleError(error); }
}
