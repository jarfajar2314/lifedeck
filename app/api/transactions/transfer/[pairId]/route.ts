import type { PoolClient } from "pg"
import { getPool } from "@/lib/pool"
import { requireAuth, requireSpaceAccess, errorResponse } from "@/lib/api-utils"
import { sseManager } from "@/lib/sse-manager"
import { getTransactionSign } from "@/lib/transaction-math"

function nonEmptyString(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

export async function PUT(request: Request, { params }: { params: Promise<{ pairId: string }> }) {
  let client: PoolClient | null = null
  try {
    const userId = await requireAuth(request)
    const { pairId } = await params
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

    const fromAccountId = nonEmptyString(body.fromAccountId)
    const toAccountId = nonEmptyString(body.toAccountId)
    if (!fromAccountId || !toAccountId) {
      return Response.json({ error: "fromAccountId and toAccountId required" }, { status: 400 })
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

    client = await getPool().connect()
    await client.query("BEGIN")

    const legsRes = await client.query(
      `SELECT id, space_id, account_id, amount, type, transfer_direction
       FROM "transactions"
       WHERE transfer_pair_id = $1 AND type = 'transfer'
       ORDER BY id FOR UPDATE`,
      [pairId]
    )

    const outLeg = legsRes.rows.find((r) => r.transfer_direction === "out")
    const inLeg = legsRes.rows.find((r) => r.transfer_direction === "in")
    if (!outLeg || !inLeg || outLeg.space_id !== inLeg.space_id) {
      await client.query("ROLLBACK")
      return Response.json({ error: "Transfer not found" }, { status: 404 })
    }

    const spaceId = outLeg.space_id as string
    await requireSpaceAccess(userId, spaceId, client)

    const accCheck = await client.query(
      `SELECT id FROM public.accounts WHERE id = ANY($1::uuid[]) AND space_id = $2 ORDER BY id FOR UPDATE`,
      [[fromAccountId, toAccountId], spaceId]
    )
    if (accCheck.rows.length !== 2) {
      await client.query("ROLLBACK")
      return Response.json({ error: "Source or target account not found in space" }, { status: 400 })
    }

    await client.query(
      `UPDATE "transactions" SET "amount" = $2, "account_id" = $3, "note" = $4 WHERE id = $1`,
      [outLeg.id, amount, fromAccountId, outNote]
    )
    await client.query(
      `UPDATE "transactions" SET "amount" = $2, "account_id" = $3, "note" = $4 WHERE id = $1`,
      [inLeg.id, amount, toAccountId, inNote]
    )

    // Reverse old balance effects for both legs
    for (const leg of [outLeg, inLeg]) {
      const oldAccountId = leg.account_id as string | null | undefined
      const oldAmount = Number(leg.amount) || 0
      if (oldAccountId && oldAmount > 0) {
        const oldSign = -getTransactionSign(leg.type as string, leg.transfer_direction as string | null | undefined)
        if (oldSign !== 0) {
          await client.query(
            `UPDATE public.accounts SET balance = balance + ($1::numeric * $2::numeric) WHERE id = $3 AND space_id = $4`,
            [oldAmount, oldSign, oldAccountId, spaceId]
          )
        }
      }
    }

    // Apply new balance effects
    await client.query(
      `UPDATE public.accounts SET balance = balance - $1::numeric WHERE id = $2 AND space_id = $3`,
      [amount, fromAccountId, spaceId]
    )
    await client.query(
      `UPDATE public.accounts SET balance = balance + $1::numeric WHERE id = $2 AND space_id = $3`,
      [amount, toAccountId, spaceId]
    )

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

export async function DELETE(request: Request, { params }: { params: Promise<{ pairId: string }> }) {
  let client: PoolClient | null = null
  try {
    const userId = await requireAuth(request)
    const { pairId } = await params

    client = await getPool().connect()
    await client.query("BEGIN")

    const legsRes = await client.query(
      `SELECT id, space_id, account_id, amount, type, transfer_direction
       FROM "transactions"
       WHERE transfer_pair_id = $1 AND type = 'transfer'
       ORDER BY id FOR UPDATE`,
      [pairId]
    )
    if (legsRes.rows.length === 0) {
      await client.query("ROLLBACK")
      return Response.json({ error: "Transfer not found" }, { status: 404 })
    }

    const spaceId = legsRes.rows[0].space_id as string
    await requireSpaceAccess(userId, spaceId, client)

    await client.query(
      `DELETE FROM "transactions" WHERE transfer_pair_id = $1 AND space_id = $2`,
      [pairId, spaceId]
    )

    for (const row of legsRes.rows) {
      const oldAccountId = row.account_id as string | null | undefined
      const oldAmount = Number(row.amount) || 0
      if (oldAccountId && oldAmount > 0) {
        const oldSign = -getTransactionSign(row.type as string, row.transfer_direction as string | null | undefined)
        if (oldSign !== 0) {
          await client.query(
            `UPDATE public.accounts SET balance = balance + ($1::numeric * $2::numeric) WHERE id = $3 AND space_id = $4`,
            [oldAmount, oldSign, oldAccountId, spaceId]
          )
        }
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
