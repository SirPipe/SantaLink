import { z } from 'zod'

const httpUrl = z.string().url().refine((url) => /^https?:\/\//.test(url), 'Usa un enlace http o https.')
export const wishSchema = z.object({
  title: z.string().trim().min(2, 'Escribe al menos 2 caracteres.').max(120),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  estimatedPrice: z.coerce.number().min(1).max(1_000_000).optional(),
  purchaseUrl: z.union([httpUrl, z.literal('')]).optional(),
  size: z.string().trim().max(60).optional(), color: z.string().trim().max(60).optional(),
  priority: z.enum(['low', 'medium', 'high']), isFavorite: z.boolean(),
})
export const messageSchema = z.object({ body: z.string().trim().min(1).max(1000) })
export const exchangeSchema = z.object({
  name: z.string().trim().min(3).max(100), budgetMin: z.coerce.number().min(1), budgetMax: z.coerce.number().min(1),
  timezone: z.string().min(1), drawAt: z.string().min(1), deliveryAt: z.string().min(1), registrationDeadline: z.string().min(1),
}).refine((data) => data.budgetMax >= data.budgetMin, { message: 'El máximo debe ser igual o mayor al mínimo.', path: ['budgetMax'] })
export const invitationSchema = z.object({ displayName: z.string().trim().min(2).max(80), phone: z.string().trim().regex(/^\+?[0-9 ()-]{8,25}$/, 'Ingresa un teléfono válido.'), notificationConsent: z.boolean().refine(Boolean, 'Se requiere consentimiento para avisos.') })
