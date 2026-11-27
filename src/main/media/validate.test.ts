import { resolve } from 'path'
import { describe, expect, it } from 'vitest'
import { MAX_PATH_LENGTH, MEDIA_ERRORS, checkVideoPath, mimeForPath } from './validate'

// Абсолютный путь той системы, на которой идут тесты: на Windows C:\Videos\…, на macOS /Videos/….
const abs = (name: string): string => resolve('/Videos', name)

describe('checkVideoPath', () => {
  it('принимает абсолютный путь с видео-расширением', () => {
    expect(checkVideoPath(abs('match.mp4'))).toBeNull()
    expect(checkVideoPath(abs('MATCH.MKV'))).toBeNull()
    expect(checkVideoPath(abs('a.webm'))).toBeNull()
  })
  it('отклоняет не-строки и пустые значения', () => {
    expect(checkVideoPath(undefined)).toBe(MEDIA_ERRORS.badPath)
    expect(checkVideoPath(42)).toBe(MEDIA_ERRORS.badPath)
    expect(checkVideoPath('')).toBe(MEDIA_ERRORS.badPath)
  })
  it('отклоняет относительные пути', () => {
    expect(checkVideoPath('video.mp4')).toBe(MEDIA_ERRORS.badPath)
    expect(checkVideoPath('..\\video.mp4')).toBe(MEDIA_ERRORS.badPath)
  })
  it('отклоняет слишком длинные пути и нулевой символ', () => {
    expect(checkVideoPath(abs('a'.repeat(MAX_PATH_LENGTH) + '.mp4'))).toBe(MEDIA_ERRORS.badPath)
    expect(checkVideoPath(abs('a') + '\0.mp4')).toBe(MEDIA_ERRORS.badPath)
  })
  it('отклоняет посторонние расширения', () => {
    expect(checkVideoPath(abs('notes.txt'))).toBe(MEDIA_ERRORS.badExtension)
    expect(checkVideoPath(abs('noext'))).toBe(MEDIA_ERRORS.badExtension)
  })
})

describe('mimeForPath', () => {
  it('определяет тип по расширению', () => {
    expect(mimeForPath('a.mp4')).toBe('video/mp4')
    expect(mimeForPath('a.mov')).toBe('video/quicktime')
    expect(mimeForPath('a.webm')).toBe('video/webm')
    expect(mimeForPath('a.mkv')).toBe('video/x-matroska')
    expect(mimeForPath('a.xyz')).toBe('application/octet-stream')
  })
})
