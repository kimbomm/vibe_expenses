import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { Button } from '@vibe/ui-desktop/button'
import { ArrowLeft } from 'lucide-react'
import { ImportTransactionContentDesktop as ImportTransactionContent } from '../../features/transaction-import/ui/desktop/ImportTransactionContentDesktop'

export function ImportTransactionPageDesktop() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  const navigate = useNavigate()
  const location = useLocation()

  if (!ledgerId) {
    return <div>가계부를 선택해주세요.</div>
  }

  const returnPath =
    (location.state as { returnPath?: string })?.returnPath || `/ledgers/${ledgerId}/transactions`

  return (
    <div className="min-h-screen bg-background">
      {/* 헤더 */}
      <div className="sticky top-0 z-10 border-b bg-background">
        <div className="flex items-center gap-4 px-4 py-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(returnPath)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-lg font-semibold">거래내역 일괄 업로드</h1>
        </div>
      </div>

      {/* 컨텐츠 */}
      <div className="p-4 pb-24">
        <ImportTransactionContent ledgerId={ledgerId} onCancel={() => navigate(returnPath)} />
      </div>
    </div>
  )
}
