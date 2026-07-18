import { handleError, ok } from "@/lib/response";
import { nearbyQuerySchema } from "@/server/schemas/event";
import { nearbyEvents } from "@/server/services/events";

export async function GET(request: Request) {
  try {
    const input = nearbyQuerySchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    return ok(await nearbyEvents(input));
  } catch (error) { return handleError(error); }
}
