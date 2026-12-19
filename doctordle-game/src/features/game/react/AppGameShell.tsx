import type { ReactNode } from 'react'
import { useUser } from '@clerk/clerk-react'
import AppBottomNav, { appNavItems, type AppGameTab } from './AppBottomNav'
import WardleLogo from '../../../components/brand/WardleLogo'
import { PwaInstallBanner } from '../../notifications/PwaInstallBanner'

type AppGameShellProps = {
  activeTab: AppGameTab
  canOpenLearn: boolean
  onChangeTab: (tab: AppGameTab) => void
  children: ReactNode
  showPwaInstallBannerAfterCase: boolean
  pwaInstallResetKey?: number
  organizationName?: string | null
}

export default function AppGameShell({
  activeTab,
  canOpenLearn,
  onChangeTab,
  children,
  showPwaInstallBannerAfterCase,
  pwaInstallResetKey,
  organizationName,
}: AppGameShellProps) {
  const { isLoaded, user } = useUser()
  const contentWidthClass =
    activeTab === 'learn' ? 'max-w-none' : activeTab === 'play' ? 'max-w-[1160px]' : 'max-w-5xl'

  return (
    <div className="group/shell flex h-[100dvh] min-h-0 flex-col overflow-hidden bg-[var(--wardle-color-charcoal)] text-[var(--wardle-color-mint)]">
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside className="hidden w-[244px] shrink-0 border-r border-white/10 bg-[var(--wardle-color-charcoal)] px-4 pb-5 pt-4 lg:flex lg:flex-col">
          <div className="mb-4 flex items-center justify-between">
            <WardleLogo size="sm" />
          </div>

          <nav aria-label="Game tabs" className="space-y-2">
            {appNavItems.map((item) => {
              const disabled = item.id === 'learn' && !canOpenLearn
              const isActive = activeTab === item.id

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  disabled={disabled}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full items-center gap-3 rounded-[18px] border px-4 py-3 text-left transition ${
                    isActive
                      ? 'border-[rgba(0,180,166,0.38)] bg-[rgba(0,180,166,0.14)] text-[var(--wardle-color-teal)] shadow-[0_12px_34px_rgba(0,180,166,0.12)]'
                      : 'border-transparent text-white/58 hover:border-white/10 hover:bg-white/[0.06] hover:text-white/78'
                  } disabled:cursor-not-allowed disabled:opacity-35`}
                >
                  <span aria-hidden="true" className="text-xl leading-none">
                    {item.icon}
                  </span>
                  <span className="text-sm font-bold">{item.label}</span>
                </button>
              )
            })}
          </nav>

          {isLoaded && user ? <button type="button" onClick={() => onChangeTab('settings')} className="mt-auto flex min-w-0 items-center gap-3 rounded-2xl border border-[rgba(0,180,166,0.24)] bg-[#151d2d] p-3 text-left transition hover:border-[rgba(0,180,166,0.55)] hover:text-[var(--wardle-color-teal)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--wardle-color-teal)]" aria-label="Open account settings">
            {user.imageUrl ? <img src={user.imageUrl} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" /> : <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--wardle-color-teal)]/20 text-sm font-black text-[var(--wardle-color-teal)]">{initials(user.fullName ?? user.firstName ?? user.username)}</span>}
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-white">{user.fullName ?? user.firstName ?? user.username ?? 'Account'}</span>{user.username ? <span className="block truncate text-xs text-white/50">@{user.username}</span> : null}{organizationName ? <span className="block truncate text-[11px] text-white/40">{organizationName}</span> : null}</span>
            <span aria-hidden="true" className="text-lg text-white/40">›</span>
          </button> : null}
        </aside>

        <main className="flex min-w-0 flex-1 basis-0 flex-col overflow-hidden">
          <div className="flex min-h-0 flex-1 basis-0 items-stretch overflow-hidden px-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] sm:px-3 sm:pt-[calc(env(safe-area-inset-top)+0.75rem)] lg:px-6 lg:pb-6 lg:pt-[calc(env(safe-area-inset-top)+1.5rem)]">
            <div
              className={`mx-auto flex min-h-0 w-full ${contentWidthClass} flex-1 basis-0 items-stretch overflow-hidden`}
            >
              {children}
            </div>
          </div>

          <footer className="wardle-bottom-nav-shell lg:hidden">
            <AppBottomNav
              activeTab={activeTab}
              canOpenLearn={canOpenLearn}
              onChangeTab={onChangeTab}
            />
          </footer>
        </main>
      </div>
      <PwaInstallBanner
        activeTab={activeTab}
        completed={showPwaInstallBannerAfterCase}
        resetKey={pwaInstallResetKey}
      />
    </div>
  )
}

function initials(value: string | null | undefined) {
  const parts = value?.trim().split(/\s+/).filter(Boolean) ?? []
  return (parts.slice(0, 2).map((part) => part[0]).join('') || 'W').toUpperCase()
}
