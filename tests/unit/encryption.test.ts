import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  generateEncryptionKey,
  encrypt,
  decrypt,
  encryptNumber,
  decryptNumber,
  isEncrypted,
  preloadKey,
} from '@vibe/core/crypto/encryption'

describe('encryption', () => {
  let key: string

  beforeEach(async () => {
    key = await generateEncryptionKey()
  })

  describe('generateEncryptionKey', () => {
    it('32바이트(AES-256) 키를 Base64로 반환한다', async () => {
      expect(Buffer.from(key, 'base64')).toHaveLength(32)
    })

    it('호출할 때마다 다른 키를 만든다', async () => {
      expect(await generateEncryptionKey()).not.toBe(key)
    })
  })

  describe('encrypt / decrypt 왕복', () => {
    it.each([
      ['영문', 'hello world'],
      ['한글', '점심 식사 - 김치찌개'],
      ['이모지', '커피 ☕️ 🎉'],
      ['긴 문자열', '가'.repeat(5000)],
      ['특수문자', '"\'<>&\n\t\\'],
    ])('%s 평문이 그대로 복원된다', async (_name, plain) => {
      const cipher = await encrypt(plain, key)
      expect(cipher).not.toBe(plain)
      expect(await decrypt(cipher, key)).toBe(plain)
    })

    it('같은 평문도 IV가 달라 암호문이 매번 다르다', async () => {
      const a = await encrypt('same', key)
      const b = await encrypt('same', key)
      expect(a).not.toBe(b)
      expect(await decrypt(a, key)).toBe('same')
      expect(await decrypt(b, key)).toBe('same')
    })

    it('암호문은 IV(12바이트)를 포함하고 평문이 노출되지 않는다', async () => {
      const cipher = await encrypt('secret-memo', key)
      const bytes = Buffer.from(cipher, 'base64')
      // IV 12 + 평문 11 + GCM 태그 16
      expect(bytes.length).toBe(12 + 11 + 16)
      expect(cipher).not.toContain('secret-memo')
    })
  })

  describe('빈 값', () => {
    it('빈 문자열은 암호화하지 않고 빈 문자열을 반환한다', async () => {
      expect(await encrypt('', key)).toBe('')
    })

    it('빈 암호문은 복호화 없이 빈 문자열을 반환한다', async () => {
      expect(await decrypt('', key)).toBe('')
    })
  })

  describe('잘못된 키', () => {
    it('다른 키로 복호화하면 평문을 얻지 못한다', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const other = await generateEncryptionKey()
      const cipher = await encrypt('1234', key)
      const result = await decrypt(cipher, other)
      expect(result).not.toBe('1234')
    })

    it('복호화 실패 시 원본 문자열을 그대로 반환한다(마이그레이션 호환 동작)', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const other = await generateEncryptionKey()
      const cipher = await encrypt('1234', key)
      expect(await decrypt(cipher, other)).toBe(cipher)
    })

    it('암호화되지 않은 평문이 들어오면 평문 그대로 반환한다', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      expect(await decrypt('plain text', key)).toBe('plain text')
    })

    it('변조된 암호문은 복호화되지 않는다(GCM 인증)', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const cipher = await encrypt('amount:5000', key)
      const bytes = Buffer.from(cipher, 'base64')
      bytes[bytes.length - 1] ^= 0xff
      const tampered = bytes.toString('base64')
      expect(await decrypt(tampered, key)).toBe(tampered)
    })

    it('복호화 실패 시 암호문·평문을 console.error 인자로 넘기지 않는다', async () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
      const other = await generateEncryptionKey()
      const cipher = await encrypt('민감한메모', key)
      await decrypt(cipher, other)
      const logged = JSON.stringify(spy.mock.calls.map((c) => c.map(String)))
      expect(logged).not.toContain('민감한메모')
      expect(logged).not.toContain(cipher)
    })

    it('Base64가 아닌 키로 암호화하면 예외가 발생한다', async () => {
      await expect(encrypt('x', '!!!not-base64!!!')).rejects.toThrow()
    })

    it('길이가 틀린 키로 암호화하면 예외가 발생한다', async () => {
      const shortKey = Buffer.from('short').toString('base64')
      await expect(encrypt('x', shortKey)).rejects.toThrow()
    })
  })

  describe('숫자 암호화', () => {
    it.each([0, 1, 12500, -3000, 1234567890, 3.14])('%s 왕복', async (n) => {
      const cipher = await encryptNumber(n, key)
      expect(await decryptNumber(cipher, key)).toBe(n)
    })

    it('0은 빈 문자열이 아닌 암호문으로 저장된다', async () => {
      expect(await encryptNumber(0, key)).not.toBe('')
    })

    it('빈 암호문은 0이 아니라 NaN(읽을 수 없음)이다', async () => {
      expect(await decryptNumber('', key)).toBeNaN()
    })

    it('숫자가 아닌 평문은 0이 아니라 NaN이다', async () => {
      const cipher = await encrypt('abc', key)
      expect(await decryptNumber(cipher, key)).toBeNaN()
    })
  })

  describe('isEncrypted', () => {
    it('실제 암호문은 true', async () => {
      expect(isEncrypted(await encrypt('12345', key))).toBe(true)
    })

    it.each(['', '12345', 'short', '점심 식사 메모입니다 아주 긴 한글 문장'])(
      '평문/빈 값 %j 은 false',
      (v) => {
        expect(isEncrypted(v)).toBe(false)
      }
    )

    it('20자 이상 영숫자 평문은 암호문으로 오인한다(알려진 휴리스틱 한계)', () => {
      expect(isEncrypted('abcdefghijklmnopqrstuvwxyz')).toBe(true)
    })
  })

  describe('preloadKey', () => {
    it('유효한 키는 예외 없이 캐시한다', async () => {
      await expect(preloadKey(key)).resolves.toBeUndefined()
    })
  })
})
