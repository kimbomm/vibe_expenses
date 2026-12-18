import type { PublicRouteKey } from './routePaths'

/**
 * 이용약관·개인정보 처리방침 문서 데이터. 두 셸의 문서 화면이 함께 쓴다.
 * 본문은 growth·법무가 쓴다. 지금은 구조(제목, 시행일, 조항 목차)만 있고 본문은 자리 문구다.
 * 시행일·버전·조항은 이 파일만 바꾸면 화면에 반영된다.
 */
export interface LegalSection {
  /** 목차 이동용 앵커 id */
  id: string
  title: string
  /** 문단. 한 문단이 한 줄로 길게 이어지지 않도록 문장 단위로 나눠 쓴다 */
  paragraphs: string[]
}

export interface LegalDoc {
  title: string
  /** 'YYYY-MM-DD'. 정해지기 전에는 null */
  effectiveDate: string | null
  /** 정해지기 전에는 null */
  version: string | null
  sections: LegalSection[]
}

const PLACEHOLDER = ['본문을 준비하고 있어요.']

export const LEGAL_DOCS: Record<PublicRouteKey, LegalDoc> = {
  terms: {
    title: '이용약관',
    effectiveDate: null,
    version: null,
    sections: [
      { id: 'article-1', title: '제1조 (목적)', paragraphs: PLACEHOLDER },
      { id: 'article-2', title: '제2조 (정의)', paragraphs: PLACEHOLDER },
      { id: 'article-3', title: '제3조 (서비스의 제공)', paragraphs: PLACEHOLDER },
      { id: 'article-4', title: '제4조 (이용자의 의무)', paragraphs: PLACEHOLDER },
    ],
  },
  privacy: {
    title: '개인정보 처리방침',
    effectiveDate: null,
    version: null,
    sections: [
      { id: 'article-1', title: '제1조 (수집하는 개인정보)', paragraphs: PLACEHOLDER },
      { id: 'article-2', title: '제2조 (이용 목적)', paragraphs: PLACEHOLDER },
      { id: 'article-3', title: '제3조 (보관 기간)', paragraphs: PLACEHOLDER },
      { id: 'article-4', title: '제4조 (이용자의 권리)', paragraphs: PLACEHOLDER },
    ],
  },
}

/** 시행일 표시 문구. 정해지기 전에는 자리 문구 */
export function formatEffectiveDate(date: string | null): string {
  if (!date) return '시행일 준비 중'
  const [y, m, d] = date.split('-').map(Number)
  return `${y}년 ${m}월 ${d}일 시행`
}
