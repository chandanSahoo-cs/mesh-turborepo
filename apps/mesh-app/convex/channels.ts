import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { checkPermission } from "../src/lib/permissions";
import { deleteMessagesWithData } from "./messages";
import { mutation, query } from "./_generated/server";

/*
- Check for auth user
- Check if the member belongs to this server
- Fetch channels and return
*/
export const getChannels = query({
  args: {
    serverId: v.id("servers"),
  },
  handler: async (ctx, { serverId }) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      return [];
    }

    const member = await ctx.db
      .query("serverMembers")
      .withIndex("uniqueMembership", (q) =>
        q.eq("userId", userId).eq("serverId", serverId),
      )
      .unique();

    if (!member) {
      return [];
    }

    const canView = await checkPermission({
      ctx,
      serverMemberId: member._id,
      permission: "VIEW_CHANNELS",
    });

    if (!canView) {
      return [];
    }

    const channels = await ctx.db
      .query("channels")
      .withIndex("byServerId", (q) => q.eq("serverId", serverId))
      .collect();

    return channels;
  },
});

/*
- Check for auth user
- Check for server member
- Check if the user is permitted to perform the action
- Check for valid name
- Create channel
*/
export const createChannel = mutation({
  args: {
    serverId: v.id("servers"),
    name: v.string(),
    type: v.union(v.literal("category"), v.literal("text"), v.literal("voice")),
    categoryId: v.optional(v.id("channels")),
  },
  handler: async (ctx, { serverId, name, type, categoryId }) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      throw new ConvexError("User unauthorized");
    }

    const member = await ctx.db
      .query("serverMembers")
      .withIndex("uniqueMembership", (q) =>
        q.eq("userId", userId).eq("serverId", serverId),
      )
      .unique();

    if (!member) {
      throw new ConvexError("User is not a server member");
    }

    const isPermitted = await checkPermission({
      ctx,
      serverMemberId: member._id,
      permission: type === "category" ? "MANAGE_CATEGORIES" : "MANAGE_CHANNELS",
    });

    if (!isPermitted) {
      throw new ConvexError(
        type === "category"
          ? "User is not allowed to create categories"
          : "User is not allowed to create new channels",
      );
    }

    const trimmedName = name.trim();

    if (!trimmedName) {
      throw new ConvexError("Channel name can't be empty");
    }

    // Categories are top level; channels must live inside a category, since
    // the sidebar only shows channels under their category.
    if (type === "category" && categoryId) {
      throw new ConvexError("Categories can't be nested");
    }

    if (type !== "category" && !categoryId) {
      throw new ConvexError("Channels must belong to a category");
    }

    if (categoryId) {
      const category = await ctx.db.get(categoryId);

      if (
        !category ||
        category.serverId !== serverId ||
        category.type !== "category"
      ) {
        throw new ConvexError("Category not found");
      }
    }

    const parsedName = trimmedName.replace(/\s+/g, "-").toLowerCase();

    const newChannelId = await ctx.db.insert("channels", {
      name: parsedName,
      type: type,
      serverId: serverId,
      parentId: categoryId,
    });

    return newChannelId;
  },
});

export const getChannelById = query({
  args: {
    channelId: v.id("channels"),
  },
  handler: async (ctx, { channelId }) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      return null;
    }

    const channel = await ctx.db.get(channelId);

    if (!channel) {
      return null;
    }

    const member = await ctx.db
      .query("serverMembers")
      .withIndex("uniqueMembership", (q) =>
        q.eq("userId", userId).eq("serverId", channel?.serverId),
      )
      .unique();

    if (!member) {
      return null;
    }

    const canView = await checkPermission({
      ctx,
      serverMemberId: member._id,
      permission: "VIEW_CHANNELS",
    });

    if (!canView) {
      return null;
    }

    return channel;
  },
});

/*
- Check for auth user
- Check for server member
- Check if the user is permitted to perform the action
- Check for valid name
- Create rename channel
*/
export const renameChannel = mutation({
  args: {
    channelId: v.id("channels"),
    name: v.string(),
  },
  handler: async (ctx, { channelId, name }) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      throw new ConvexError("User unauthorized");
    }

    const channel = await ctx.db.get(channelId);

    if (!channel) {
      throw new ConvexError("Channel not found");
    }

    const member = await ctx.db
      .query("serverMembers")
      .withIndex("uniqueMembership", (q) =>
        q.eq("userId", userId).eq("serverId", channel?.serverId),
      )
      .unique();

    if (!member) {
      throw new ConvexError("User is not a server member");
    }

    const isPermitted = await checkPermission({
      ctx,
      serverMemberId: member._id,
      permission:
        channel.type === "category" ? "MANAGE_CATEGORIES" : "MANAGE_CHANNELS",
    });

    if (!isPermitted) {
      throw new ConvexError("User is not allowed to rename this channel");
    }

    const trimmedName = name.trim();

    if (!trimmedName) {
      throw new ConvexError("Channel name can't be empty");
    }

    const parsedName = trimmedName.replace(/\s+/g, "-").toLowerCase();

    await ctx.db.patch(channelId, {
      name: parsedName,
    });

    return channelId;
  },
});

/*
- Check for auth user
- Check for server member
- Check if the user is permitted to perform the action
- Delete all the messages belonging to that channel
- Delete the channel
- Create rename channel
*/
export const removeChannel = mutation({
  args: {
    channelId: v.id("channels"),
  },
  handler: async (ctx, { channelId }) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      throw new ConvexError("User unauthorized");
    }

    const channel = await ctx.db.get(channelId);

    if (!channel) {
      throw new ConvexError("Channel not found");
    }

    const member = await ctx.db
      .query("serverMembers")
      .withIndex("uniqueMembership", (q) =>
        q.eq("userId", userId).eq("serverId", channel?.serverId),
      )
      .unique();

    if (!member) {
      throw new ConvexError("User is not a server member");
    }

    const isPermitted = await checkPermission({
      ctx,
      serverMemberId: member._id,
      permission:
        channel.type === "category" ? "MANAGE_CATEGORIES" : "MANAGE_CHANNELS",
    });

    if (!isPermitted) {
      throw new ConvexError("User is not allowed to delete this channel");
    }

    // Deleting a category also deletes the channels inside it
    const children =
      channel.type === "category"
        ? await ctx.db
            .query("channels")
            .withIndex("byServerAndParentId", (q) =>
              q.eq("serverId", channel.serverId).eq("parentId", channelId),
            )
            .collect()
        : [];

    for (const toDelete of [...children, channel]) {
      const messages = await ctx.db
        .query("messages")
        .withIndex("byChannelId", (q) => q.eq("channelId", toDelete._id))
        .collect();

      await deleteMessagesWithData(ctx, messages);
      await ctx.db.delete(toDelete._id);
    }

    return channelId;
  },
});
