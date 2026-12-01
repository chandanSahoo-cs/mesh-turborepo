import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const currentUser = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return null;
    }

    return await ctx.db.get(userId);
  },
});

export const userDetailsById = query({
  args: {
    userId: v.id("users"),
  },
  handler: async (ctx, { userId }) => {
    const currentUserId = await getAuthUserId(ctx);

    if (!currentUserId) {
      throw new ConvexError("User unauthorized");
    }

    const user = await ctx.db.get(userId);

    if (!user) {
      throw new ConvexError("User not found");
    }

    return {
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      image: user.image,
      lastSeen: user.lastSeen,
      manualStatus: user.manualStatus,
      effectiveStatus: user.effectiveStatus,
      isAnonymous: user.isAnonymous,
      _creationTime: user._creationTime,
    };
  },
});

export const updateManualStatus = mutation({
  args: {
    status: v.union(
      v.literal("online"),
      v.literal("idle"),
      v.literal("dnd"),
      v.literal("offline")
    ),
  },
  handler: async (ctx, { status }) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      throw new ConvexError("Unauthorized User");
    }

    await ctx.db.patch(userId, {
      lastSeen: Date.now(),
      manualStatus: status,
      effectiveStatus: status,
    });

    return userId;
  },
});

export const updateEffectiveStatus = mutation({
  args: {
    userId: v.id("users"),

    status: v.union(
      v.literal("online"),
      v.literal("idle"),
      v.literal("dnd"),
      v.literal("offline")
    ),
  },
  handler: async (ctx, { status, userId }) => {
    if (!userId) {
      throw new ConvexError("Unauthorized User");
    }

    const user = await ctx.db.get(userId);

    if (!user) {
      throw new ConvexError("User not found");
    }

    await ctx.db.patch(userId, {
      lastSeen: Date.now(),
      effectiveStatus:
        status === "offline" ? status : user.manualStatus || "online",
    });

    return userId;
  },
});

export const updateName = mutation({
  args: {
    name: v.string(),
  },
  handler: async (ctx, { name }) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      throw new ConvexError("Unauthorized User");
    }

    const trimmedName = name.trim();

    if (trimmedName.length < 1 || trimmedName.length > 32) {
      throw new ConvexError("Name must be between 1 and 32 characters");
    }

    await ctx.db.patch(userId, { name: trimmedName });

    return userId;
  },
});

// Current display names for a few users, e.g. who's typing. Liveblocks only
// knows the name from when the user connected, so the UI reads it from here.
export const getNamesByIds = query({
  args: {
    userIds: v.array(v.id("users")),
  },
  handler: async (ctx, { userIds }) => {
    const currentUserId = await getAuthUserId(ctx);

    if (!currentUserId) {
      return {};
    }

    const users = await Promise.all(
      userIds.slice(0, 10).map((userId) => ctx.db.get(userId))
    );

    const names: Record<string, string | undefined> = {};
    for (const user of users) {
      if (user) names[user._id] = user.name;
    }

    return names;
  },
});
