/**
 * Excel 파일 생성 유틸리티
 *
 * xlsx(SheetJS)는 정적으로 가져오지 않고, 파일을 만들 때 import()로 내려받는다
 */

/**
 * 데이터 배열을 Excel Blob으로 변환
 */
export async function generateExcel(
  data: Record<string, unknown>[],
  headers: string[],
  sheetName: string,
  /** 천 단위 서식(#,##0)을 적용할 숫자 열 머리글 */
  numberHeaders: string[] = []
): Promise<Blob> {
  const XLSX = await import('xlsx')
  // 헤더를 포함한 데이터 생성
  const worksheetData = data.map((row) => {
    const rowData: Record<string, unknown> = {}
    headers.forEach((header) => {
      rowData[header] = row[header] ?? ''
    })
    return rowData
  })

  // 워크시트 생성
  const ws = XLSX.utils.json_to_sheet(worksheetData, { header: headers })

  // 숫자 열은 천 단위 서식을 준다(값은 숫자 그대로라 엑셀에서 합계가 된다)
  headers.forEach((header, col) => {
    if (!numberHeaders.includes(header)) return
    for (let row = 1; row <= worksheetData.length; row++) {
      const cell = ws[XLSX.utils.encode_cell({ r: row, c: col })]
      if (cell && cell.t === 'n') cell.z = '#,##0'
    }
  })

  // 워크북 생성
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheetName)

  // ArrayBuffer로 변환 후 Blob으로 변환
  const arrayBuffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
  return new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

/**
 * Excel 파일 다운로드
 */
export function downloadExcel(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
