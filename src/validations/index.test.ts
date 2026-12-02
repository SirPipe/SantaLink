import { describe, expect, it } from 'vitest'
import { exchangeSchema, invitationSchema, messageSchema, wishSchema } from './index'

describe('validaciones de entrada', () => {
  it('acepta un deseo válido y rechaza enlaces peligrosos', () => {
    expect(wishSchema.safeParse({ title: 'Bufanda', priority: 'high', isFavorite: true, purchaseUrl: 'https://tienda.example/bufanda' }).success).toBe(true)
    expect(wishSchema.safeParse({ title: 'Bufanda', priority: 'high', isFavorite: false, purchaseUrl: 'javascript:alert(1)' }).success).toBe(false)
  })
  it('no permite un presupuesto máximo menor al mínimo', () => {
    expect(exchangeSchema.safeParse({ name: 'Intercambio familiar', budgetMin: 700, budgetMax: 500, timezone: 'America/Mexico_City', drawAt: 'x', deliveryAt: 'y', registrationDeadline: 'z' }).success).toBe(false)
  })
  it('requiere consentimiento y un teléfono con formato internacional', () => {
    expect(invitationSchema.safeParse({ displayName: 'Ana', phone: '+525512345678', notificationConsent: true }).success).toBe(true)
    expect(invitationSchema.safeParse({ displayName: 'Ana', phone: '5512345678', notificationConsent: false }).success).toBe(false)
  })
  it('limita los mensajes anónimos', () => {
    expect(messageSchema.safeParse({ body: ' ' }).success).toBe(false)
    expect(messageSchema.safeParse({ body: 'Hola, Santa' }).success).toBe(true)
  })
})
