import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Loader2 } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { GoogleIcon } from '@vibe/ui-desktop/shared-ui/GoogleIcon'
import { ROUTES } from '@vibe/core/config/routes'
import { useLogin } from '@vibe/core/hooks/useLogin'

const LINK_CLASS =
  'inline-flex min-h-touch-min items-center rounded-sm px-1 text-primary-ink underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden'

/** 로그인. 왼쪽 브랜드 면 + 오른쪽 로그인. 광고·설치·푸시·동의 안내를 두지 않는다 */
export function LoginPageDesktop() {
  const navigate = useNavigate()
  const { login, signingIn, error, checking, target } = useLogin()

  // 로그인되면 마지막 가계부 홈(없으면 첫 가계부 만들기 빈 상태)으로 간다
  useEffect(() => {
    if (target) navigate(target, { replace: true })
  }, [target, navigate])

  if (checking) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <img src="/favicon.svg" alt="" className="h-16 w-16 rounded-2xl" />
        <span className="sr-only" role="status">
          로그인 상태를 확인하고 있어요
        </span>
      </main>
    )
  }

  return (
    <main className="flex min-h-screen">
      <section className="flex max-w-[640px] flex-1 flex-col justify-between bg-hero p-14 text-white">
        <div className="flex items-center gap-3">
          <img src="/favicon.svg" alt="" className="h-10 w-10 rounded-xl" />
          <span className="text-[20px] font-bold">한지갑</span>
        </div>
        <div>
          <h2 className="text-[36px] leading-[48px] font-bold">
            함께 쓰는 가계부,
            <br />
            쓰기 쉬운 가계부
          </h2>
          <p className="mt-4 max-w-[420px] text-body-m break-keep text-white/85">
            거래를 기록하고, 가족·룸메이트와 같은 가계부를 나눠 보세요. 금액과 내용은 암호화해서
            저장해요.
          </p>
        </div>
        <p className="text-label text-white/70">© 한지갑</p>
      </section>

      <section className="grid flex-1 place-items-center p-6">
        <div className="w-[380px] max-w-full">
          <h1 className="text-[24px] leading-8 font-bold">시작하기</h1>
          <p className="mt-1 mb-6 text-body-d text-muted-foreground">Google 계정으로 로그인해요.</p>
          {error ? (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-lg border border-expense p-3 text-body-d"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 flex-none text-expense" aria-hidden="true" />
              <div>
                <p className="font-bold">{error.title}</p>
                <p className="mt-0.5 text-muted-foreground">{error.description}</p>
              </div>
            </div>
          ) : null}
          <Button
            variant="outline"
            onClick={login}
            disabled={signingIn}
            aria-busy={signingIn || undefined}
            className="h-11 w-full border-muted-foreground text-body-m font-bold"
          >
            {signingIn ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                로그인하는 중이에요
              </>
            ) : (
              <>
                <GoogleIcon className="h-5 w-5" />
                {error ? '다시 시도' : 'Google로 계속하기'}
              </>
            )}
          </Button>
          <p className="mt-4 text-caption text-muted-foreground">
            계속하면 아래 내용에 동의하는 것으로 봐요.
          </p>
          <nav aria-label="약관" className="-ml-1 flex text-caption">
            <Link to={ROUTES.terms()} className={LINK_CLASS}>
              이용약관
            </Link>
            <Link to={ROUTES.privacy()} className={LINK_CLASS}>
              개인정보 처리방침
            </Link>
          </nav>
        </div>
      </section>
    </main>
  )
}
