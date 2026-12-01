import { Doc, Id } from "../../convex/_generated/dataModel";
import { MutationCtx, QueryCtx } from "../../convex/_generated/server";

type Ctx = QueryCtx | MutationCtx;

// Friend requests are stored with the two user ids sorted, so there is at most
// one row per pair of users.
export const getFriendship = async (
  ctx: Ctx,
  userA: Id<"users">,
  userB: Id<"users">,
): Promise<Doc<"friendRequests"> | null> => {
  const [userOne, userTwo] = [userA, userB].sort();

  return ctx.db
    .query("friendRequests")
    .withIndex("byUserOneAndUserTwo", (q) =>
      q.eq("userOne", userOne).eq("userTwo", userTwo),
    )
    .unique();
};

export const areFriends = async (
  ctx: Ctx,
  userA: Id<"users">,
  userB: Id<"users">,
) => (await getFriendship(ctx, userA, userB))?.status === "accepted";

export const isBlocked = async (
  ctx: Ctx,
  userA: Id<"users">,
  userB: Id<"users">,
) => (await getFriendship(ctx, userA, userB))?.status === "blocked";

// Returns the conversation only if the user takes part in it.
export const getConversationForParticipant = async (
  ctx: Ctx,
  userId: Id<"users">,
  conversationId: Id<"friendConversations">,
) => {
  const conversation = await ctx.db.get(conversationId);

  if (
    !conversation ||
    (conversation.user1Id !== userId && conversation.user2Id !== userId)
  ) {
    return null;
  }

  return conversation;
};

export const otherParticipant = (
  conversation: Doc<"friendConversations">,
  userId: Id<"users">,
) =>
  conversation.user1Id === userId ? conversation.user2Id : conversation.user1Id;

// Resolves the conversation a friend message (or a reply to one) belongs to,
// and checks the user takes part in it.
export const resolveFriendMessageScope = async (
  ctx: Ctx,
  userId: Id<"users">,
  {
    friendConversationId,
    parentMessageId,
  }: {
    friendConversationId?: Id<"friendConversations">;
    parentMessageId?: Id<"friendMessages">;
  },
) => {
  const parent = parentMessageId ? await ctx.db.get(parentMessageId) : null;

  if (parentMessageId && !parent) {
    return null;
  }

  const conversationId = friendConversationId ?? parent?.friendConversationId;

  if (!conversationId) {
    return null;
  }

  if (parent && parent.friendConversationId !== conversationId) {
    return null;
  }

  const conversation = await getConversationForParticipant(
    ctx,
    userId,
    conversationId,
  );

  if (!conversation) {
    return null;
  }

  return { conversation, conversationId };
};
