import type { PoolClient } from "pg"
import { getPool } from "@/lib/pool"
import { requireAuth, requireSpaceAccess, errorResponse, toSnake } from "@/lib/api-utils"
import { sseManager } from "@/lib/sse-manager"
import { getTransactionSign } from "@/lib/transaction-math"

const TABLE = "transactions"
const VALID_TRANSACTION_TYPES = new Set(["expense", "income", "transfer"])
const VALID_TRANSFER_DIRECTIONS = new Set(["in", "out"])
const UPDATE_COLUMNS = new Set([
  "account_id",
  "category_id",
  "amount",
  "type",
  "note",
  "transfer_pair_id",
  "transfer_direction",
  "logged_at",
])

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  let client: PoolClient | null = null
  try {
    const userId = await requireAuth(request)
    const { id } = await params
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

    if ("type" in body && (typeof body.type !== "string" || !VALID_TRANSACTION_TYPES.has(body.type))) {
      return Response.json({ error: "Invalid transaction type" }, { status: 400 })
    }

    let parsedAmount: number | undefined
    if ("amount" in body) {
      parsedAmount = Number(body.amount)
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        return Response.json({ error: "amount must be a positive number" }, { status: 400 })
      }
    }

    if (
      "transferDirection" in body &&
      body.transferDirection != null &&
      (typeof body.transferDirection !== "string" || !VALID_TRANSFER_DIRECTIONS.has(body.transferDirection))
    ) {
      return Response.json({ error: "Invalid transfer direction" }, { status: 400 })
    }

    const rawSnake = toSnake(TABLE, body)
    const filtered: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(rawSnake)) {
      if (UPDATE_COLUMNS.has(k) && v !== undefined) filtered[k] = v
    }
    if (parsedAmount !== undefined) filtered.amount = parsedAmount

    const cols = Object.keys(filtered)
    const vals = Object.values(filtered)

    client = await getPool().connect()
    await client.query("BEGIN")

    const existing = await client.query(
      `SELECT space_id, account_id, amount, type, transfer_direction FROM "${TABLE}" WHERE id = $1 FOR UPDATE`,
      [id]
    )
    if (existing.rows.length === 0) {
      await client.query("ROLLBACK")
      return Response.json({ error: "Not found" }, { status: 404 })
    }
    const oldRow = existing.rows[0]
    const spaceId = oldRow.space_id as string
    await requireSpaceAccess(userId, spaceId, client)

    if (cols.length === 0) {
      await client.query("ROLLBACK")
      return Response.json({ ok: true })
    }

    const newAccountId = ("accountId" in body ? body.accountId : oldRow.account_id) as string | null | undefined
    if (typeof newAccountId === "string" && newAccountId) {
      const accCheck = await client.query(
        `SELECT 1 FROM public.accounts WHERE id = $1 AND space_id = $2`,
        [newAccountId, spaceId]
      )
      if (accCheck.rows.length === 0) {
        await client.query("ROLLBACK")
        return Response.json({ error: "Account not found in space" }, { status: 400 })
      }
    }

    const setClauses = cols.map((c, i) => `"${c}" = $${i + 2}`).join(", ")
    await client.query(`UPDATE "${TABLE}" SET ${setClauses} WHERE id = $1`, [id, ...vals])

    // Reverse old balance effect
    const oldAccountId = oldRow.account_id as string | undefined
    const oldAmount = Number(oldRow.amount) || 0
    const oldType = oldRow.type as string
    const oldDirection = oldRow.transfer_direction as string | undefined
    if (oldAccountId && oldAmount > 0) {
      const oldSign = -getTransactionSign(oldType, oldDirection)
      if (oldSign !== 0) {
        await client.query(
          `UPDATE public.accounts SET balance = balance + ($1::numeric * $2::numeric) WHERE id = $3 AND space_id = $4`,
          [oldAmount, oldSign, oldAccountId, spaceId]
        )
      }
    }

    // Apply new balance effect
    const newAmount = parsedAmount !== undefined ? parsedAmount : oldAmount
    const newType = ("type" in body ? body.type : oldRow.type) as string
    const newDirection = ("transferDirection" in body ? body.transferDirection : oldRow.transfer_direction) as string | null | undefined
    if (typeof newAccountId === "string" && newAccountId && newAmount > 0) {
      const newSign = getTransactionSign(newType, newDirection)
      if (newSign !== 0) {
        await client.query(
          `UPDATE public.accounts SET balance = balance + ($1::numeric * $2::numeric) WHERE id = $3 AND space_id = $4`,
          [newAmount, newSign, newAccountId, spaceId]
        )
      }
    }

    await client.query("COMMIT")
    const senderClientId = request.headers.get("x-client-id") || undefined
    sseManager.broadcast(
      "sync",
      { tables: ["transactions", "accounts"], spaceId },
      { spaceId, excludeClientId: senderClientId }
    )
    return Response.json({ ok: true })
  } catch (err) {
    if (client) await client.query("ROLLBACK").catch(() => {})
    return errorResponse(err)
  } finally {
    client?.release()
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  let client: PoolClient | null = null
  try {
    const userId = await requireAuth(request)
    const { id } = await params

    client = await getPool().connect()
    await client.query("BEGIN")

    const existing = await client.query(
      `SELECT space_id, account_id, amount, type, transfer_direction FROM "${TABLE}" WHERE id = $1 FOR UPDATE`,
      [id]
    )
    if (existing.rows.length === 0) {
      await client.query("ROLLBACK")
      return Response.json({ error: "Not found" }, { status: 404 })
    }
    const oldRow = existing.rows[0]
    const spaceId = oldRow.space_id as string
    await requireSpaceAccess(userId, spaceId, client)

    await client.query(`DELETE FROM "${TABLE}" WHERE id = $1`, [id])

    // Reverse old balance effect
    const oldAccountId = oldRow.account_id as string | undefined
    const oldAmount = Number(oldRow.amount) || 0
    const oldType = oldRow.type as string
    const oldDirection = oldRow.transfer_direction as string | undefined
    if (oldAccountId && oldAmount > 0) {
      const oldSign = -getTransactionSign(oldType, oldDirection)
      if (oldSign !== 0) {
        await client.query(
          `UPDATE public.accounts SET balance = balance + ($1::numeric * $2::numeric) WHERE id = $3 AND space_id = $4`,
          [oldAmount, oldSign, oldAccountId, spaceId]
        )
      }
    }

    await client.query("COMMIT")
    const senderClientId = request.headers.get("x-client-id") || undefined
    sseManager.broadcast(
      "sync",
      { tables: ["transactions", "accounts"], spaceId },
      { spaceId, excludeClientId: senderClientId }
    )
    return Response.json({ ok: true })
  } catch (err) {
    if (client) await client.query("ROLLBACK").catch(() => {})
    return errorResponse(err)
  } finally {
    client?.release()
  }
}
