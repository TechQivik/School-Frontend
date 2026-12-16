import { useParams } from 'react-router-dom'
import PageHeader from '../../components/common/PageHeader'
import { NoAccess, usePerm, useTenant } from '../../components/common/ui'

export default function DynamicModulePage() {
  const { moduleKey, screenKey } = useParams()
  const tenant = useTenant()
  const { can, loaded } = usePerm(moduleKey)
  const moduleName = tenant?.moduleLabels?.[moduleKey] || moduleKey
  const screen = tenant?.moduleScreens?.[moduleKey]?.find(item => item.key === screenKey && item.isActive)
  const title = screen?.name || moduleName
  const hasModule = tenant?.modules?.includes(moduleKey)

  return <>
    <PageHeader title={title} description={screen ? moduleName : 'School module'} />
    {!loaded
      ? <section className="panel"><div className="notification-loading">Loading module access…</div></section>
      : !hasModule || !can('view')
      ? <NoAccess what={title} />
      : screenKey && !screen
        ? <section className="panel"><div className="empty-state">This screen is inactive or is no longer available.</div></section>
        : <section className="panel"><div className="empty-state">This screen is associated with {moduleName}. Its feature workspace needs to be implemented in the application.</div></section>}
  </>
}
