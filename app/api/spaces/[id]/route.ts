import { query } from "@/lib/pool"
import { requireAuth, requireSpaceAccess, errorResponse } from "@/lib/api-utils"
import { sseManager } from "@/lib/sse-manager"

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userId = await requireAuth(request)
    const { id } = await params

    const existing = await query(`SELECT id, name FROM public.spaces WHERE id = $1`, [id])
    if (existing.length === 0) return Response.json({ error: "Not found" }, { status: 404 })

    await requireSpaceAccess(userId, id)

    if (String(existing[0].name ?? "").trim().toLowerCase() === "personal") {
      const personalSpaces = await query(
        `SELECT s.id FROM public.spaces s
         INNER JOIN public.space_members m ON m.space_id = s.id
         WHERE m.user_id = $1 AND LOWER(TRIM(s.name)) = 'personal'`,
        [userId]
      )
      if (personalSpaces.length <= 1) {
        return Response.json({ error: "Cannot delete your only Personal space" }, { status: 403 })
      }
    }

    await query(`DELETE FROM public.transactions WHERE space_id = $1`, [id])
    await query(`DELETE FROM public.tasks WHERE space_id = $1`, [id])
    await query(`DELETE FROM public.notes WHERE space_id = $1`, [id])
    await query(`DELETE FROM public.accounts WHERE space_id = $1`, [id])
    await query(`DELETE FROM public.categories WHERE space_id = $1`, [id])
    await query(`DELETE FROM public.category_keywords WHERE space_id = $1`, [id])
    await query(`DELETE FROM public.space_members WHERE space_id = $1`, [id])
    await query(`DELETE FROM public.spaces WHERE id = $1`, [id])

    sseManager.broadcast("sync", { tables: ["spaces", "spaceMembers", "transactions", "tasks", "notes", "accounts", "categories", "categoryKeywords"] })
    return Response.json({ ok: true })
  } catch (err) { return errorResponse(err) }
}
