// QA·디자인 점검용 에뮬레이터 테스트 데이터. 에뮬레이터 모드 개발 서버(pnpm dev:web:emulator)의
// 브라우저에서만 쓴다. 사용법은 docs/qa/2026-12-22-stage3-emulator.md 참고.
//   const m = await import('/@fs/<저장소 절대경로>/scripts/qa/seed-emulator.ts')
//   await m.seedAll()   // owner·editor·viewer 계정, 가계부 2개, 거래·자산·이모지 카테고리, 초대·수락
import { auth } from '../../packages/core/src/firebase/config'
import { useLedgerStore } from '../../packages/core/src/entities/ledger/model/store'
import { useTransactionStore } from '../../packages/core/src/entities/transaction/model/store'
import { useAssetStore } from '../../packages/core/src/entities/asset/model/store'
import { setCategoryGroup } from '../../packages/core/src/entities/category/api/categoryApi'
import {
  createInvitation,
  getInvitationsByEmail,
  acceptInvitation,
} from '../../packages/core/src/entities/invitation/api/invitationApi'
import { EXPENSE_CATEGORIES } from '../../packages/core/src/config/categories'

type Login = (name: string) => Promise<unknown>
const login = (name: string) => (window as unknown as { __login: Login }).__login(name)

function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}
const d = (y: number, m: number, day: number, h = 12) => new Date(y, m - 1, day, h, 0, 0)

export async function seedAll() {
  // 1. owner: 가계부 2개
  await login('owner')
  const u = auth.currentUser!
  const ls = useLedgerStore.getState()
  const idA = await ls.addLedger(
    { name: '우리집 가계부', description: 'QA 메인', currency: 'KRW' },
    u.uid,
    u.email!,
    'owner'
  )
  const idB = await ls.addLedger(
    { name: '여행 경비', description: 'QA 두 번째', currency: 'KRW' },
    u.uid,
    u.email!,
    'owner'
  )

  // 2. 이모지 카테고리 (운영 카테고리에 이모지가 있다)
  const expense: Record<string, string[]> = {
    '🍚 식비': ['외식', '배달', '장보기'],
    '☕️ 카페': ['아메리카노', '디저트'],
  }
  for (const [k, v] of Object.entries(EXPENSE_CATEGORIES)) if (k !== '식비') expense[k] = [...v]
  for (const id of [idA, idB]) await setCategoryGroup(id, 'expense', expense)

  // 3. 거래
  const ts = useTransactionStore.getState()
  const rand = rng(7)
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)]
  const exp: Array<[string, string, string]> = [
    ['🍚 식비', '외식', '점심 김치찌개'],
    ['🍚 식비', '배달', ''],
    ['🍚 식비', '장보기', '마트 장보기'],
    ['☕️ 카페', '아메리카노', '아메리카노'],
    ['☕️ 카페', '디저트', ''],
    ['교통', '대중교통', '지하철'],
    ['교통', '택시', '택시 야간 할증이 붙은 아주 긴 설명이 들어간 내역 이름입니다'],
    ['생활', '생필품', '휴지'],
    ['문화/여가', '구독 서비스', '넷플릭스'],
  ]
  const add = (
    ledgerId: string,
    type: 'income' | 'expense',
    amount: number,
    date: Date,
    c1: string,
    c2: string,
    description: string,
    memo?: string
  ) =>
    ts.addTransaction(
      {
        ledgerId,
        type,
        amount,
        date,
        category1: c1,
        category2: c2,
        ...(type === 'expense' ? { paymentMethod1: '신용카드', paymentMethod2: '신한' } : {}),
        description,
        ...(memo ? { memo } : {}),
      },
      u.uid,
      { refetch: false }
    )

  // 2025-06 ~ 2026-12, 월마다 급여 + 지출 3~4건. 1년보다 오래된 거래(2025-12-22 이전) 포함
  for (let i = 0; i < 19; i++) {
    const y = 2025 + Math.floor((5 + i) / 12)
    const m = ((5 + i) % 12) + 1
    await add(idA, 'income', 3200000, d(y, m, 10), '급여소득', '월급', '월급')
    const n = 3 + Math.floor(rand() * 2)
    for (let k = 0; k < n; k++) {
      const [c1, c2, desc] = pick(exp)
      const amt = Math.round((3000 + rand() * 90000) / 100) * 100
      await add(idA, 'expense', amt, d(y, m, 1 + Math.floor(rand() * 27)), c1, c2, desc)
    }
  }
  // 이번 달(2026-12) 달력 점검용
  await add(idA, 'expense', 12345678, d(2026, 12, 15), '문화/여가', '여행', '해외여행 항공권')
  await add(idA, 'expense', 1234567, d(2026, 12, 8), '주거/통신', '월세/관리비', '월세')
  await add(idA, 'income', 99999999, d(2026, 12, 20), '사업소득', '사업 매출', '사업 매출 큰 금액')
  await add(idA, 'expense', 500, d(2026, 12, 3), '☕️ 카페', '아메리카노', '500원 껌')
  // 하루에 여러 건 (12/18 에 8건)
  const day = [4500, 12000, 38000, 1500, 250000, 7800, 64000, 990]
  for (let i = 0; i < day.length; i++) {
    const [c1, c2, desc] = exp[i % exp.length]
    await add(idA, i === 4 ? 'income' : 'expense', day[i], d(2026, 12, 18, 8 + i), i === 4 ? '기타소득' : c1, i === 4 ? '환급' : c2, desc)
  }
  // 내역이 빈 거래
  await add(idA, 'expense', 15000, d(2026, 12, 21), '🍚 식비', '외식', '')
  await add(idA, 'expense', 3300, d(2026, 12, 21, 15), '교통', '대중교통', '', '메모만 있는 거래')
  await add(idA, 'expense', 22000, d(2026, 12, 22), '☕️ 카페', '디저트', '')
  await add(idA, 'income', 50000, d(2026, 12, 22, 9), '기타소득', '용돈', '용돈')
  // 1년보다 오래된 거래 (검색 직접 선택 기간용)
  await add(idA, 'expense', 77000, d(2025, 3, 5), '교통', '택시', '오래된 택시비')
  await add(idA, 'expense', 31000, d(2025, 1, 14), '🍚 식비', '외식', '오래된 외식')
  // 가계부 B
  for (let i = 0; i < 8; i++) {
    await add(idB, 'expense', 10000 * (i + 1) + 300, d(2026, 12, 1 + i * 3), '문화/여가', '여행', `여행 ${i + 1}`)
  }
  await add(idB, 'income', 1000000, d(2026, 12, 2), '기타소득', '선물', '회비')

  // 4. 자산
  const as = useAssetStore.getState()
  const asset = (name: string, c1: string, c2: string, balance: number, memo?: string) =>
    as.addAsset(
      { ledgerId: idA, name, category1: c1, category2: c2, balance, memo, isActive: true },
      u.uid
    )
  await asset('주거래 통장', '현금성자산', '입출금 계좌', 1234567)
  await asset('비상금 적금', '현금성자산', '저축 예금', 25000000)
  await asset('삼성전자 주식', '투자자산', '주식', 52000000, '장기 보유')
  await asset('아파트', '투자자산', '부동산', 1234567890)
  await asset('신한 카드', '부채', '신용카드', 450000)
  await asset('전세 대출', '부채', '대출', 150000000)

  // 5. 초대와 수락
  for (const [name, role] of [
    ['editor', 'editor'],
    ['viewer', 'viewer'],
  ] as const) {
    await login('owner')
    await createInvitation(idA, '우리집 가계부', `${name}@example.test`, role, u.uid, 'owner')
    await createInvitation(idB, '여행 경비', `${name}@example.test`, role, u.uid, 'owner')
    await login(name)
    const me = auth.currentUser!
    const invs = await getInvitationsByEmail(`${name}@example.test`)
    for (const inv of invs) if (inv.status === 'pending') await acceptInvitation(inv.id, me.uid, name)
  }
  await login('owner')
  return { idA, idB }
}
