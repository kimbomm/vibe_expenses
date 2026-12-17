import { useLocation, useNavigate } from 'react-router-dom'
import { AppBar } from '@vibe/ui-mobile/AppBar'
import { LOGIN_PATH, type PublicRouteKey } from '@vibe/core/config/routePaths'
import { LEGAL_DOCS, formatEffectiveDate } from '@vibe/core/config/legalDocs'

/**
 * 이용약관·개인정보 처리방침. 로그인 없이 열리므로 보호 라우트(레이아웃) 밖에 있고
 * 앱 바를 직접 가진다. 광고·설치·동의 배너 없음. 본문은 growth가 legalDocs에 채운다.
 */
export function LegalDocPageMobile({ docKey }: { docKey: PublicRouteKey }) {
  const navigate = useNavigate()
  const location = useLocation()
  const doc = LEGAL_DOCS[docKey]

  // 링크로 들어왔으면 이전 화면, 주소를 직접 열었으면 로그인(로그인돼 있으면 홈으로 보낸다)
  const goBack = () =>
    location.key !== 'default' ? navigate(-1) : navigate(LOGIN_PATH, { replace: true })

  return (
    <div className="flex min-h-dvh flex-col">
      <AppBar variant="stack" title={doc.title} onBack={goBack} />
      <main className="flex-1 px-5 pt-5 pb-[max(32px,env(safe-area-inset-bottom))]">
        <h1 className="text-title-lg font-bold">{doc.title}</h1>
        <p className="mt-1 text-label text-muted-foreground">
          {formatEffectiveDate(doc.effectiveDate)}
          {doc.version ? ` · 버전 ${doc.version}` : ''}
        </p>
        <div className="space-y-6 mt-6 max-w-[680px] break-keep">
          {doc.sections.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`}>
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
  )
}
