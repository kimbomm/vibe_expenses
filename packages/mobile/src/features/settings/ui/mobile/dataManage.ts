/** 설정 > 데이터 관리에서 여는 시트 */
export type DataSheetKey =
  | 'transactionImport'
  | 'categoryImport'
  | 'transactionExport'
  | 'assetExport'

export const DATA_SHEET_KEYS: DataSheetKey[] = [
  'transactionImport',
  'categoryImport',
  'transactionExport',
  'assetExport',
]

/** 가져오기는 editor 이상만 */
export function isImportSheet(key: DataSheetKey): boolean {
  return key === 'transactionImport' || key === 'categoryImport'
}

/** 옛 주소가 넘겨 준 router state에서 시트 키를 읽는다(그 밖의 값은 무시) */
export function readDataSheetState(state: unknown): DataSheetKey | null {
  const value = (state as { dataSheet?: unknown } | null)?.dataSheet
  return DATA_SHEET_KEYS.find((key) => key === value) ?? null
}
