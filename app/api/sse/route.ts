import { getAuth } from "@/lib/auth"
import { requireSpaceAccess, errorResponse } from "@/lib/api-utils"
import { sseManager } from "@/lib/sse-manager"
import { uid } from "@/lib/uid"

export async function GET(request: Request) {
  const session = await (await getAuth()).api.getSession({ headers: request.headers })
  if (!session) {
    return new Response("Unauthorized", { status: 401 })
  }

  const params = new URL(request.url).searchParams
  const rawSpaceId = params.get("spaceId")?.trim()
  const spaceId = rawSpaceId ? rawSpaceId : undefined
  if (spaceId) {
    try {
      await requireSpaceAccess(session.user.id, spaceId)
    } catch (err) {
      return errorResponse(err)
    }
  }

  const rawClientId = params.get("clientId")?.trim()
  const clientId = rawClientId && rawClientId.length <= 128 ? rawClientId : uid()

  const stream = new ReadableStream({
    start(controller) {
      sseManager.addClient(clientId, controller, session.user.id, spaceId)

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(new TextEncoder().encode(": heartbeat\n\n"))
        } catch {
          clearInterval(heartbeat)
        }
      }, 30_000)

      request.signal.addEventListener("abort", () => {
        clearInterval(heartbeat)
        sseManager.removeClient(clientId)
      })
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  })
}

export const runtime = "nodejs"
