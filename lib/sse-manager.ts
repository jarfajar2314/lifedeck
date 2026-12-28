type SSEClient = {
  id: string
  controller: ReadableStreamDefaultController
  userId: string
  spaceId?: string
}

type BroadcastOptions = {
  spaceId?: string
  excludeClientId?: string
}

class SSEManager {
  private clients = new Map<string, SSEClient>()

  addClient(id: string, controller: ReadableStreamDefaultController, userId: string, spaceId?: string) {
    this.clients.set(id, { id, controller, userId, spaceId })
  }

  removeClient(id: string) {
    this.clients.delete(id)
  }

  broadcast(event: string, data: unknown, options?: BroadcastOptions) {
    const payload = new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
    for (const [id, client] of this.clients) {
      if (options?.excludeClientId && client.id === options.excludeClientId) continue
      if (options?.spaceId && client.spaceId && client.spaceId !== options.spaceId) continue
      try {
        client.controller.enqueue(payload)
      } catch {
        this.clients.delete(id)
      }
    }
  }

  get clientCount() {
    return this.clients.size
  }
}

export const sseManager = new SSEManager()
