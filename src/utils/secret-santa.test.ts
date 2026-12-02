import { describe, expect, it } from 'vitest'
import { createSecretSantaAssignments } from './secret-santa'

describe('createSecretSantaAssignments', () => {
  it.each([['a', 'b'], ['a', 'b', 'c'], ['a', 'b', 'c', 'd', 'e']])('asigna una permutación sin autoasignaciones (%s)', (...ids) => {
    const result = createSecretSantaAssignments(ids)
    expect(result.size).toBe(ids.length)
    expect(new Set(result.values()).size).toBe(ids.length)
    ids.forEach((id) => expect(result.get(id)).not.toBe(id))
  })
  it('respeta restricciones dirigidas', () => {
    const result = createSecretSantaAssignments(['a', 'b', 'c'], [{ giverId: 'a', receiverId: 'b' }], () => 0.4)
    expect(result.get('a')).not.toBe('b')
  })
  it('rechaza configuraciones imposibles', () => {
    expect(() => createSecretSantaAssignments(['a', 'b'], [{ giverId: 'a', receiverId: 'b' }, { giverId: 'b', receiverId: 'a' }])).toThrow('no permiten')
  })
})
