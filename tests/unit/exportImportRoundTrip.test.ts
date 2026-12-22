import { describe, expect, it, vi } from 'vitest'

vi.mock('@vibe/core/firebase/config', () => ({ db: {}, auth: {} }))
import * as XLSX from 'xlsx'
import {
  TRANSACTION_NUMBER_HEADERS,
  formatTransactionForExport,
  getExportHeaders,
} from '../../packages/core/src/lib/export/transactionExporter'
import { generateExcel } from '../../packages/core/src/lib/export/excelGenerator'
import { mapRowColumns } from '../../packages/core/src/lib/import/columnMapper'
import { parseImportAmount } from '../../packages/core/src/lib/import/parseAmount'
import { validateTransactionRow } from '../../packages/core/src/lib/import/transactionValidator'
import { josa } from '../../packages/core/src/lib/utils/josa'
import type { Transaction } from '../../packages/core/src/types'

const categories = { expense: {}, income: {}, payment: {} } as never

function tx(amount: number): Transaction {
  return {
    id: 't1',
    ledgerId: 'l1',
    date: new Date(2026, 11, 20),
    type: 'expense',
    amount,
    category1: '식비',
    category2: '외식',
    paymentMethod1: '카드',
    paymentMethod2: '삼성',
    description: '점심',
    memo: '',
    createdAt: new Date(2026, 11, 20),
  } as Transaction
}

describe('parseImportAmount', () => {
  it('쉼표·공백·원·₩가 붙은 금액을 읽는다', () => {
    expect(parseImportAmount('80,300')).toBe(80300)
    expect(parseImportAmount(' 1,234,567 원 ')).toBe(1234567)
    expect(parseImportAmount('₩5000')).toBe(5000)
    expect(parseImportAmount(12000)).toBe(12000)
  })
  it('숫자가 아니거나 음수면 거부한다', () => {
    for (const v of ['abc', '-500', '1,23', '', '12,34,5', '원', null, undefined]) {
      expect(parseImportAmount(v)).toSatisfy((n: number) => Number.isNaN(n))
    }
  })
  it('검증기는 "0"과 음수를 거부하고 쉼표 금액을 받는다', () => {
    const base = { date: '2026-12-20', type: '지출', category1: '식비', category2: '외식' }
    const opts = { skipCategoryValidation: true }
    expect(validateTransactionRow({ ...base, amount: '80,300' }, 2, categories, opts).valid).toBe(
      true
    )
    expect(validateTransactionRow({ ...base, amount: '-1' }, 2, categories, opts).valid).toBe(false)
    expect(validateTransactionRow({ ...base, amount: 'x' }, 2, categories, opts).valid).toBe(false)
  })
})

describe('내보냄 → 가져옴 왕복', () => {
  it('내보낸 xlsx의 금액이 숫자 셀·천 단위 서식이고, 그대로 가져오면 같은 금액이 된다', async () => {
    const headers = getExportHeaders(false)
    const rows = [tx(80300), tx(1500000)].map((t) => formatTransactionForExport(t, false))
    const blob = await generateExcel(rows, headers, '거래내역', TRANSACTION_NUMBER_HEADERS)

    const wb = XLSX.read(await blob.arrayBuffer(), { type: 'array', cellNF: true })
    const ws = wb.Sheets[wb.SheetNames[0]]
    const amountCol = headers.indexOf('금액')
    const cell = ws[XLSX.utils.encode_cell({ r: 1, c: amountCol })]
    expect(cell.t).toBe('n')
    expect(cell.v).toBe(80300)
    expect(cell.z).toBe('#,##0')

    // 앱의 가져오기와 같은 방식(raw: false)으로 읽는다. 서식 때문에 "80,300" 문자열이 된다
    const parsed = XLSX.utils
      .sheet_to_json(ws, { raw: false, defval: '' })
      .map((r) => mapRowColumns(r as Record<string, unknown>))
    expect(parsed[0].amount).toBe('80,300')
    const results = parsed.map((r, i) =>
      validateTransactionRow(r as never, i + 2, categories, { skipCategoryValidation: true })
    )
    expect(results.every((r) => r.valid)).toBe(true)
    expect(results.map((r) => r.transaction?.amount)).toEqual([80300, 1500000])
  })

  it('읽을 수 없는 금액은 안내 문구로 쓴다', () => {
    expect(formatTransactionForExport(tx(NaN), false)['금액']).toBe('금액을 읽을 수 없어요')
  })
})

describe('josa', () => {
  it('받침에 따라 조사를 고른다', () => {
    expect(josa('오래된', '와/과')).toBe('과')
    expect(josa('커피', '와/과')).toBe('와')
    expect(josa("'점심'", '와/과')).toBe('과')
    expect(josa('멤버', '을/를')).toBe('를')
    expect(josa('김철수', '이/가')).toBe('가')
    expect(josa('밥', '은/는')).toBe('은')
    expect(josa('2024', '와/과')).toBe('와')
    expect(josa('10', '을/를')).toBe('을')
    expect(josa('', '와/과')).toBe('와')
  })
})
