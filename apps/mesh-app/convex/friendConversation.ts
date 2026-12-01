import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { getFriendship } from "../src/lib/friends";
import { mutation } from "./_generated/server";


/*
- Check for auth user
- Check if the other user exists
- sort(userids) // so that there is no duplicates
- check for existing converstion
- If there is no previous conversation, create new one
*/
export const createOrGetFriendConversation = mutation({
  args: {
    userId: v.id("users"), // person with whom the user to want to have a conversation
  },
  handler: async (ctx, { userId}) => {
    const currentUserId = await getAuthUserId(ctx);

    if (!currentUserId) {
      throw new ConvexError("Unauthorized User");
    }

    const currentUser = await ctx.db.get(currentUserId);

    const otherUser = await ctx.db.get(userId);

    if (!currentUser || !otherUser) {
      throw new ConvexError("User not found");
    }

    if (currentUser._id === otherUser._id) {
      throw new ConvexError("You can't start a conversation with yourself");
    }

    // Blocked users can't open the conversation; new conversations need an
    // accepted friendship, while existing ones stay readable after unfriending.
    const friendship = await getFriendship(ctx, currentUser._id, otherUser._id);

    if (friendship?.status === "blocked") {
      throw new ConvexError("You can't message this user");
    }

    const [user1, user2] =
      currentUser._id < otherUser._id
        ? [currentUser, otherUser]
        : [otherUser, currentUser];

    const existingConversation = await ctx.db
      .query("friendConversations")
      .withIndex("byUser1AndByUser2", (q) =>
        q.eq("user1Id", user1._id).eq("user2Id", user2._id)
      )
      .unique();

    if (existingConversation) {
      return existingConversation;
    }

    if (friendship?.status !== "accepted") {
      throw new ConvexError("You can only message your friends");
    }

    const conversationId = await ctx.db.insert("friendConversations", {
      user1Id: user1._id,
      user2Id: user2._id,
    });

    const newConverstaion = await ctx.db.get(conversationId);

    if (!newConverstaion) {
      throw new ConvexError("Conversation not found");
    }

    return newConverstaion;
  },
});
