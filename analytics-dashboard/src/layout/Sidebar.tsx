import { NavLink } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  BookOpen,
  BrainCircuit,
  ClipboardList,
  FileText,
  GitMerge,
  GitPullRequest,
  Home,
  Layers3,
  Network,
  PenLine,
  Send,
  Sparkles,
  Stethoscope,
  type LucideIcon,
} from 'lucide-react';
import type { DiagnosisWorkspaceSidebarNavigation } from './SidebarNavigationContext';
import type { WorkspaceWorkflowId } from '../features/editorial/workspace/viewModels/workflowNavigationViewModel';

const editorialNavigationItems = [
  { to: '/editorial', label: 'Editorial', icon: PenLine },
  { to: '/editorial/workspace', label: 'Workspace Queue', icon: Layers3 },
  { to: '/editorial/inbox', label: 'Review Inbox', icon: ClipboardList },
  { to: '/editorial/coverage', label: 'Coverage Dashboard', icon: BarChart3 },
  { to: '/editorial/planner', label: 'Curriculum Planner', icon: BookOpen },
  { to: '/editorial/differentials', label: 'Differentials', icon: GitMerge },
  { to: '/editorial/registry-candidates', label: 'Registry Queue', icon: GitPullRequest },
];

const administrationNavigationItems = [
  { to: '/', label: 'Overview', icon: Home, end: true },
  { to: '/cases', label: 'Cases', icon: Activity },
  { to: '/generate', label: 'Generate Cases', icon: Sparkles },
  { to: '/publish', label: 'Publish', icon: Send },
  { to: '/diagnosis-graph/candidates', label: 'Graph', icon: Network },
  { to: '/analytics', label: 'Analytics', icon: BrainCircuit },
];

type SidebarProps = {
  collapsed: boolean;
  onToggle: () => void;
  canAccessEditorial: boolean;
  canAccessAdminOps: boolean;
  diagnosisNavigation?: DiagnosisWorkspaceSidebarNavigation | null;
};

function NavigationGroup({
  title,
  collapsed,
  items,
}: {
  title: string;
  collapsed: boolean;
  items: Array<{ to: string; label: string; icon: LucideIcon; end?: boolean }>;
}) {
  if (!items.length) {
    return null;
  }

  return (
    <div className="flex shrink-0 gap-1 md:block md:space-y-0.5">
      {!collapsed ? (
        <p className="hidden px-3 pt-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400 md:block">
          {title}
        </p>
      ) : null}
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            [
              'flex min-w-fit items-center rounded-lg px-3 py-2 text-sm font-medium transition md:py-1.5',
              collapsed ? 'justify-center' : 'gap-2 md:gap-3',
              isActive
                ? 'bg-[var(--color-teal)]/12 text-[var(--color-teal)] ring-1 ring-[var(--color-teal)]/30'
                : 'text-slate-400 hover:bg-white/5 hover:text-slate-100',
            ].join(' ')
          }
        >
          <item.icon
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold ${
              collapsed
                ? 'border-[var(--color-navy-border)] bg-white/5 p-1.5'
                : 'border-[var(--color-navy-border)] bg-white/5 p-1.5'
            }`}
            aria-hidden="true"
          />
          {!collapsed && <span className="whitespace-nowrap">{item.label}</span>}
        </NavLink>
      ))}
    </div>
  );
}

export default function Sidebar({
  collapsed,
  onToggle,
  canAccessEditorial,
  canAccessAdminOps,
  diagnosisNavigation,
}: SidebarProps) {
  const editorialItems = canAccessEditorial ? editorialNavigationItems : [];
  const administrationItems = canAccessAdminOps
    ? administrationNavigationItems
    : [];

  return (
    <aside
      className={`shrink-0 border-b border-[var(--color-navy-border)] bg-[var(--color-navy-mid)] transition-all duration-200 md:border-b-0 md:border-r ${
        collapsed ? 'md:w-20' : 'md:w-64'
      }`}
    >
      <div
        className={`border-b border-[var(--color-navy-border)] ${collapsed ? 'px-3 py-2 md:py-3' : 'px-3 py-2 md:px-4 md:py-3'}`}
      >
        <div className="flex items-center justify-between gap-2">
          {collapsed ? (
            <h1 className="text-sm font-semibold text-[var(--color-teal)]">WD</h1>
          ) : (
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">
                Editorial Console
              </p>
              <h1 className="mt-1 text-lg font-semibold text-slate-100">
                Wardle
              </h1>
            </div>
          )}

          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden rounded-lg border border-[var(--color-navy-border)] bg-white/5 px-2 py-1 text-xs font-semibold text-slate-300 transition hover:bg-white/10 md:inline-flex"
          >
            {collapsed ? '>>' : '<<'}
          </button>
        </div>
      </div>

      <nav
        className={
          diagnosisNavigation
            ? 'grid grid-cols-2 gap-2 px-2 py-2 sm:grid-cols-3 md:block md:space-y-3 md:px-3 md:py-3'
            : 'flex gap-2 overflow-x-auto px-2 py-2 md:block md:space-y-3 md:px-3 md:py-3'
        }
      >
        {diagnosisNavigation ? (
          <DiagnosisNavigation
            collapsed={collapsed}
            navigation={diagnosisNavigation}
          />
        ) : (
          <>
            <NavigationGroup
              title="Editorial"
              collapsed={collapsed}
              items={editorialItems}
            />
            <NavigationGroup
              title="Administration"
              collapsed={collapsed}
              items={administrationItems}
            />
          </>
        )}
      </nav>
    </aside>
  );
}

const diagnosisWorkflowIcons: Record<WorkspaceWorkflowId, LucideIcon> = {
  reviewQueue: ClipboardList,
  overview: Home,
  teaching: BookOpen,
  reasoning: BrainCircuit,
  content: FileText,
  cases: Stethoscope,
  publish: Send,
};

function DiagnosisNavigation({
  collapsed,
  navigation,
}: {
  collapsed: boolean;
  navigation: DiagnosisWorkspaceSidebarNavigation;
}) {
  return (
    <div className="col-span-2 space-y-2 sm:col-span-3">
      <NavLink
        to="/editorial"
        className={[
          'flex min-w-fit items-center rounded-lg px-3 py-2 text-sm font-medium transition md:py-1.5',
          collapsed ? 'justify-center' : 'gap-2 md:gap-3',
          'text-slate-400 hover:bg-white/5 hover:text-slate-100',
        ].join(' ')}
      >
        <ArrowLeft
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--color-navy-border)] bg-white/5 p-1.5 text-xs font-semibold"
          aria-hidden="true"
        />
        {!collapsed ? (
          <span className="whitespace-nowrap">Editorial Home</span>
        ) : null}
      </NavLink>

      {!collapsed ? (
        <div className="rounded-lg border border-[var(--color-navy-border)] bg-white/5 px-3 py-3">
          <p className="truncate text-sm font-semibold text-slate-100">
            {navigation.diagnosisName}
          </p>
          {navigation.diagnosisContext ? (
            <p className="mt-1 truncate text-xs text-slate-400">
              {navigation.diagnosisContext}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:block md:space-y-0.5">
        {navigation.items.map((item) => {
          const Icon = diagnosisWorkflowIcons[item.workflowId];
          const active = navigation.activeWorkflowId === item.workflowId;

          return (
            <button
              key={item.workflowId}
              type="button"
              onClick={() => navigation.onSelectWorkflow(item.workflowId)}
              className={[
                'flex min-w-0 items-center rounded-lg px-3 py-2 text-left text-sm font-medium transition md:w-full md:py-1.5',
                collapsed ? 'justify-center' : 'gap-2 md:gap-3',
                active
                  ? 'bg-[var(--color-teal)]/12 text-[var(--color-teal)] ring-1 ring-[var(--color-teal)]/30'
                  : 'text-slate-400 hover:bg-white/5 hover:text-slate-100',
              ].join(' ')}
              aria-current={active ? 'page' : undefined}
            >
              <Icon
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--color-navy-border)] bg-white/5 p-1.5 text-xs font-semibold"
                aria-hidden="true"
              />
              {!collapsed ? (
                <span className="truncate">{item.label}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
