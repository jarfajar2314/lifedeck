import { getPool } from "@/lib/pool"
import { requireAuth, requireSpaceAccess, toCamel, coerceNumeric, errorResponse, successResponse, toSnake } from "@/lib/api-utils"
import { sseManager } from "@/lib/sse-manager"
import { getTransactionSign } from "@/lib/transaction-math"

const TABLE = "transactions"

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const pool = getPool()
  const client = await pool.connect()
  try {
    const userId = await requireAuth(request)
    const { id } = await params
    const body: Record<string, unknown> = await request.json()

    await client.query("BEGIN")

    const existing = await client.query(
      `SELECT space_id, account_id, amount, type, transfer_direction FROM "${TABLE}" WHERE id = $1 FOR UPDATE`,
      [id]
    )
    if (existing.rows.length === 0) {
      await client.query("ROLLBACK")
      return Response.json({ error: "Not found" }, { status: 404 })
    }
    await requireSpaceAccess(userId, existing.rows[0].space_id as string)

    const oldRow = existing.rows[0]

    const snake = toSnake(TABLE, body)
    delete snake.creator_name
    const cols = Object.keys(snake)
    const vals = Object.values(snake)
    if (cols.length === 0) {
      await client.query("ROLLBACK")
      return Response.json({ ok: true })
    }
    const setClauses = cols.map((c, i) => `${c} = $${i + 2}`).join(", ")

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
          `UPDATE public.accounts SET balance = balance + ($1::numeric * $2::numeric) WHERE id = $3`,
          [oldAmount, oldSign, oldAccountId]
        )
      }
    }

    // Apply new balance effect
    const newAccountId = ("accountId" in body ? body.accountId : oldRow.account_id) as string | null | undefined
    const newAmount = "amount" in body ? (Number(body.amount) || 0) : oldAmount
    const newType = ("type" in body ? body.type : oldRow.type) as string
    const newDirection = ("transferDirection" in body ? body.transferDirection : oldRow.transfer_direction) as string | null | undefined
    if (newAccountId && newAmount > 0) {
      const newSign = getTransactionSign(newType, newDirection)
      if (newSign !== 0) {
        await client.query(
          `UPDATE public.accounts SET balance = balance + ($1::numeric * $2::numeric) WHERE id = $3`,
          [newAmount, newSign, newAccountId]
        )
      }
    }

    await client.query("COMMIT")
    sseManager.broadcast("sync", { tables: ["transactions", "accounts"] })
    return Response.json({ ok: true })
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {})
    return errorResponse(err)
  } finally {
    client.release()
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const pool = getPool()
  const client = await pool.connect()
  try {
    const userId = await requireAuth(request)
    const { id } = await params

    await client.query("BEGIN")

    const existing = await client.query(
      `SELECT space_id, account_id, amount, type, transfer_direction FROM "${TABLE}" WHERE id = $1 FOR UPDATE`,
      [id]
    )
    if (existing.rows.length === 0) {
      await client.query("ROLLBACK")
      return Response.json({ error: "Not found" }, { status: 404 })
    }
    await requireSpaceAccess(userId, existing.rows[0].space_id as string)

    const oldRow = existing.rows[0]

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
          `UPDATE public.accounts SET balance = balance + ($1::numeric * $2::numeric) WHERE id = $3`,
          [oldAmount, oldSign, oldAccountId]
        )
      }
    }

    await client.query("COMMIT")
    sseManager.broadcast("sync", { tables: ["transactions", "accounts"] })
    return Response.json({ ok: true })
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {})
    return errorResponse(err)
  } finally {
    client.release()
  }
}
