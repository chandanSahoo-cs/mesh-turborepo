// For friend-message typing indicators
import {
  authorizeRoom,
  forbidden,
  getAuthenticatedUser,
  readBody,
  unauthorized,
} from "@/lib/liveblocksAuth";
import { Doc } from "../../../../convex/_generated/dataModel";

export async function POST(req: Request) {
  const auth = await getAuthenticatedUser();

  if (!auth) {
    return unauthorized();
  }

  const { otherUserData } = await readBody<{ otherUserData: Doc<"users"> }>(
    req
  );

  if (!otherUserData?._id || otherUserData._id === auth.user._id) {
    return forbidden();
  }

  // The room always contains the caller's own id, so a user can only join
  // rooms for conversations they're part of.
  const [u1, u2] = [auth.user._id, otherUserData._id].sort();

  return authorizeRoom(auth.user, "friendMessage" + String(u1) + String(u2));
}
