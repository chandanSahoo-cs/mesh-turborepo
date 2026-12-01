import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { resolveMessageScope } from "./messages";
import { mutation } from "./_generated/server";

export const toggleReaction = mutation({
  args: {
    messageId: v.id("messages"),
    value: v.string(),
  },
  handler: async (ctx, { messageId, value }) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      throw new ConvexError("Unauthorized user");
    }

    const message = await ctx.db.get(messageId);

    if (!message) {
      throw new Error("Message not found");
    }
    // Same access rules as reading the message
    const scope = await resolveMessageScope(ctx, userId, {
      channelId: message.channelId,
      conversationId: message.conversationId,
    });

    if (!scope) {
      throw new ConvexError("You can't react to this message");
    }

    const memeber = scope.member;

    const existingMessageReactionFromUser = await ctx.db
      .query("reactions")
      .withIndex("byMemberIdAndbyMessageIdAndbyValue", (q) =>
        q
          .eq("serverMemberId", memeber._id)
          .eq("messageId", messageId)
          .eq("value", value)
      )
      .unique();


    if (existingMessageReactionFromUser) {
      await ctx.db.delete(existingMessageReactionFromUser._id);
      return existingMessageReactionFromUser._id;
    }
    const reactionId = await ctx.db.insert("reactions", {
      serverId: message.serverId,
      serverMemberId: memeber._id,
      messageId,
      value,
    });

    return reactionId;
  },
});
