// For server-channel typing indicators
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

  const { channelData } = await readBody<{ channelData: Doc<"channels"> }>(req);

  if (!channelData?._id) {
    return forbidden();
  }

  // Only returns the channel to members who can view channels
  const channel = await fetchQuery(
    api.channels.getChannelById,
    { channelId: channelData._id },
    { token: auth.token }
  ).catch(() => null);

  if (!channel) {
    return forbidden();
  }

  return authorizeRoom(auth.user, String(channel._id));
}
