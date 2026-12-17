import { Hono } from "hono";
import { asc, count, desc, eq } from "drizzle-orm";
import { SYSTEM_NAME } from "../../config";
import {
  db,
  gameEvents,
  gamePlayers,
  games,
  operators,
  roles,
  users,
} from "../../database";
import { NotFoundError } from "../../errors";
import {
  requireAdmin,
  requireAuth,
  type AuthVariables,
} from "../../middlewares/auth";
import { successResponse } from "../../utils/response";
import { roomCleanup } from "../rooms/rooms.cleanup";
import { RoomsRepository } from "../rooms/rooms.repository";
import { RoomsService } from "../rooms/rooms.service";

export const adminRoutes = new Hono<{ Variables: Partial<AuthVariables> }>();

adminRoutes.use("*", requireAuth, requireAdmin);

// GET /admin/overview - dashboard summary stats + live rooms
adminRoutes.get("/overview", async (c) => {
  const [
    userCountRows,
    operatorCountRows,
    roleCountRows,
    matchCountRows,
    activeRooms,
  ] = await Promise.all([
    db.select({ value: count() }).from(users),
    db
      .select({ value: count() })
      .from(operators)
      .where(eq(operators.isEnabled, true)),
    db.select({ value: count() }).from(roles),
    db.select({ value: count() }).from(games),
    RoomsService.listRooms({}),
  ]);

  return c.json(
    successResponse("Admin overview retrieved", {
      counts: {
        users: userCountRows[0]?.value ?? 0,
        operators: operatorCountRows[0]?.value ?? 0,
        roles: roleCountRows[0]?.value ?? 0,
        activeRooms: activeRooms.length,
        totalMatches: matchCountRows[0]?.value ?? 0,
      },
      rooms: activeRooms,
    }),
  );
});

// GET /admin/matches - paginated Guess Who Am I match history
adminRoutes.get("/matches", async (c) => {
  const statusParam = (c.req.query("status") || "all").toLowerCase();
  const search = (c.req.query("search") || "").trim().toLowerCase();
  const limit = Math.min(
    Math.max(Number.parseInt(c.req.query("limit") || "25", 10) || 25, 1),
    100,
  );
  const offset = Math.max(
    Number.parseInt(c.req.query("offset") || "0", 10) || 0,
    0,
  );

  const whereClause =
    statusParam === "active" || statusParam === "ended"
      ? eq(games.status, statusParam)
      : undefined;

  const allMatches = await db.query.games.findMany({
    where: whereClause,
    orderBy: [desc(games.startedAt)],
    with: {
      room: true,
      players: {
        orderBy: [asc(gamePlayers.seatOrder)],
        with: {
          user: true,
          operator: true,
        },
      },
    },
  });

  const filtered = search
    ? allMatches.filter((m) => {
        const roomCode = (m.room?.code || m.roomCode || "").toLowerCase();
        const roomName = (m.room?.name || m.roomName || "").toLowerCase();
        if (
          m.id.toLowerCase().includes(search) ||
          roomCode.includes(search) ||
          roomName.includes(search)
        ) {
          return true;
        }
        return m.players.some(
          (p) =>
            p.user.username.toLowerCase().includes(search) ||
            (p.user.globalName?.toLowerCase().includes(search) ?? false) ||
            p.operator.name.toLowerCase().includes(search),
        );
      })
    : allMatches;

  const total = filtered.length;
  const page = filtered.slice(offset, offset + limit).map((m) => {
    const solvedCount = m.players.filter((p) => p.guessedAt !== null).length;
    const eliminatedCount = m.players.filter(
      (p) => p.eliminatedAt !== null,
    ).length;

    return {
      id: m.id,
      roomId: m.roomId,
      roomCode: m.room?.code || m.roomCode || null,
      roomName: m.room?.name || m.roomName || null,
      roomStillOpen: Boolean(m.room),
      status: m.status,
      turnNumber: m.turnNumber,
      startedAt: m.startedAt.toISOString(),
      endedAt: m.endedAt ? m.endedAt.toISOString() : null,
      playerCount: m.players.length,
      solvedCount,
      eliminatedCount,
      players: m.players.map((p) => ({
        userId: p.userId,
        username: p.user.username,
        globalName: p.user.globalName,
        avatar: p.user.avatar,
        seatOrder: p.seatOrder,
        livesRemaining: p.livesRemaining,
        guessedAt: p.guessedAt ? p.guessedAt.toISOString() : null,
        eliminatedAt: p.eliminatedAt ? p.eliminatedAt.toISOString() : null,
        operator: {
          id: p.operator.id,
          name: p.operator.name,
          slug: p.operator.slug,
          rarity: p.operator.rarity,
          operatorClass: p.operator.operatorClass,
          imageUrl: p.operator.imageUrl,
        },
      })),
    };
  });

  return c.json(
    successResponse("Match history retrieved", {
      total,
      limit,
      offset,
      matches: page,
    }),
  );
});

// GET /admin/matches/:id - full match detail + event/chat transcript
adminRoutes.get("/matches/:id", async (c) => {
  const matchId = c.req.param("id").trim();

  const match = await db.query.games.findFirst({
    where: eq(games.id, matchId),
    with: {
      room: true,
      players: {
        orderBy: [asc(gamePlayers.seatOrder)],
        with: {
          user: true,
          operator: true,
        },
      },
      events: {
        orderBy: [asc(gameEvents.createdAt)],
        with: {
          user: true,
        },
      },
    },
  });

  if (!match) {
    throw new NotFoundError("Match not found");
  }

  return c.json(
    successResponse("Match detail retrieved", {
      id: match.id,
      roomId: match.roomId,
      roomCode: match.room?.code || match.roomCode || null,
      roomName: match.room?.name || match.roomName || null,
      roomStillOpen: Boolean(match.room),
      status: match.status,
      turnNumber: match.turnNumber,
      startedAt: match.startedAt.toISOString(),
      endedAt: match.endedAt ? match.endedAt.toISOString() : null,
      players: match.players.map((p) => ({
        userId: p.userId,
        username: p.user.username,
        globalName: p.user.globalName,
        avatar: p.user.avatar,
        seatOrder: p.seatOrder,
        livesRemaining: p.livesRemaining,
        guessedAt: p.guessedAt ? p.guessedAt.toISOString() : null,
        eliminatedAt: p.eliminatedAt ? p.eliminatedAt.toISOString() : null,
        operator: {
          id: p.operator.id,
          name: p.operator.name,
          slug: p.operator.slug,
          rarity: p.operator.rarity,
          operatorClass: p.operator.operatorClass,
          branch: p.operator.branch,
          imageUrl: p.operator.imageUrl,
        },
      })),
      events: match.events.map((ev) => ({
        id: ev.id,
        eventType: ev.eventType,
        userId: ev.userId,
        username:
          ev.user?.globalName ||
          ev.user?.username ||
          (typeof ev.payloadJson?.username === "string"
            ? ev.payloadJson.username
            : SYSTEM_NAME),
        text:
          typeof ev.payloadJson?.text === "string"
            ? ev.payloadJson.text
            : JSON.stringify(ev.payloadJson),
        payload: ev.payloadJson,
        createdAt: ev.createdAt.toISOString(),
      })),
    }),
  );
});

// DELETE /admin/rooms/:id - force-close an active room
adminRoutes.delete("/rooms/:id", async (c) => {
  const roomId = c.req.param("id").trim();
  const room = await RoomsRepository.findById(roomId);
  if (!room) {
    throw new NotFoundError("Room not found");
  }

  await roomCleanup.purgeRoom(room.id, "closed by administrator");
  return c.json(
    successResponse("Room closed successfully", {
      id: room.id,
      code: room.code,
    }),
  );
});
