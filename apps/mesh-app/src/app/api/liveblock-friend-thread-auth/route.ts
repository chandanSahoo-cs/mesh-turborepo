// For friend thread typing indicators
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
    parentMessageData: Doc<"friendMessages">;
  }>(req);

  if (!parentMessageData?._id) {
    return forbidden();
  }

  // Only returns the message if the caller is part of its conversation
  const parentMessage = await fetchQuery(
    api.friendMessages.getFriendMessageById,
    { friendMessageId: parentMessageData._id },
    { token: auth.token }
  ).catch(() => null);

  if (!parentMessage) {
    return forbidden();
  }

  return authorizeRoom(
    auth.user,
    "friendThreadMessage" + String(parentMessage._id)
  );
}
