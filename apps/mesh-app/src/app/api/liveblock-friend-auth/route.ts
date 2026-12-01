// For self presence: each user may only join their own room
import {
  authorizeRoom,
  getAuthenticatedUser,
  unauthorized,
} from "@/lib/liveblocksAuth";

export async function POST() {
  const auth = await getAuthenticatedUser();

  if (!auth) {
    return unauthorized();
  }

  return authorizeRoom(auth.user, String(auth.user._id));
}
