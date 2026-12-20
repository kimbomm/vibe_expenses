/**
 * 자산 내보내기 로직
 */

import type { Asset } from '../../types'
import { formatDateToYYYYMMDD } from './dateUtils'
import { formatNumber } from '../utils/format'

/**
 * 자산 헤더 목록 가져오기
 */
export function getAssetExportHeaders(): string[] {
  return ['이름', '대분류', '소분류', '잔액', '통화', '메모', '상태', '생성일시', '수정일시']
}

/**
 * 자산을 Excel 형식으로 변환
 */
export function formatAssetForExport(asset: Asset): Record<string, unknown> {
  return {
    이름: asset.name,
    대분류: asset.category1,
    소분류: asset.category2,
    잔액: formatNumber(asset.balance),
    통화: asset.currency,
    메모: asset.memo || '',
    상태: asset.isActive ? '활성' : '비활성',
    생성일시: asset.createdAt ? formatDateToYYYYMMDD(asset.createdAt) : '',
    수정일시: asset.updatedAt ? formatDateToYYYYMMDD(asset.updatedAt) : '',
  }
}

/**
 * 파일명 생성
 */
export function generateAssetExportFilename(): string {
  const dateStr = formatDateToYYYYMMDD(new Date())
  return `자산현황_${dateStr}.xlsx`
}
