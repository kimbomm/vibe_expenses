import { describe, it, expect, vi } from 'vitest'
import {
  buildAssetOverview,
  containsCiphertext,
  toVisibleLogs,
} from '../../packages/desktop/src/features/asset-detail/lib/assetView'
import type { Asset, AssetLog, CategoryMap } from '@vibe/core/types'

vi.mock('@vibe/core/firebase/config', () => ({ db: {}, auth: {} }))

const make = (id: string, category1: string, balance: number, isActive = true): Asset => ({
  id,
  ledgerId: 'l1',
  name: `자산 ${id}`,
  category1,
  category2: '소',
  balance,
  currency: 'KRW',
  isActive,
  createdAt: new Date(),
  updatedAt: new Date(),
  createdBy: 'u1',
})

const categories: CategoryMap = { 현금: ['지갑'], 예금: ['입출금'], 부채: ['대출'] }

// 암호문처럼 보이는 Base64 문자열(20자 이상)
const CIPHER = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=='

describe('자산 그룹·합계', () => {
  it('부채 그룹은 맨 아래, 합계는 홈 순자산과 같은 규칙(활성만, 절댓값, 부채는 빼기)', () => {
    const overview = buildAssetOverview(
      [
        make('1', '부채', 1000),
        make('2', '예금', 5000),
        make('3', '현금', -300),
        make('4', '예금', 9999, false),
      ],
      categories
    )
    expect(overview.groups.map((g) => g.category1)).toEqual(['현금', '예금', '부채'])
    expect(overview.groups[2].liability).toBe(true)
    expect(overview.assetsTotal).toBe(5300)
    expect(overview.liabilitiesTotal).toBe(1000)
    expect(overview.net).toBe(4300)
    expect(overview.count).toBe(3)
  })

  it('그룹 안은 잔액이 큰 순', () => {
    const overview = buildAssetOverview([make('1', '예금', 1), make('2', '예금', 9)], categories)
    expect(overview.groups[0].assets.map((a) => a.id)).toEqual(['2', '1'])
  })

  it('자산이 없으면 빈 개요', () => {
    expect(buildAssetOverview([]).count).toBe(0)
  })
})

describe('변동 이력 정리(D4: 암호문 거르기)', () => {
  const log = (patch: Partial<AssetLog>): AssetLog => ({
    id: 'g' + Math.random(),
    assetId: 'a1',
    ledgerId: 'l1',
    type: 'updated',
    description: '',
    createdAt: new Date('2026-12-01T00:00:00'),
    createdBy: 'u1',
    ...patch,
  })

  it('암호문 조각 감지', () => {
    expect(containsCiphertext(`자산 '${CIPHER}' 추가`)).toBe(true)
    expect(containsCiphertext('생활비 이체')).toBe(false)
    expect(containsCiphertext('')).toBe(false)
  })

  it('잔액 변경 설명에 암호문이 남아 있으면 메모를 숨긴다', () => {
    const [visible] = toVisibleLogs(
      [log({ type: 'balance_changed', previousBalance: 1, newBalance: 2, description: CIPHER })],
      'a1'
    )
    expect(visible.note).toBeUndefined()
    expect(visible.change).toEqual({ from: 1, to: 2 })
  })

  it('잔액이 숫자가 아니면(복호화 실패) 금액을 보이지 않는다', () => {
    const [visible] = toVisibleLogs(
      [
        log({
          type: 'balance_changed',
          previousBalance: CIPHER as unknown as number,
          newBalance: 2,
          description: '월급 입금',
        }),
      ],
      'a1'
    )
    expect(visible.change).toBeUndefined()
    expect(visible.note).toBe('월급 입금')
  })

  it('추가·정보 수정은 설명(이름·암호문이 섞일 수 있음)을 보이지 않고 고정 문구만 쓴다', () => {
    const visible = toVisibleLogs(
      [
        log({ type: 'created', description: `자산 '${CIPHER}' 추가` }),
        log({ type: 'updated', description: `자산 '이름' 정보 수정` }),
      ],
      'a1'
    )
    expect(visible.map((v) => v.label).sort()).toEqual(['자산 추가', '정보 수정'])
    expect(visible.every((v) => v.note === undefined)).toBe(true)
  })

  it('다른 자산의 이력은 빼고 최신순으로 정렬한다', () => {
    const visible = toVisibleLogs(
      [
        log({ id: 'old', createdAt: new Date('2026-01-01') }),
        log({ id: 'new', createdAt: new Date('2026-06-01') }),
        log({ id: 'other', assetId: 'a2' }),
      ],
      'a1'
    )
    expect(visible.map((v) => v.id)).toEqual(['new', 'old'])
  })
})
