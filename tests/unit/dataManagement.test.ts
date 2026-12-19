import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  buildExportFilename,
  listMonthKeys,
  remainingMonthKeys,
  resolveAllStartKey,
  resolveExportRange,
} from '../../packages/core/src/lib/export/exportPeriod'
import {
  exportFlowReducer,
  initialExportFlowState,
} from '../../packages/core/src/lib/export/exportFlow'
import {
  createImportFlowState,
  importFlowReducer,
  isExcelFileName,
} from '../../packages/core/src/lib/import/importFlow'
import { runSequentialAdd } from '../../packages/core/src/lib/import/sequentialAdd'
import { describeRowIssue } from '../../packages/core/src/lib/import/importIssues'
import { validateTransactionRows } from '../../packages/core/src/lib/import/transactionValidator'
import {
  convertToCategoryMap,
  summarizeCategories,
  validateCategoryRows,
} from '../../packages/core/src/lib/import/categoryValidator'

const NOW = new Date(2026, 11, 19) // 2026-12-19

describe('내보내기 기간 → 월 목록', () => {
  it('listMonthKeys: 해를 넘기는 범위와 start > end', () => {
    expect(listMonthKeys('2025-11', '2026-02')).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ])
    expect(listMonthKeys('2026-05', '2026-05')).toEqual(['2026-05'])
    expect(listMonthKeys('2026-06', '2026-05')).toEqual([])
  })

  it('이번 달 / 올해(1월~이번 달) / 전체', () => {
    const ctx = { now: NOW, allStartKey: '2025-10' }
    const month = resolveExportRange({ kind: 'thisMonth' }, ctx)
    expect(month.ok && month.monthKeys).toEqual(['2026-12'])
    const year = resolveExportRange({ kind: 'thisYear' }, ctx)
    expect(year.ok && year.monthKeys.length).toBe(12)
    const all = resolveExportRange({ kind: 'all' }, ctx)
    expect(all.ok && all.monthKeys[0]).toBe('2025-10')
    expect(all.ok && all.monthKeys.at(-1)).toBe('2026-12')
  })

  it('올해는 이번 달까지만(미래 월은 읽지 않는다)', () => {
    const r = resolveExportRange(
      { kind: 'thisYear' },
      { now: new Date(2026, 2, 5), allStartKey: '' }
    )
    expect(r.ok && r.monthKeys).toEqual(['2026-01', '2026-02', '2026-03'])
  })

  it('직접 선택: 시작 > 끝이면 오류, 비어 있으면 미완성, 끝이 미래면 이번 달로 자른다', () => {
    const ctx = { now: NOW, allStartKey: '2025-10' }
    expect(
      resolveExportRange({ kind: 'custom', startKey: '2026-05', endKey: '2026-04' }, ctx)
    ).toEqual({
      ok: false,
      error: 'range-reversed',
    })
    expect(resolveExportRange({ kind: 'custom', startKey: '2026-05' }, ctx)).toEqual({
      ok: false,
      error: 'range-incomplete',
    })
    const clamped = resolveExportRange(
      { kind: 'custom', startKey: '2026-11', endKey: '2027-03' },
      ctx
    )
    expect(clamped.ok && clamped.monthKeys).toEqual(['2026-11', '2026-12'])
    expect(
      resolveExportRange({ kind: 'custom', startKey: '2027-01', endKey: '2027-03' }, ctx)
    ).toEqual({ ok: false, error: 'range-future' })
  })

  it('전체 시작 월: 가계부 생성 월과 캐시된 가장 이른 거래 중 이른 쪽, 둘 다 없으면 이번 달', () => {
    expect(resolveAllStartKey(new Date(2025, 5, 3), undefined, NOW)).toBe('2025-06')
    expect(resolveAllStartKey(new Date(2025, 5, 3), new Date(2024, 0, 9), NOW)).toBe('2024-01')
    expect(resolveAllStartKey(undefined, undefined, NOW)).toBe('2026-12')
    expect(resolveAllStartKey(new Date(2030, 0, 1), undefined, NOW)).toBe('2026-12')
  })

  it('이어서 시도: 이미 가져온 월을 건너뛴다', () => {
    expect(
      remainingMonthKeys(['2026-01', '2026-02', '2026-03'], new Set(['2026-01', '2026-02']))
    ).toEqual(['2026-03'])
  })

  it('파일 이름에 날짜가 들어간다', () => {
    expect(buildExportFilename('thisMonth', '2026-12', '2026-12', NOW)).toBe(
      '거래내역_2026-12.xlsx'
    )
    expect(buildExportFilename('custom', '2026-01', '2026-06', NOW)).toBe(
      '거래내역_2026-01_2026-06.xlsx'
    )
    expect(buildExportFilename('all', '2025-01', '2026-12', NOW)).toBe(
      '거래내역_전체_2026-12-19.xlsx'
    )
  })
})

describe('내보내기 단계 전이', () => {
  const start = exportFlowReducer(initialExportFlowState, { type: 'start' })

  it('ready → exporting → saved', () => {
    expect(start.step).toBe('exporting')
    expect(exportFlowReducer(start, { type: 'saved', filename: 'a.xlsx' })).toMatchObject({
      step: 'saved',
      filename: 'a.xlsx',
    })
  })

  it('거래 0건은 empty, 실패는 error 후 다시 start 가능, 취소는 ready', () => {
    expect(exportFlowReducer(start, { type: 'empty' }).step).toBe('empty')
    const failed = exportFlowReducer(start, { type: 'failed', message: 'x' })
    expect(failed.step).toBe('error')
    expect(exportFlowReducer(failed, { type: 'start' }).step).toBe('exporting')
    expect(exportFlowReducer(start, { type: 'cancel' }).step).toBe('ready')
  })

  it('가져오는 중 두 번 시작하지 않고, 엉뚱한 단계의 결과는 무시한다', () => {
    expect(exportFlowReducer(start, { type: 'start' })).toBe(start)
    expect(exportFlowReducer(initialExportFlowState, { type: 'saved', filename: 'a' })).toBe(
      initialExportFlowState
    )
  })
})

describe('가져오기 단계 전이', () => {
  type R = { n: number }
  const s0 = createImportFlowState<R>()
  const reading = importFlowReducer(s0, { type: 'file-chosen', fileName: 'a.xlsx' })
  const result = importFlowReducer(reading, { type: 'read-succeeded', result: { n: 3 } })

  it('select → reading → result → applying → done', () => {
    expect(reading.step).toBe('reading')
    expect(result.step).toBe('result')
    const applying = importFlowReducer(result, { type: 'apply-started' })
    expect(applying.step).toBe('applying')
    expect(importFlowReducer(applying, { type: 'apply-succeeded' }).step).toBe('done')
  })

  it('읽기 실패는 error(read)이고 apply-started로 넘어가지 못한다', () => {
    const failed = importFlowReducer(reading, { type: 'read-failed', message: 'm' })
    expect(failed).toMatchObject({ step: 'error', error: { kind: 'read' } })
    expect(importFlowReducer(failed, { type: 'apply-started' })).toBe(failed)
  })

  it('추가 실패(error apply)에서 이어서 시작할 수 있고 결과는 유지된다', () => {
    const applying = importFlowReducer(result, { type: 'apply-started' })
    const failed = importFlowReducer(applying, { type: 'apply-failed', message: 'm' })
    expect(failed).toMatchObject({ step: 'error', error: { kind: 'apply' }, result: { n: 3 } })
    expect(importFlowReducer(failed, { type: 'apply-started' }).step).toBe('applying')
  })

  it('읽는 중·추가 중에는 다른 파일을 받지 않고, reset은 처음으로', () => {
    expect(importFlowReducer(reading, { type: 'file-chosen', fileName: 'b' })).toBe(reading)
    const applying = importFlowReducer(result, { type: 'apply-started' })
    expect(importFlowReducer(applying, { type: 'file-chosen', fileName: 'b' })).toBe(applying)
    expect(importFlowReducer(applying, { type: 'reset' })).toEqual(s0)
  })

  it('엑셀 확장자 판별', () => {
    expect(isExcelFileName('A.XLSX')).toBe(true)
    expect(isExcelFileName('a.xls')).toBe(true)
    expect(isExcelFileName('a.csv')).toBe(false)
  })
})

describe('순차 추가와 이어서 추가', () => {
  const items = ['a', 'b', 'c', 'd', 'e']

  it('전부 성공하면 nextIndex가 total이고 진행률이 n/m로 보고된다', async () => {
    const seen: Array<[number, number]> = []
    const out = await runSequentialAdd(items, 0, async () => {}, {
      onProgress: (a, t) => seen.push([a, t]),
    })
    expect(out).toEqual({ nextIndex: 5, error: null, stopped: false })
    expect(seen.at(-1)).toEqual([5, 5])
  })

  it('실패하면 그 항목에서 멈추고, 같은 인덱스부터 이어서 추가한다', async () => {
    const added: string[] = []
    let failOnce = true
    const add = async (item: string) => {
      if (item === 'c' && failOnce) {
        failOnce = false
        throw new Error('boom')
      }
      added.push(item)
    }
    const first = await runSequentialAdd(items, 0, add)
    expect(first.nextIndex).toBe(2)
    expect(first.error).toBeInstanceOf(Error)
    expect(added).toEqual(['a', 'b'])
    const second = await runSequentialAdd(items, first.nextIndex, add)
    expect(second.nextIndex).toBe(5)
    expect(added).toEqual(['a', 'b', 'c', 'd', 'e']) // 중복 추가 없음
  })

  it('중단(닫기)하면 이미 추가된 건은 남고 다음 항목을 추가하지 않는다', async () => {
    const added: string[] = []
    let stop = false
    const out = await runSequentialAdd(
      items,
      0,
      async (item) => {
        added.push(item)
        if (item === 'b') stop = true
      },
      { shouldStop: () => stop }
    )
    expect(out).toMatchObject({ nextIndex: 2, stopped: true })
    expect(added).toEqual(['a', 'b'])
  })

  it('범위를 벗어난 시작 인덱스는 보정한다', async () => {
    expect((await runSequentialAdd(items, 99, async () => {})).nextIndex).toBe(5)
    expect((await runSequentialAdd([], 0, async () => {})).nextIndex).toBe(0)
  })
})

describe('가져오기 검증 결과', () => {
  const categories = { income: {}, expense: {}, payment: {}, asset: {} }
  const base = {
    type: '지출',
    amount: 1000,
    date: '2026-12-01',
    category1: '식비',
    category2: '외식',
  }

  it('내역이 빈 행은 오류가 아니고, 행 번호는 헤더 제외 2부터', () => {
    const r = validateTransactionRows(
      [{ ...base, description: '' }, { ...base, amount: '' }, { ...base }],
      categories,
      { skipCategoryValidation: true }
    )
    expect(r.valid).toHaveLength(2)
    expect(r.validRowNumbers).toEqual([2, 4])
    expect(r.invalid.map((i) => i.row)).toEqual([3])
  })

  it('행 사유 문구에 셀 내용이 들어가지 않는다', () => {
    const r = validateTransactionRows([{ ...base, amount: '' }], categories, {
      skipCategoryValidation: true,
    })
    const issue = describeRowIssue(r.invalid[0].row, r.invalid[0].errors)
    expect(issue).toEqual({ row: 2, reason: '금액이 비어 있어요' })
  })

  it('카테고리 가져오기: 같은 대분류의 여러 행은 합치고 대분류·소분류 수를 센다', () => {
    const r = validateCategoryRows([
      { type: '지출', category1: '식비', category2: '외식, 배달' },
      { type: '지출', category1: '식비', category2: '배달, 마트' },
      { type: '수입', category1: '월급', category2: '급여' },
      { type: '지출', category1: '', category2: '' },
    ])
    expect(r.valid).toHaveLength(3)
    expect(r.invalid.map((i) => i.row)).toEqual([5])
    expect(convertToCategoryMap(r.valid, 'expense')).toEqual({ 식비: ['외식', '배달', '마트'] })
    expect(summarizeCategories(r.valid)).toEqual({ category1Count: 2, category2Count: 4 })
  })
})

describe('xlsx 정적 import 금지', () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const full = join(dir, name)
      if (name === 'node_modules' || name === 'dist') return []
      return statSync(full).isDirectory() ? walk(full) : /\.(ts|tsx)$/.test(name) ? [full] : []
    })

  it('packages·apps 소스에 from "xlsx" 정적 import가 없다', () => {
    const files = [...walk('packages'), ...walk('apps/web/src')]
    const offenders = files.filter((f) =>
      /^\s*import\s[^;\n]*from\s+['"]xlsx['"]/m.test(readFileSync(f, 'utf8'))
    )
    expect(offenders).toEqual([])
  })

  it('transactionExporter·transactionValidator에 console 호출이 없다', () => {
    for (const f of [
      'packages/core/src/lib/export/transactionExporter.ts',
      'packages/core/src/lib/import/transactionValidator.ts',
    ]) {
      expect(readFileSync(f, 'utf8')).not.toMatch(/console\./)
    }
  })
})
