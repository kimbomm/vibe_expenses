import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ROUTES } from '@vibe/core/config/routes'
import { ScreenLoading } from '../../shared/ScreenLoading'
import { SELECTED_ASSET_PARAM } from './AssetsPage.desktop'

/**
 * 옛 주소(`…/assets/:assetId`)의 입구. PC는 상세가 목록 옆 패널이라 화면이 따로 없다.
 * 자산 목록으로 옮겨 가서 그 자산의 상세를 연다
 */
export function AssetDetailPageDesktop() {
  const { ledgerId, assetId } = useParams<{ ledgerId: string; assetId: string }>()
  const navigate = useNavigate()

  useEffect(() => {
    if (!ledgerId) return
    const list = ROUTES.assets({ ledgerId })
    navigate(assetId ? `${list}?${SELECTED_ASSET_PARAM}=${encodeURIComponent(assetId)}` : list, {
      replace: true,
    })
  }, [ledgerId, assetId, navigate])

  return <ScreenLoading />
}
