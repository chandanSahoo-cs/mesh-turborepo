import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { Liveblocks } from "@liveblocks/node";
import { fetchQuery } from "convex/nextjs";
import { api } from "../../convex/_generated/api";
import { Doc } from "../../convex/_generated/dataModel";

const liveblocks = new Liveblocks({
  secret: process.env.LIVEBLOCKS_SECRET_KEY!,
});

// Resolves the signed-in user from the Convex auth cookie. Liveblocks routes
// must never trust user data sent in the request body.
export const getAuthenticatedUser = async () => {
  const token = await convexAuthNextjsToken();

  if (!token) {
    return null;
  }

  const user = await fetchQuery(api.users.currentUser, {}, { token }).catch(
    () => null
  );

  return user ? { user, token } : null;
};

export const unauthorized = () =>
  new Response("Unauthorized", { status: 401 });

export const forbidden = () => new Response("Forbidden", { status: 403 });

// Grants the user access to a single room
export const authorizeRoom = async (user: Doc<"users">, room: string) => {
  const session = liveblocks.prepareSession(user._id, {
    userInfo: {
      name: user.name,
      email: user.email,
      image: user.image,
      effectiveStatus: user.effectiveStatus,
      manualStatus: user.manualStatus,
    },
  });

  session.allow(room, session.FULL_ACCESS);

  const { body, status } = await session.authorize();
  return new Response(body, { status });
};

// Reads the JSON body, tolerating an empty or malformed one
export const readBody = async <T>(req: Request): Promise<Partial<T>> => {
  try {
    return (await req.json()) ?? {};
  } catch {
    return {};
  }
};
