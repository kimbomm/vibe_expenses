import { RouterProvider } from 'react-router-dom'
import { router } from './router'

/** apps/web이 import()로 지연 로딩하는 desktop 셸의 진입점 */
export default function DesktopShell() {
  return <RouterProvider router={router} />
}
