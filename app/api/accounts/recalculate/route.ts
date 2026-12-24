import { getPool } from "@/lib/pool"
import { requireAuth, requireSpaceAccess, errorResponse } from "@/lib/api-utils"

export async function POST(request: Request) {
  const pool = getPool()
  const client = await pool.connect()
  try {
    const userId = await requireAuth(request)
    const body: Record<string, unknown> = await request.json()
    const spaceId = body.spaceId as string
    if (!spaceId) return Response.json({ error: "spaceId required" }, { status: 400 })
    await requireSpaceAccess(userId, spaceId)

    await client.query("BEGIN")

    await client.query(
      `UPDATE public.accounts a
       SET balance = COALESCE((
         SELECT SUM(CASE
           WHEN t.type = 'income' THEN t.amount
           WHEN t.type = 'expense' THEN -t.amount
           WHEN t.type = 'transfer' AND t.transfer_direction = 'in' THEN t.amount
           WHEN t.type = 'transfer' AND COALESCE(t.transfer_direction, 'out') = 'out' THEN -t.amount
           ELSE 0
         END)
         FROM public.transactions t
         WHERE t.account_id = a.id AND t.space_id = $1
       ), 0)
       WHERE a.space_id = $1`,
      [spaceId]
    )

    const { rows } = await client.query(
      `SELECT COUNT(*)::int AS count FROM public.transactions WHERE space_id = $1 AND account_id IS NOT NULL`,
      [spaceId]
    )

    await client.query("COMMIT")

    return Response.json({ ok: true, recalculated: rows[0]?.count ?? 0 })
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {})
    return errorResponse(err)
  } finally {
    client.release()
  }
}
