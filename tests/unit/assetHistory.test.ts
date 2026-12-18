import { describe, expect, it } from 'vitest'
import {
  buildAssetHistory,
  containsCipherText,
  readableAssetText,
} from '@vibe/core/entities/asset/lib/assetHistory'
import type { AssetLog } from '@vibe/core/entities/asset/model/types'

// AES-GCM 암호문처럼 보이는 base64 문자열(12바이트 IV + 태그 16바이트 이상 = 40자 이상)
const CIPHER = 'Zm9vYmFyYmF6cXV4MTIzNDU2Nzg5MGFiY2RlZmdoaWprbG1ub3BxcnN0dXZ3eHl6'

let seq = 0
const log = (partial: Partial<AssetLog>): AssetLog => ({
  id: `g${seq++}`,
  assetId: 'a1',
  ledgerId: 'l1',
  type: 'balance_changed',
  description: '',
  createdAt: new Date(2026, 0, 1 + seq),
  createdBy: 'u1',
  ...partial,
})

describe('암호문 거르기(D4)', () => {
  it('문장 안의 따옴표로 감싼 암호문도 찾는다', () => {
    expect(containsCipherText(`자산 '${CIPHER}' 추가`)).toBe(true)
    expect(containsCipherText(CIPHER)).toBe(true)
  })

  it('평범한 한글·영문·숫자 문장은 통과', () => {
    expect(containsCipherText("자산 '월급 통장' 정보 수정")).toBe(false)
    expect(containsCipherText('internationalization')).toBe(false)
    expect(readableAssetText('  식비 통장 ')).toBe('식비 통장')
  })

  it('암호문이 섞인 값은 빈 문자열', () => {
    expect(readableAssetText(`자산 '${CIPHER}' 정보 수정`)).toBe('')
    expect(readableAssetText(undefined)).toBe('')
    expect(readableAssetText(null)).toBe('')
  })
})

describe('buildAssetHistory', () => {
  it('이 자산의 이력만, 최신순', () => {
    const items = buildAssetHistory(
      [
        log({ type: 'created', newBalance: 100, createdAt: new Date(2026, 0, 1) }),
        log({ previousBalance: 100, newBalance: 200, createdAt: new Date(2026, 0, 3) }),
        log({ assetId: 'other', previousBalance: 1, newBalance: 2 }),
      ],
      'a1'
    )
    expect(items.map((i) => i.type)).toEqual(['balance_changed', 'created'])
    expect(items[0]).toMatchObject({ title: '잔액 변경', from: 100, to: 200 })
    expect(items[1]).toMatchObject({ title: '추가', to: 100 })
  })

  it('잔액 변경의 메모가 암호문이면 메모만 빠지고 항목은 남는다', () => {
    const [item] = buildAssetHistory(
      [log({ previousBalance: 1, newBalance: 2, description: CIPHER })],
      'a1'
    )
    expect(item.note).toBeUndefined()
    expect(item.from).toBe(1)
  })

  it('잔액을 읽을 수 없는(암호문·없음) 잔액 변경은 항목에서 뺀다', () => {
    const items = buildAssetHistory(
      [
        log({ previousBalance: CIPHER as unknown as number, newBalance: 2 }),
        log({ previousBalance: undefined, newBalance: 2 }),
        log({
          previousBalance: null as unknown as undefined,
          newBalance: null as unknown as undefined,
        }),
      ],
      'a1'
    )
    expect(items).toEqual([])
  })

  it('정보 수정 문장·암호문 설명은 화면 항목에 실리지 않는다', () => {
    const [item] = buildAssetHistory(
      [log({ type: 'updated', description: `자산 '${CIPHER}' 정보 수정` })],
      'a1'
    )
    expect(item).toMatchObject({ title: '정보 수정' })
    expect(JSON.stringify(item)).not.toContain(CIPHER)
  })

  it('읽을 수 있는 메모는 그대로 보인다', () => {
    const [item] = buildAssetHistory(
      [log({ previousBalance: 1, newBalance: 2, description: '월급 입금' })],
      'a1'
    )
    expect(item.note).toBe('월급 입금')
  })
})

describe('이름 표시', () => {
  it('암호문이거나 비면 안내 문구, 읽을 수 있으면 그대로', async () => {
    const { assetDisplayName, UNREADABLE_ASSET_NAME } = await import(
      '@vibe/core/entities/asset/lib/assetHistory'
    )
    expect(UNREADABLE_ASSET_NAME).toBe('이름을 읽을 수 없어요')
    expect(assetDisplayName(CIPHER)).toBe(UNREADABLE_ASSET_NAME)
    expect(assetDisplayName('')).toBe(UNREADABLE_ASSET_NAME)
    expect(assetDisplayName('월급 통장')).toBe('월급 통장')
  })
})
