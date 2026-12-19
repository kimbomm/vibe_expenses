/**
 * 가져오기 샘플 파일 (apps/web/public/samples 의 정적 파일)
 */

export type SampleKind = 'transaction' | 'category'

export const SAMPLE_FILES: Record<SampleKind, { href: string; filename: string }> = {
  transaction: { href: '/samples/거래내역_샘플_한글.xlsx', filename: '거래내역_샘플.xlsx' },
  category: { href: '/samples/카테고리_샘플.xlsx', filename: '카테고리_샘플.xlsx' },
}

/** 샘플 파일을 브라우저 다운로드로 받는다 */
export function downloadSampleFile(kind: SampleKind): void {
  const { href, filename } = SAMPLE_FILES[kind]
  const link = document.createElement('a')
  link.href = href
  link.download = filename
  link.click()
}
