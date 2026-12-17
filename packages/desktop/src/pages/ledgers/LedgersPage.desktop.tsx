import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@vibe/ui-desktop/card'
import { Button } from '@vibe/ui-desktop/button'
import { Plus, Wallet, Users, Edit, Trash2, Settings2, Share2 } from 'lucide-react'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { useAuthStore } from '@vibe/core/entities/user/model/store'
import { formatDateString } from '@vibe/core/lib/utils'
import { LedgerFormDesktop as LedgerForm } from '../../features/ledger-create/ui/desktop/LedgerFormDesktop'
import type { Ledger } from '@vibe/core/types'

export function LedgersPageDesktop() {
  const [formOpen, setFormOpen] = useState(false)
  const [editingLedger, setEditingLedger] = useState<Ledger | undefined>()

  const { user } = useAuthStore()
  const { ledgers, loading, addLedger, updateLedger, deleteLedger, fetchLedgers } = useLedgerStore()

  // 사용자 로그인 시 가계부 조회 (페이지 마운트 시)
  useEffect(() => {
    if (!user?.uid) return
    fetchLedgers(user.uid)
  }, [user?.uid, fetchLedgers])

  return (
    <div className="space-y-6">
      <div className="flex flex-row items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">가계부</h1>
          <p className="mt-1 text-muted-foreground">나의 가계부를 관리하세요</p>
        </div>
        {(loading || ledgers.length > 0) && (
          <Button
            size="lg"
            className="w-auto"
            onClick={() => {
              setEditingLedger(undefined)
              setFormOpen(true)
            }}
          >
            <Plus className="mr-2 h-5 w-5" />
            가계부 만들기
          </Button>
        )}
      </div>

      {loading && <div className="text-center text-muted-foreground">가계부를 불러오는 중...</div>}

      {!loading && ledgers.length === 0 && (
        <div className="flex flex-col items-center py-20 text-center">
          <div className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-secondary text-muted-foreground">
            <Wallet className="h-8 w-8" aria-hidden="true" />
          </div>
          <p className="text-title font-bold">첫 가계부를 만들어 보세요</p>
          <p className="mt-1 text-body-d text-muted-foreground">
            가계부를 만들면 거래를 기록하고 가족·룸메이트와 나눠 쓸 수 있어요.
          </p>
          <Button
            className="mt-5"
            onClick={() => {
              setEditingLedger(undefined)
              setFormOpen(true)
            }}
          >
            <Plus className="mr-2 h-5 w-5" />첫 가계부 만들기
          </Button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-6">
        {ledgers.map((ledger) => {
          const isShared = ledger.ownerId !== user?.uid
          const isOwner = ledger.ownerId === user?.uid

          return (
            <Card
              key={ledger.id}
              className={`relative flex flex-col transition-shadow hover:shadow-lg ${
                isShared
                  ? 'border-blue-200 bg-blue-50/30 dark:border-blue-800 dark:bg-blue-950/20'
                  : ''
              }`}
            >
              <CardHeader className="shrink-0">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className={`rounded-lg p-3 ${isShared ? 'bg-blue-100 dark:bg-blue-900/30' : 'bg-primary/10'}`}
                    >
                      {isShared ? (
                        <Share2 className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                      ) : (
                        <Wallet className="h-6 w-6 text-primary-ink" />
                      )}
                    </div>
                    {isShared && (
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-900/50 dark:text-blue-300">
                        공유됨
                      </span>
                    )}
                  </div>
                  {isOwner && (
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditingLedger(ledger)
                          setFormOpen(true)
                        }}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={async () => {
                          if (confirm('정말 삭제하시겠습니까?')) {
                            if (!user?.uid) return
                            try {
                              await deleteLedger(ledger.id, user.uid)
                            } catch (error) {
                              console.error('가계부 삭제 실패:', error)
                              alert('가계부 삭제에 실패했습니다.')
                            }
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  )}
                </div>
                <CardTitle className="mt-4">{ledger.name}</CardTitle>
                {ledger.description && (
                  <p className="text-sm text-muted-foreground">{ledger.description}</p>
                )}
              </CardHeader>
              <CardContent className="flex flex-1 flex-col">
                <div className="flex-1" />
                <div className="space-y-3 mt-auto">
                  <div className="flex flex-col items-end gap-2 text-right">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Users className="h-4 w-4" />
                      <span>{ledger.members.length}명의 멤버</span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      생성일: {formatDateString(ledger.createdAt)}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Link to={`/ledgers/${ledger.id}/dashboard`} className="flex-1">
                      <Button className="w-full">보기</Button>
                    </Link>
                    <Link to={`/ledgers/${ledger.id}/settings/categories`}>
                      <Button variant="outline" size="icon" title="카테고리 설정">
                        <Settings2 className="h-4 w-4" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* 가계부 추가/수정 폼 */}
      <LedgerForm
        open={formOpen}
        onOpenChange={setFormOpen}
        ledger={editingLedger}
        onSubmit={async (data) => {
          if (!user) return

          try {
            if (editingLedger) {
              await updateLedger(editingLedger.id, data)
            } else {
              await addLedger(data, user.uid, user.email || '', user.displayName || '')
            }
            setFormOpen(false)
            setEditingLedger(undefined)
          } catch (error) {
            console.error('가계부 저장 실패:', error)
            alert('가계부 저장에 실패했습니다.')
          }
        }}
      />
    </div>
  )
}
