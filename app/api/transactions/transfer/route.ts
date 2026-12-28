import type { PoolClient } from "pg"
import { getPool } from "@/lib/pool"
import { requireAuth, requireSpaceAccess, errorResponse } from "@/lib/api-utils"
import { sseManager } from "@/lib/sse-manager"

function nonEmptyString(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

export async function POST(request: Request) {
  let client: PoolClient | null = null
  try {
    const userId = await requireAuth(request)
    let body: Record<string, unknown>
    try {
      const parsed: unknown = await request.json()
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return Response.json({ error: "Invalid JSON" }, { status: 400 })
      }
      body = parsed as Record<string, unknown>
    } catch {
      return Response.json({ error: "Invalid JSON" }, { status: 400 })
    }

    const spaceId = nonEmptyString(body.spaceId)
    const pairId = nonEmptyString(body.pairId)
    const outId = nonEmptyString(body.outId)
    const inId = nonEmptyString(body.inId)
    const fromAccountId = nonEmptyString(body.fromAccountId)
    const toAccountId = nonEmptyString(body.toAccountId)

    if (!spaceId || !pairId || !outId || !inId || !fromAccountId || !toAccountId) {
      return Response.json({ error: "Missing required transfer fields" }, { status: 400 })
    }
    if (outId === inId) {
      return Response.json({ error: "Transfer leg IDs must be different" }, { status: 400 })
    }
    if (fromAccountId === toAccountId) {
      return Response.json({ error: "Source and target accounts must be different" }, { status: 400 })
    }

    const amount = Number(body.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      return Response.json({ error: "amount must be a positive number" }, { status: 400 })
    }

    const outNote = typeof body.outNote === "string" ? body.outNote : null
    const inNote = typeof body.inNote === "string" ? body.inNote : null
    const nowIso = new Date().toISOString()
    const loggedAt = typeof body.loggedAt === "string" && body.loggedAt ? body.loggedAt : nowIso
    const createdAt = typeof body.createdAt === "string" && body.createdAt ? body.createdAt : nowIso

    await requireSpaceAccess(userId, spaceId)

    client = await getPool().connect()
    await client.query("BEGIN")

    const accCheck = await client.query(
      `SELECT id FROM public.accounts WHERE id = ANY($1::uuid[]) AND space_id = $2 ORDER BY id FOR UPDATE`,
      [[fromAccountId, toAccountId], spaceId]
    )
    if (accCheck.rows.length !== 2) {
      await client.query("ROLLBACK")
      return Response.json({ error: "Source or target account not found in space" }, { status: 400 })
    }

    const outRes = await client.query(
      `INSERT INTO "transactions" ("id", "space_id", "created_by", "account_id", "amount", "type", "note", "transfer_pair_id", "transfer_direction", "logged_at", "created_at")
       VALUES ($1, $2, $3, $4, $5, 'transfer', $6, $7, 'out', $8, $9)
       ON CONFLICT (id) DO NOTHING RETURNING id`,
      [outId, spaceId, userId, fromAccountId, amount, outNote, pairId, loggedAt, createdAt]
    )

    const inRes = await client.query(
      `INSERT INTO "transactions" ("id", "space_id", "created_by", "account_id", "amount", "type", "note", "transfer_pair_id", "transfer_direction", "logged_at", "created_at")
       VALUES ($1, $2, $3, $4, $5, 'transfer', $6, $7, 'in', $8, $9)
       ON CONFLICT (id) DO NOTHING RETURNING id`,
      [inId, spaceId, userId, toAccountId, amount, inNote, pairId, loggedAt, createdAt]
    )

    if ((outRes.rowCount ?? 0) > 0) {
      await client.query(
        `UPDATE public.accounts SET balance = balance - $1::numeric WHERE id = $2 AND space_id = $3`,
        [amount, fromAccountId, spaceId]
      )
    }

    if ((inRes.rowCount ?? 0) > 0) {
      await client.query(
        `UPDATE public.accounts SET balance = balance + $1::numeric WHERE id = $2 AND space_id = $3`,
        [amount, toAccountId, spaceId]
      )
    }

    await client.query("COMMIT")
    const senderClientId = request.headers.get("x-client-id") || undefined
    sseManager.broadcast(
      "sync",
      { tables: ["transactions", "accounts"], spaceId },
      { spaceId, excludeClientId: senderClientId }
    )
    return Response.json({ ok: true, pairId, outId, inId })
  } catch (err) {
    if (client) await client.query("ROLLBACK").catch(() => {})
    return errorResponse(err)
  } finally {
    client?.release()
  }
}
