/**
 * Excel 파일 파서
 *
 * xlsx(SheetJS)는 크기가 커서 정적으로 가져오지 않는다. 파일을 읽는 시점에 import()로 내려받는다
 */

import { mapRowColumns } from './columnMapper'

export interface ParsedRow {
  [key: string]: unknown
}

function readAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const data = reader.result
      if (data instanceof ArrayBuffer) resolve(data)
      else reject(new Error('파일을 읽을 수 없습니다.'))
    }
    reader.onerror = () => reject(new Error('파일 읽기 실패'))
    reader.readAsArrayBuffer(file)
  })
}

/**
 * Excel 파일을 파싱하여 행 배열로 변환
 */
export async function parseExcelFile(file: File): Promise<ParsedRow[]> {
  const [buffer, XLSX] = await Promise.all([readAsArrayBuffer(file), import('xlsx')])

  const workbook = XLSX.read(buffer, { type: 'array' })
  const firstSheetName = workbook.SheetNames[0]
  if (!firstSheetName) throw new Error('시트를 찾을 수 없습니다.')

  const sheet = workbook.Sheets[firstSheetName]
  const rows = XLSX.utils.sheet_to_json(sheet, {
    raw: false, // 날짜는 문자열로 파싱
    defval: '', // 빈 셀은 빈 문자열로
  })

  // 컬럼명을 영문으로 매핑
  return rows.map((row) => mapRowColumns(row as Record<string, unknown>))
}
