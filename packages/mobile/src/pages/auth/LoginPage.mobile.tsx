import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Check, Lock } from 'lucide-react'
import { Button } from '@vibe/ui-mobile/Button'
import { GoogleIcon } from '@vibe/ui-mobile/GoogleIcon'
import { ROUTES } from '@vibe/core/config/routes'
import { useLogin } from '@vibe/core/hooks/useLogin'

const LINK_CLASS =
  'inline-flex min-h-touch-min items-center px-2 text-primary-ink underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden'

/** 로그인. 탭 바 없는 단독 화면. 광고·설치·푸시·동의 안내를 두지 않는다 */
export function LoginPageMobile() {
  const navigate = useNavigate()
  const { login, signingIn, error, checking, target } = useLogin()

  // 로그인되면 마지막 가계부 홈(없으면 첫 가계부 만들기 빈 상태)으로 간다
  useEffect(() => {
    if (target) navigate(target, { replace: true })
  }, [target, navigate])

  // 이미 로그인됐거나 확인 중이면 로그인 화면을 보이지 않고 앱 아이콘만 둔다
  if (checking) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        <img src="/favicon.svg" alt="" className="h-16 w-16 rounded-2xl" />
        <span className="sr-only" role="status">
          로그인 상태를 확인하고 있어요
        </span>
      </main>
    )
  }

  return (
    <main className="flex min-h-dvh flex-col px-6 pt-[env(safe-area-inset-top)] pb-[max(24px,env(safe-area-inset-bottom))]">
      <div className="flex flex-1 flex-col items-center justify-center gap-5 py-8 text-center">
        <img src="/favicon.svg" alt="" className="h-[72px] w-[72px] rounded-[20px]" />
        <div>
          <h1 className="text-[28px] leading-9 font-bold">한지갑</h1>
          <p className="mt-2 text-body-m text-muted-foreground">함께 쓰는 가계부</p>
        </div>
        <ul className="mt-2 flex flex-col gap-2 text-body-d text-muted-foreground">
          <li className="flex items-center justify-center gap-2">
            <Check className="h-4 w-4 flex-none text-primary-ink" aria-hidden="true" />
            금액만 누르고 카테고리만 고르면 끝
          </li>
          <li className="flex items-center justify-center gap-2">
            <Lock className="h-4 w-4 flex-none text-primary-ink" aria-hidden="true" />
            금액과 내용은 암호화해서 저장해요
          </li>
        </ul>
        {error ? (
          <section
            role="alert"
            className="w-full rounded-2xl border border-expense bg-card p-4 text-left"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 flex-none text-expense" aria-hidden="true" />
              <div className="text-body-d">
                <p className="font-bold">{error.title}</p>
                <p className="mt-0.5 text-muted-foreground">{error.description}</p>
              </div>
            </div>
          </section>
        ) : null}
      </div>

      <Button
        variant="outline"
        block
        loading={signingIn}
        onClick={login}
        className="h-[52px] border-muted-foreground text-body-m"
      >
        {signingIn ? (
          '로그인하는 중이에요'
        ) : (
          <>
            <GoogleIcon className="h-5 w-5" />
            {error ? '다시 시도' : 'Google로 계속하기'}
          </>
        )}
      </Button>
      <p className="mt-3 text-center text-caption text-muted-foreground">
        계속하면 아래 내용에 동의하는 것으로 봐요.
      </p>
      <nav aria-label="약관" className="flex justify-center text-caption">
        <Link to={ROUTES.terms()} className={LINK_CLASS}>
          이용약관
        </Link>
        <Link to={ROUTES.privacy()} className={LINK_CLASS}>
          개인정보 처리방침
        </Link>
      </nav>
    </main>
  )
}
