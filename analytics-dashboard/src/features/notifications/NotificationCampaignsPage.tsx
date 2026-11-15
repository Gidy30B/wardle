import { useAuth } from '@clerk/clerk-react';
import { BellRing, CalendarClock, Flame, MailCheck } from 'lucide-react';
import { useMemo, useState, type ComponentType } from 'react';
import {
  runNotificationCampaign,
  type NotificationCampaignKind,
  type NotificationCampaignPayload,
  type NotificationCampaignResult,
} from '../../api/admin';
import { createApiClient } from '../../api/client';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import ErrorState from '../../components/ui/ErrorState';

type CampaignDefinition = {
  id: NotificationCampaignKind;
  title: string;
  description: string;
  audience: string;
  icon: ComponentType<{ className?: string }>;
};

const CAMPAIGNS: CampaignDefinition[] = [
  {
    id: 'daily-case-alerts',
    title: 'Daily case available',
    description: 'The same alert scheduled for 08:00 Africa/Nairobi.',
    audience: 'Eligible users who have not started today\'s first Daily case.',
    icon: BellRing,
  },
  {
    id: 'streak-reminders',
    title: 'Streak reminder',
    description: 'Remind eligible learners before their current streak expires.',
    audience: 'Eligible users with a current streak who have not played today.',
    icon: Flame,
  },
  {
    id: 'weekly-digest',
    title: 'Weekly learning digest',
    description: 'Send the existing weekly activity summary.',
    audience: 'Eligible users with completed sessions in the selected week.',
    icon: MailCheck,
  },
];

const today = new Date().toISOString().slice(0, 10);

export default function NotificationCampaignsPage() {
  const { getToken } = useAuth();
  const client = useMemo(() => createApiClient(getToken), [getToken]);
  const [campaign, setCampaign] = useState<NotificationCampaignKind>('daily-case-alerts');
  const [date, setDate] = useState(today);
  const [weekStart, setWeekStart] = useState('');
  const [weekEnd, setWeekEnd] = useState('');
  const [limit, setLimit] = useState(10000);
  const [preview, setPreview] = useState<NotificationCampaignResult | null>(null);
  const [previewKey, setPreviewKey] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState<'preview' | 'send' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<NotificationCampaignResult | null>(null);

  const definition = CAMPAIGNS.find((item) => item.id === campaign)!;
  const payload = useMemo<NotificationCampaignPayload>(() => {
    const base = { dryRun: true, limit };
    if (campaign === 'weekly-digest') {
      return {
        ...base,
        ...(weekStart ? { weekStart } : {}),
        ...(weekEnd ? { weekEnd } : {}),
      };
    }
    return { ...base, ...(date ? { date } : {}) };
  }, [campaign, date, limit, weekEnd, weekStart]);
  const currentPreviewKey = JSON.stringify([campaign, payload]);
  const previewIsCurrent = preview !== null && previewKey === currentPreviewKey;
  const invalidWeek = campaign === 'weekly-digest' && Boolean(weekStart) !== Boolean(weekEnd);

  function chooseCampaign(next: NotificationCampaignKind) {
    setCampaign(next);
    setPreview(null);
    setSent(null);
    setError(null);
  }

  async function previewCampaign() {
    try {
      setPending('preview');
      setError(null);
      setSent(null);
      const result = await runNotificationCampaign(client, campaign, payload);
      setPreview(result);
      setPreviewKey(currentPreviewKey);
    } catch (requestError) {
      setPreview(null);
      setError(requestError instanceof Error ? requestError.message : 'Unable to preview campaign.');
    } finally {
      setPending(null);
    }
  }

  async function sendCampaign() {
    if (!previewIsCurrent) return;
    try {
      setPending('send');
      setError(null);
      const result = await runNotificationCampaign(client, campaign, {
        ...payload,
        dryRun: false,
      });
      setSent(result);
      setConfirmOpen(false);
      setPreview(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to enqueue campaign.');
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-[var(--color-navy-border)] bg-[var(--color-navy-mid)] p-5">
        <div className="flex items-start gap-3">
          <CalendarClock className="mt-0.5 h-6 w-6 text-[var(--color-teal)]" />
          <div>
            <h1 className="text-xl font-semibold text-slate-100">Notification campaigns</h1>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-400">
              Preview the eligible audience, then enqueue an existing campaign. User preferences,
              campaign eligibility, queue idempotency, and push-token validation remain enforced.
            </p>
          </div>
        </div>
      </section>

      {error ? <ErrorState title="Campaign request failed" message={error} /> : null}
      {sent ? (
        <section className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-100">
          <p className="font-semibold">Campaign enqueued</p>
          <p className="mt-1 text-sm">{sent.enqueuedCount} notification job{sent.enqueuedCount === 1 ? '' : 's'} enqueued; {sent.skippedCount} skipped.</p>
        </section>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-3">
        {CAMPAIGNS.map((item) => {
          const Icon = item.icon;
          const selected = item.id === campaign;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => chooseCampaign(item.id)}
              className={`rounded-xl border p-4 text-left transition ${selected ? 'border-[var(--color-teal)] bg-[var(--color-teal)]/10' : 'border-[var(--color-navy-border)] bg-[var(--color-navy-mid)] hover:border-slate-500'}`}
            >
              <Icon className={`h-5 w-5 ${selected ? 'text-[var(--color-teal)]' : 'text-slate-400'}`} />
              <p className="mt-3 font-semibold text-slate-100">{item.title}</p>
              <p className="mt-1 text-sm leading-5 text-slate-400">{item.description}</p>
            </button>
          );
        })}
      </div>

      <section className="rounded-xl border border-[var(--color-navy-border)] bg-[var(--color-navy-mid)] p-5">
        <h2 className="text-lg font-semibold text-slate-100">{definition.title}</h2>
        <p className="mt-1 text-sm text-slate-400">{definition.audience}</p>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {campaign === 'weekly-digest' ? (
            <>
              <DateField label="Week start" value={weekStart} onChange={setWeekStart} />
              <DateField label="Week end (exclusive)" value={weekEnd} onChange={setWeekEnd} />
            </>
          ) : (
            <DateField label="Campaign date" value={date} onChange={setDate} />
          )}
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Maximum users</span>
            <input type="number" min={1} max={10000} value={limit} onChange={(event) => setLimit(Math.max(1, Math.min(10000, Number(event.target.value) || 1)))} className="mt-2 w-full rounded-lg border border-[var(--color-navy-border)] bg-[var(--color-navy)] px-3 py-2 text-slate-100 outline-none focus:border-[var(--color-teal)]" />
          </label>
        </div>
        {invalidWeek ? <p className="mt-3 text-sm text-amber-300">Provide both week boundaries or leave both empty to use the previous week.</p> : null}

        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" disabled={pending !== null || invalidWeek} onClick={() => void previewCampaign()} className="rounded-lg border border-[var(--color-navy-border)] px-4 py-2 text-sm font-semibold text-slate-100 hover:bg-white/5 disabled:opacity-50">
            {pending === 'preview' ? 'Checking audience…' : 'Preview audience'}
          </button>
          <button type="button" disabled={!previewIsCurrent || pending !== null} onClick={() => setConfirmOpen(true)} className="rounded-lg bg-[var(--color-teal)] px-4 py-2 text-sm font-semibold text-[var(--color-navy)] disabled:cursor-not-allowed disabled:opacity-40">
            Send to eligible users
          </button>
        </div>

        {previewIsCurrent ? <CampaignSummary result={preview} /> : null}
      </section>

      <ConfirmDialog
        open={confirmOpen}
        title={`Send ${definition.title}?`}
        description={`This will enqueue notifications for up to ${preview?.eligibleCount ?? 0} eligible users. It does not bypass notification preferences or eligibility rules.`}
        confirmLabel="Enqueue campaign"
        pendingLabel="Enqueuing…"
        tone="danger"
        isPending={pending === 'send'}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={sendCampaign}
      />
    </div>
  );
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</span>
      <input type="date" value={value} onChange={(event) => onChange(event.target.value)} className="mt-2 w-full rounded-lg border border-[var(--color-navy-border)] bg-[var(--color-navy)] px-3 py-2 text-slate-100 outline-none focus:border-[var(--color-teal)]" />
    </label>
  );
}

function CampaignSummary({ result }: { result: NotificationCampaignResult }) {
  return (
    <div className="mt-5 grid gap-3 border-t border-[var(--color-navy-border)] pt-5 sm:grid-cols-4">
      <Metric label="Considered" value={result.consideredCount} />
      <Metric label="Eligible" value={result.eligibleCount} />
      <Metric label="Skipped" value={result.skippedCount} />
      <Metric label="Would enqueue" value={result.eligibleCount} accent />
    </div>
  );
}

function Metric({ label, value, accent = false }: { label: string; value: number; accent?: boolean }) {
  return <div className="rounded-lg border border-[var(--color-navy-border)] bg-white/5 p-3"><p className={`text-2xl font-semibold ${accent ? 'text-[var(--color-teal)]' : 'text-slate-100'}`}>{value}</p><p className="mt-1 text-xs uppercase tracking-wide text-slate-500">{label}</p></div>;
}
