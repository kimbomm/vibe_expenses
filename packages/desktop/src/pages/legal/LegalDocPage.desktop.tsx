import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Printer } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { Topbar } from '@vibe/ui-desktop/topbar'
import { cn } from '@vibe/core/lib/utils'
import { LOGIN_PATH, type PublicRouteKey } from '@vibe/core/config/routePaths'
import { LEGAL_DOCS, formatEffectiveDate } from '@vibe/core/config/legalDocs'

/**
 * 이용약관·개인정보 처리방침. 로그인 없이 열리므로 보호 라우트(사이드바 레이아웃) 밖에 있고
 * 상단 바를 직접 가진다. 왼쪽 목차 200px, 본문 폭 680px. 광고·설치·동의 배너 없음.
 */
export function LegalDocPageDesktop({ docKey }: { docKey: PublicRouteKey }) {
  const navigate = useNavigate()
  const location = useLocation()
  const doc = LEGAL_DOCS[docKey]
  const [activeId, setActiveId] = useState(doc.sections[0]?.id)

  // 읽고 있는 조항을 목차에서 강조한다(화면 위쪽에 걸친 조항)
  useEffect(() => {
    const els = doc.sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => !!el)
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting)
        if (hit) setActiveId(hit.target.id)
      },
      { rootMargin: '0px 0px -70% 0px' }
    )
    els.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [doc])

  const goBack = () =>
    location.key !== 'default' ? navigate(-1) : navigate(LOGIN_PATH, { replace: true })

  return (
    <div className="flex min-h-screen flex-col">
      <Topbar
        left={
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={goBack} className="h-11 gap-1 px-4 text-sm">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              돌아가기
            </Button>
            <span className="text-title font-bold">{doc.title}</span>
          </div>
        }
        right={
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="h-11 gap-1 px-4 text-sm"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            인쇄
          </Button>
        }
      />
      <div className="mx-auto flex w-full max-w-[980px] flex-1 gap-10 px-6 py-10">
        <nav aria-label="조항 목차" className="sticky top-10 h-fit w-[200px] flex-none">
          <ul className="space-y-1">
            {doc.sections.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  aria-current={activeId === s.id ? 'true' : undefined}
                  className={cn(
                    'flex min-h-11 items-center rounded-md px-3 py-2 text-body-d focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
                    activeId === s.id
                      ? 'bg-accent font-bold text-primary-ink'
                      : 'text-muted-foreground hover:bg-accent'
                  )}
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <main className="w-[680px] max-w-full break-keep">
          <p className="text-label text-muted-foreground">
            {formatEffectiveDate(doc.effectiveDate)}
            {doc.version ? ` · 버전 ${doc.version}` : ''}
          </p>
          <h1 className="mt-1 text-[28px] leading-9 font-bold">{doc.title}</h1>
          <div className="space-y-8 mt-8">
            {doc.sections.map((section) => (
              <section
                key={section.id}
                id={section.id}
                aria-labelledby={`${section.id}-title`}
                className="scroll-mt-6"
              >
                <h2 id={`${section.id}-title`} className="text-title font-bold">
                  {section.title}
                </h2>
                {section.paragraphs.map((text, i) => (
                  <p key={i} className="mt-2 text-body-m leading-[26px]">
                    {text}
                  </p>
                ))}
              </section>
            ))}
          </div>
        </main>
      </div>
    </div>
  )
}
