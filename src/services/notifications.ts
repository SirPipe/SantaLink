export type NotificationPayload = { userId: string; title: string; body: string; kind: 'registration' | 'draw' | 'message' | 'delivery' }
export interface NotificationProvider { readonly name: string; enqueue(payload: NotificationPayload): Promise<{ providerMessageId: string }> }

/** Local-only provider. It never sends a message and must not be enabled in production. */
export class SimulatedNotificationProvider implements NotificationProvider {
  readonly name = 'simulado-local'
  async enqueue(payload: NotificationPayload) { console.info('[SantaLink simulación]', payload); return { providerMessageId: `sim_${crypto.randomUUID()}` } }
}
