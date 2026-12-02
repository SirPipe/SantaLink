export type Restriction = { giverId: string; receiverId: string }
export type Random = () => number

/** Pure matcher used by tests only. Production draws run in PostgreSQL. */
export function createSecretSantaAssignments(participantIds: string[], restrictions: Restriction[] = [], random: Random = Math.random): Map<string, string> {
  const uniqueIds = [...new Set(participantIds)]
  if (uniqueIds.length !== participantIds.length || uniqueIds.length < 2) throw new Error('Se requieren al menos dos participantes únicos.')
  const forbidden = new Set(restrictions.map((item) => `${item.giverId}:${item.receiverId}`))
  if (restrictions.some(({ giverId, receiverId }) => !uniqueIds.includes(giverId) || !uniqueIds.includes(receiverId))) throw new Error('La restricción no pertenece al intercambio.')
  const receivers = [...uniqueIds]
  const shuffle = <T,>(array: T[]) => { for (let i = array.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [array[i], array[j]] = [array[j], array[i]] } }
  for (let attempt = 0; attempt < 10_000; attempt++) {
    shuffle(receivers)
    if (uniqueIds.every((giver, index) => giver !== receivers[index] && !forbidden.has(`${giver}:${receivers[index]}`))) return new Map(uniqueIds.map((giver, index) => [giver, receivers[index]]))
  }
  throw new Error('Las restricciones no permiten un sorteo válido.')
}
