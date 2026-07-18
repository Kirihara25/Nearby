import { requireUser } from "@/lib/auth";
import { handleError, noContent } from "@/lib/response";
import { commentIdSchema } from "@/server/schemas/social";
import { deleteComment } from "@/server/services/social";

type Context = { params: Promise<{ commentId: string }> };

export async function DELETE(_: Request, context: Context) {
  try {
    const user = await requireUser();
    const commentId = commentIdSchema.parse((await context.params).commentId);
    await deleteComment(user.id, commentId);
    return noContent();
  } catch (error) {
    return handleError(error);
  }
}
