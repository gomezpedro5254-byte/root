import { describe, expect, it } from 'vitest'
import { decryptText, encryptText, fromB64, readEnvelope, toB64, validatePayload } from './backup'
import { moveIn, parseKit } from './kit'

describe('master backup', () => {
  it('encrypts and decrypts with the right password only', async () => {
    const box = await encryptText('{"hola":"maletín"}', 'contraseña-larga', 100_000)
    expect(box.data).not.toContain('hola')
    expect(await decryptText(box, 'contraseña-larga')).toBe('{"hola":"maletín"}')
    await expect(decryptText(box, 'otra-cosa-123')).rejects.toThrow('wrong-password')
  })

  it('base64 round-trips binary data', () => {
    const bytes = new Uint8Array(100_000).map((_, i) => (i * 7) % 256)
    expect(fromB64(toB64(bytes))).toEqual(bytes)
  })

  it('keeps only root/ keys with JSON values and safe files', () => {
    const p = validatePayload({
      storage: { 'root/cv/draft': '{"a":1}', 'other/key': '1', 'root/x': 'not json', 'root/n': 3 },
      files: [
        { id: 'abc-123', type: 'application/pdf', data: 'JVBERg==' },
        { id: '../evil', type: 'application/pdf', data: 'AA==' },
        { id: 'img', type: 'text/html', data: 'AA==' },
      ],
    })
    expect(Object.keys(p.storage)).toEqual(['root/cv/draft'])
    expect(p.files.map((f) => [f.id, f.type])).toEqual([
      ['abc-123', 'application/pdf'],
      ['img', 'application/octet-stream'],
    ])
    expect(() => readEnvelope('{"format":"other"}')).toThrow('bad-file')
    expect(() => validatePayload({ storage: [] })).toThrow('bad-file')
  })
})

describe('toolkit', () => {
  it('keeps known tools once, in order, and moves them', () => {
    expect(parseKit(['cv', 'cv', 'nope', 3, 'pdf'])).toEqual(['cv', 'pdf'])
    expect(parseKit('cv')).toEqual([])
    expect(moveIn(['a', 'b', 'c'], 'c', -1)).toEqual(['a', 'c', 'b'])
    expect(moveIn(['a', 'b'], 'a', -1)).toEqual(['a', 'b'])
  })
})
