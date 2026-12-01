import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { checkMember } from "../src/lib/checkMember";
import { isBlocked } from "../src/lib/friends";
import { checkPermission } from "../src/lib/permissions";
import { query } from "./_generated/server";

/*
- Check for auth user
- Server calls: channel must be a voice channel and the caller needs CONNECT_VOICE
- DM calls: the caller can't be blocked by (or have blocked) the other user
Returns the LiveKit room name the caller may join, or null.
*/
export const getVoiceRoomAccess = query({
  args: {
    type: v.union(v.literal("server"), v.literal("dm")),
    serverId: v.optional(v.id("servers")),
    channelId: v.optional(v.id("channels")),
    friendId: v.optional(v.id("users")),
  },
  handler: async (ctx, { type, serverId, channelId, friendId }) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      return null;
    }

    const user = await ctx.db.get(userId);

    if (!user) {
      return null;
    }

    if (type === "server") {
      if (!serverId || !channelId) return null;

      const channel = await ctx.db.get(channelId);

      if (!channel || channel.serverId !== serverId || channel.type !== "voice") {
        return null;
      }

      const member = await checkMember({ ctx, serverId, userId });

      if (!member) return null;

      const canConnect = await checkPermission({
        ctx,
        serverMemberId: member._id,
        permission: "CONNECT_VOICE",
      });

      if (!canConnect) return null;

      return { room: "server" + String(serverId) + String(channelId), user };
    }

    if (!friendId || friendId === userId) return null;

    const friend = await ctx.db.get(friendId);

    if (!friend || (await isBlocked(ctx, userId, friendId))) {
      return null;
    }

    const [u1, u2] = [friendId, userId].sort();

    return { room: "dm" + String(u1) + String(u2), user };
  },
});
