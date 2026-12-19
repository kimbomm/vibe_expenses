/**
 * 가져오기 "확인이 필요한 행" 안내 문구
 *
 * 문구에는 행 번호와 사유만 담는다. 셀 내용(금액·내역·메모)은 넣지 않는다
 */

export interface RowErrorLike {
  field: string
  message: string
}

export interface ImportIssue {
  /** 엑셀 행 번호(헤더 제외 첫 데이터 행 = 2) */
  row: number
  /** 예: "금액이 비어 있어요" (UI가 "14행 " 뒤에 붙인다) */
  reason: string
}

function reasonOf(error: RowErrorLike): string {
  const missing = error.message.includes('필수')
  switch (error.field) {
    case 'type':
      return '타입이 수입·지출(income·expense)이 아니에요'
    case 'amount':
      return missing ? '금액이 비어 있어요' : '금액이 0보다 큰 숫자가 아니에요'
    case 'date':
      return missing ? '날짜가 비어 있어요' : '날짜 형식을 읽을 수 없어요'
    case 'category1':
      return '대분류가 비어 있어요'
    case 'category2':
      return missing ? '소분류가 비어 있어요' : '소분류를 읽을 수 없어요'
    case 'category':
      return '없는 카테고리예요'
    case 'paymentMethod':
      return '없는 결제수단이에요'
    default:
      return '내용을 확인해 주세요'
  }
}

/** 한 행의 검증 오류들을 사유 한 줄로 합친다(중복 제거) */
export function describeRowIssue(row: number, errors: RowErrorLike[]): ImportIssue {
  const reasons = [...new Set(errors.map(reasonOf))]
  return { row, reason: reasons.join(', ') || '내용을 확인해 주세요' }
}

export function toImportIssues(
  invalid: Array<{ row: number; errors: RowErrorLike[] }>
): ImportIssue[] {
  return invalid.map((item) => describeRowIssue(item.row, item.errors))
}
