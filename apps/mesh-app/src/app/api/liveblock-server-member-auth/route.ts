// For server-dm typing indicators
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

  const { otherUserData, serverData } = await readBody<{
    otherUserData: Doc<"users">;
    serverData: Doc<"servers">;
  }>(req);

  if (!otherUserData?._id || !serverData?._id) {
    return forbidden();
  }

  const isMember = await fetchQuery(
    api.servers.checkMembership,
    { serverId: serverData._id },
    { token: auth.token }
  ).catch(() => false);

  if (!isMember) {
    return new Response("User not a member of server", { status: 403 });
  }

  // The room always contains the caller's own id
  const [id1, id2] = [auth.user._id, otherUserData._id].sort();

  return authorizeRoom(
    auth.user,
    String(serverData._id) + String(id1) + String(id2)
  );
}
