import { describe, expect, it } from 'vitest'
import { frameOfMediaTime } from './frames'

describe('frameOfMediaTime', () => {
  it('даёт каждому показанному кадру свой номер при 29,97 к/с, хотя метка округлена до микросекунды', () => {
    for (const fps of [30000 / 1001, 29.97]) {
      // Метки как у <video>: pts кадра, округлённый до микросекунды (в том числе вниз).
      const shown = Array.from({ length: 600 }, (_, i) =>
        frameOfMediaTime(Math.round(((i * 1001) / 30000) * 1e6) / 1e6, fps)
      )
      expect(shown).toEqual(Array.from({ length: 600 }, (_, i) => i))
    }
  })
  it('на целой частоте номера прежние', () => {
    expect(frameOfMediaTime(0, 25)).toBe(0)
    expect(frameOfMediaTime(0.04, 25)).toBe(1)
    expect(frameOfMediaTime(0.059, 25)).toBe(1)
    expect(frameOfMediaTime(4, 25)).toBe(100)
  })
})
