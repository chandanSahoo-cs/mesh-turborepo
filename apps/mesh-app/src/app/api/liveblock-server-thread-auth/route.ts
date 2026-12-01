// For server thread typing indicators
import {
  authorizeRoom,
  forbidden,
  getAuthenticatedUser,
  readBody,
  unauthorized,
} from "@/lib/liveblocksAuth";
import { fetchQuery } from "convex/nextjs";
import { api } from "../../../../convex/_generated/api";
import { Doc } from "../../../../convex/_generated/dataModel";

export async function POST(req: Request) {
  const auth = await getAuthenticatedUser();

  if (!auth) {
    return unauthorized();
  }

  const { parentMessageData } = await readBody<{
    parentMessageData: Doc<"messages">;
  }>(req);

  if (!parentMessageData?._id) {
    return forbidden();
  }

  // Only returns the message if the caller can see its channel or DM
  const parentMessage = await fetchQuery(
    api.messages.getMessageById,
    { messageId: parentMessageData._id },
    { token: auth.token }
  ).catch(() => null);

  if (!parentMessage) {
    return forbidden();
  }

  return authorizeRoom(auth.user, "parentMessage" + String(parentMessage._id));
}
