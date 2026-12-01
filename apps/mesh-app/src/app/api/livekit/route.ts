import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import { AccessToken } from "livekit-server-sdk";
import { NextRequest, NextResponse } from "next/server";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";

// Do not cache endpoint result
export const revalidate = 0;

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const type = params.get("type");

  if (type !== "server" && type !== "dm") {
    return NextResponse.json(
      { error: 'Query parameter "type" must be "server" or "dm"' },
      { status: 400 }
    );
  }

  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const wsUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL;

  if (!apiKey || !apiSecret || !wsUrl) {
    return NextResponse.json(
      { error: "Server misconfigured" },
      { status: 500 }
    );
  }

  const token = await convexAuthNextjsToken();

  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // The room name and identity come from Convex, never from the client
  const access = await fetchQuery(
    api.voice.getVoiceRoomAccess,
    {
      type,
      serverId: (params.get("serverId") || undefined) as Id<"servers"> | undefined,
      channelId: (params.get("channelId") || undefined) as
        | Id<"channels">
        | undefined,
      friendId: (params.get("friendId") || undefined) as Id<"users"> | undefined,
    },
    { token }
  ).catch(() => null);

  if (!access) {
    return NextResponse.json(
      { error: "You're not allowed to join this call" },
      { status: 403 }
    );
  }

  const at = new AccessToken(apiKey, apiSecret, {
    identity: access.user.email ?? String(access.user._id),
    name: access.user.name,
  });
  at.addGrant({
    room: access.room,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
  });

  return NextResponse.json(
    { token: await at.toJwt() },
    { headers: { "Cache-Control": "no-store" } }
  );
}
