import type { PoolClient } from "pg"
import { query, getPool } from "@/lib/pool"
import { requireAuth, requireSpaceAccess, toCamel, coerceNumeric, errorResponse, successResponse, toSnake } from "@/lib/api-utils"
import { sseManager } from "@/lib/sse-manager"
import { getTransactionSign } from "@/lib/transaction-math"

const TABLE = "transactions"
const VALID_TRANSACTION_TYPES = new Set(["expense", "income", "transfer"])
const VALID_TRANSFER_DIRECTIONS = new Set(["in", "out"])
const INSERT_COLUMNS = new Set([
  "id",
  "space_id",
  "created_by",
  "account_id",
  "category_id",
  "amount",
  "type",
  "note",
  "transfer_pair_id",
  "transfer_direction",
  "logged_at",
  "created_at",
])

export async function GET(request: Request) {
  try {
    const userId = await requireAuth(request)
    const spaceId = new URL(request.url).searchParams.get("spaceId")
    if (!spaceId) return Response.json({ error: "spaceId required" }, { status: 400 })
    await requireSpaceAccess(userId, spaceId)

    const rows = await query(
      `SELECT t.*, COALESCE(p.display_name, u.name) AS creator_name FROM public.transactions t
       LEFT JOIN public.profiles p ON p.id = t.created_by
       LEFT JOIN public.user u ON u.id = t.created_by
       WHERE t.space_id = $1`,
      [spaceId]
    )
    const mapped = rows.map((r) => coerceNumeric(toCamel(TABLE, r)))
    return successResponse(mapped)
  } catch (err) { return errorResponse(err) }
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

    const spaceId = typeof body.spaceId === "string" ? body.spaceId.trim() : ""
    if (!spaceId) return Response.json({ error: "spaceId required" }, { status: 400 })

    const recordId = typeof body.id === "string" ? body.id.trim() : ""
    if (!recordId) return Response.json({ error: "data.id required" }, { status: 400 })

    const txType = body.type
    if (typeof txType !== "string" || !VALID_TRANSACTION_TYPES.has(txType)) {
      return Response.json({ error: "Invalid transaction type" }, { status: 400 })
    }

    const txAmount = Number(body.amount)
    if (!Number.isFinite(txAmount) || txAmount <= 0) {
      return Response.json({ error: "amount must be a positive number" }, { status: 400 })
    }

    const txDirection = body.transferDirection
    if (
      txDirection !== undefined &&
      txDirection !== null &&
      (typeof txDirection !== "string" || !VALID_TRANSFER_DIRECTIONS.has(txDirection))
    ) {
      return Response.json({ error: "Invalid transfer direction" }, { status: 400 })
    }

    await requireSpaceAccess(userId, spaceId)

    const rawSnake = toSnake(TABLE, body)
    const filtered: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(rawSnake)) {
      if (INSERT_COLUMNS.has(k) && v !== undefined) filtered[k] = v
    }
    filtered.id = recordId
    filtered.space_id = spaceId
    filtered.amount = txAmount
    filtered.created_by = userId

    const accountId = typeof filtered.account_id === "string" && filtered.account_id ? filtered.account_id : undefined
    const cols = Object.keys(filtered)
    const vals = Object.values(filtered)
    const quotedCols = cols.map((c) => `"${c}"`).join(", ")
    const ph = vals.map((_, i) => `$${i + 1}`).join(", ")

    client = await getPool().connect()
    await client.query("BEGIN")

    if (accountId) {
      const accCheck = await client.query(
        `SELECT 1 FROM public.accounts WHERE id = $1 AND space_id = $2`,
        [accountId, spaceId]
      )
      if (accCheck.rows.length === 0) {
        await client.query("ROLLBACK")
        return Response.json({ error: "Account not found in space" }, { status: 400 })
      }
    }

    const insertRes = await client.query(
      `INSERT INTO "${TABLE}" (${quotedCols}) VALUES (${ph}) ON CONFLICT (id) DO NOTHING RETURNING id`,
      vals
    )

    if ((insertRes.rowCount ?? 0) > 0 && accountId) {
      const sign = getTransactionSign(txType, txDirection as string | null | undefined)
      if (sign !== 0) {
        await client.query(
          `UPDATE public.accounts SET balance = balance + ($1::numeric * $2::numeric) WHERE id = $3 AND space_id = $4`,
          [txAmount, sign, accountId, spaceId]
        )
      }
    }

    await client.query("COMMIT")
    sseManager.broadcast("sync", { tables: ["transactions", "accounts"] })
    return Response.json({ ok: true, id: recordId })
  } catch (err) {
    if (client) await client.query("ROLLBACK").catch(() => {})
    return errorResponse(err)
  } finally {
    client?.release()
  }
}
