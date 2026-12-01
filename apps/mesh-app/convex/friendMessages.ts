import { getAuthUserId } from "@convex-dev/auth/server";
import { paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import {
  getConversationForParticipant,
  isBlocked,
  otherParticipant,
  resolveFriendMessageScope,
} from "../src/lib/friends";
import { Id } from "./_generated/dataModel";
import { mutation, MutationCtx, query, QueryCtx } from "./_generated/server";

// get the user
const populateUser = (ctx: QueryCtx, userId: Id<"users">) => {
  return ctx.db.get(userId);
};

// to get thread info
const populateThread = async (
  ctx: QueryCtx,
  friendMessageId: Id<"friendMessages">
) => {
  const friendMessages = await ctx.db
    .query("friendMessages")
    .withIndex("byParentMessageId", (q) => q.eq("parentMessageId", friendMessageId))
    .collect();

  if (friendMessages.length === 0) {
    return {
      count: 0,
      image: undefined,
      timeStamp: 0,
      name: "",
    };
  }

  const lastMessage = friendMessages[friendMessages.length - 1];

  const lastMessageUser = await populateUser(ctx, lastMessage.userId);

  return {
    count: friendMessages.length,
    image: lastMessageUser?.image,
    timeStamp: lastMessage._creationTime,
    name: lastMessageUser?.name,
  };
};

// get reaction for the message
const populateReactions = (ctx: QueryCtx, friendMessageId: Id<"friendMessages">) => {
  return ctx.db
    .query("friendReactions")
    .withIndex("byMessageId", (q) => q.eq("friendMessageId", friendMessageId))
    .collect();
};


// Deletes a friend message together with its reactions and uploaded image
export const deleteFriendMessageWithData = async (
  ctx: MutationCtx,
  friendMessageId: Id<"friendMessages">,
  image?: Id<"_storage">
) => {
  const friendReactions = await ctx.db
    .query("friendReactions")
    .withIndex("byMessageId", (q) => q.eq("friendMessageId", friendMessageId))
    .collect();

  await Promise.all(friendReactions.map((reaction) => ctx.db.delete(reaction._id)));

  if (image) {
    await ctx.storage.delete(image);
  }

  await ctx.db.delete(friendMessageId);
};

/*
- Check for auth user
- Check for reply
- Fetch messages
- Populate it with reaction and thread
*/
export const getFriendMessages = query({
  args: {
    friendConversationId: v.optional(v.id("friendConversations")),
    parentMessageId: v.optional(v.id("friendMessages")),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { friendConversationId, parentMessageId, paginationOpts }) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      throw new ConvexError("Unauthorized user");
    }

    const scope = await resolveFriendMessageScope(ctx, userId, {
      friendConversationId,
      parentMessageId,
    });

    if (!scope) {
      return { page: [], isDone: true, continueCursor: "" };
    }

    const results = await ctx.db
      .query("friendMessages")
      .withIndex("byParentMessageIdAndConversationId", (q) =>
        q
          .eq("parentMessageId", parentMessageId)
          .eq("friendConversationId", scope.conversationId)
      )
      .order("desc")
      .paginate(paginationOpts);

    return {
      ...results,
      page: (
        await Promise.all(
          results.page.map(async (message) => {
            const user = await populateUser(ctx, message.userId);

            if (!user) {
              return null;
            }

            const friendReactions = await populateReactions(ctx, message._id);
            const thread = await populateThread(ctx, message._id);
            const image = message.image
              ? await ctx.storage.getUrl(message.image)
              : undefined;

            return {
              ...message,
              image,
              user,
              friendReactions: friendReactions,
              threadCount: thread.count,
              threadImage: thread.image,
              threadTimestamp: thread.timeStamp,
              threadName: thread.name,
            };
          })
        )
      ).filter(
        (message): message is NonNullable<typeof message> => message !== null
      ),
    };
  },
});

/*
- Check for auth user
- Check for message body or any image
- Check if it is a top level message or a reply
- Create message
*/
export const createFriendMessage = mutation({
  args: {
    body: v.optional(v.string()),
    image: v.optional(v.id("_storage")),
    friendConversationId: v.optional(v.id("friendConversations")),
    parentMessageId: v.optional(v.id("friendMessages")),
  },
  handler: async (ctx, { body, image, parentMessageId, friendConversationId }) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      throw new Error("Unauthorized user");
    }

    if (!image && !body) {
      throw new ConvexError("Message is empty");
    }

    // Works for both top-level messages and replies
    const scope = await resolveFriendMessageScope(ctx, userId, {
      friendConversationId,
      parentMessageId,
    });

    if (!scope) {
      throw new ConvexError("You're not part of this conversation");
    }

    const otherUserId = otherParticipant(scope.conversation, userId);

    if (await isBlocked(ctx, userId, otherUserId)) {
      throw new ConvexError("You can't message this user");
    }

    const friendMessageId = await ctx.db.insert("friendMessages", {
      image,
      body,
      parentMessageId,
      friendConversationId: scope.conversationId,
      userId: userId,
    });

    return friendMessageId;
  },
});

/*
- Check for auth user
- Check if the message exists
- Check for the user who actually sent the message
- Update the message
*/
export const updateFriendMessage = mutation({
  args: {
    friendMessageId: v.id("friendMessages"),
    body: v.string(),
  },
  handler: async (ctx, { friendMessageId, body }) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      throw new ConvexError("Unauthorized user");
    }

    const message = await ctx.db.get(friendMessageId);

    if (!message) {
      throw new Error("Message not found");
    }

    if (message.userId !== userId) {
      throw new ConvexError("This message doesn't belong to you");
    }

    await ctx.db.patch(friendMessageId, {
      body: body,
      updatedAt: Date.now(),
    });

    return friendMessageId;
  },
});

/*
- Check for auth user
- Check if the message exists
- Check for the user who actually sent the message
- Delete reactions for this message
- Delete the message
*/
export const deleteFriendMessage = mutation({
  args: {
    friendMessageId: v.id("friendMessages"),
  },
  handler: async (ctx, { friendMessageId }) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      throw new ConvexError("Unauthorized user");
    }

    const message = await ctx.db.get(friendMessageId);

    if (!message) {
      throw new Error("Message not found");
    }

    if (message.userId !== userId) {
      throw new ConvexError("This message doesn't belong to you");
    }

    // Delete the thread replies along with the message itself
    const replies = await ctx.db
      .query("friendMessages")
      .withIndex("byParentMessageId", (q) =>
        q.eq("parentMessageId", friendMessageId)
      )
      .collect();

    for (const toDelete of [...replies, message]) {
      await deleteFriendMessageWithData(ctx, toDelete._id, toDelete.image);
    }

    return friendMessageId;
  },
});

/*
- Check for auth user
- Check if the message exists
- Check for the user who actually sent the message
- Fetch reactions for this message
- If any image, fetch the image
*/
export const getFriendMessageById = query({
  args: {
    friendMessageId: v.id("friendMessages"),
  },
  handler: async (ctx, { friendMessageId }) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      return null;
    }

    const message = await ctx.db.get(friendMessageId);

    if (!message || !message.friendConversationId) {
      return null;
    }

    const conversation = await getConversationForParticipant(
      ctx,
      userId,
      message.friendConversationId
    );

    if (!conversation) {
      return null;
    }

    // user who actually wrote the message

    const user = await populateUser(ctx, message.userId);

    if (!user) {
      return null;
    }

    const friendReactions = await populateReactions(ctx, message._id);

    const messageImage = message.image
      ? await ctx.storage.getUrl(message.image)
      : undefined;

    return {
      ...message,
      image: messageImage,
      user,
      friendReactions,
    };
  },
});
