// Shared UI Kit pieces for the Day Zero pages.
import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  DynamicTable,
  EmptyState,
  Inline,
  Link,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Strong,
  Text,
  xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';

/** Calls a resolver; resolvers return { ok, data } or { ok: false, error }. */
export async function call(name, payload) {
  try {
    const res = await invoke(name, payload);
    if (res && res.ok === false) return { error: res.error || 'Something went wrong.' };
    return { data: res?.data };
  } catch (error) {
    return { error: String(error?.message || error) };
  }
}

/** Loads a resolver on mount and on demand. */
export function useResolver(name, payload, deps = []) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    const { data, error } = await call(name, payload);
    setState({ loading: false, data: data ?? null, error: error ?? null });
    return data;
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [load]);
  return { ...state, reload: load, setData: (data) => setState({ loading: false, data, error: null }) };
}

export const TONE = { success: 'success', warning: 'warning', danger: 'danger', information: 'information', neutral: 'neutral' };

export function StatusLozenge({ badge }) {
  if (!badge) return null;
  return <Lozenge appearance={TONE[badge.tone] || 'neutral'}>{badge.label}</Lozenge>;
}

export function ErrorNote({ error }) {
  if (!error) return null;
  return (
    <SectionMessage appearance="error" title="Day Zero could not complete that">
      <Text>{error}</Text>
    </SectionMessage>
  );
}

export function Loading({ label = 'Loading' }) {
  return (
    <Inline space="space.100" alignBlock="center">
      <Spinner size="small" label={label} />
      <Text>{label}…</Text>
    </Inline>
  );
}

const tileStyle = xcss({ borderRadius: 'border.radius.200', minWidth: '120px' });

export function Tile({ label, value, tone }) {
  return (
    <Box padding="space.150" backgroundColor="color.background.neutral" xcss={tileStyle}>
      <Stack space="space.050">
        <Text size="small">{label}</Text>
        <Inline space="space.100" alignBlock="center">
          <Text size="large" weight="bold">{String(value)}</Text>
          {tone ? <Lozenge appearance={tone}>{tone === 'danger' ? 'act now' : 'watch'}</Lozenge> : null}
        </Inline>
      </Stack>
    </Box>
  );
}

const clockText = (r) => {
  if (r.daysLeft === null || r.daysLeft === undefined) return r.due ? `due ${r.due}` : '—';
  return `Day ${r.dayNumber} of ${r.totalDays}`;
};

export function CaseTable({ rows, view, loading, showProject }) {
  const head = {
    cells: [
      { key: 'issue', content: 'Ticket', isSortable: true },
      ...(showProject ? [{ key: 'project', content: 'Project', isSortable: true }] : []),
      { key: 'summary', content: 'Summary' },
      { key: 'status', content: 'Status' },
      ...(view === 'open'
        ? [
            { key: 'clock', content: 'Clock' },
            { key: 'due', content: 'Due', isSortable: true },
            { key: 'pathway', content: 'Pathway' },
          ]
        : [{ key: 'decision', content: view === 'clear' ? 'Screened' : 'Decided by' }]),
      { key: 'flag', content: 'Flagged by' },
    ],
  };
  const tableRows = (rows || []).map((r) => ({
    key: r.issueId,
    cells: [
      { key: r.issueKey, content: <Link href={`/browse/${r.issueKey}`}>{r.issueKey}</Link> },
      ...(showProject ? [{ key: r.projectKey, content: r.projectKey }] : []),
      { key: `s-${r.issueId}`, content: r.sample ? `${r.summary} (sample)` : r.summary },
      { key: `b-${r.issueId}`, content: <StatusLozenge badge={r.badge} /> },
      ...(view === 'open'
        ? [
            { key: `c-${r.issueId}`, content: clockText(r) },
            { key: r.due || 'zzzz', content: r.due || '—' },
            { key: `p-${r.issueId}`, content: r.pathway || 'none suggested' },
          ]
        : [{ key: `d-${r.issueId}`, content: view === 'clear' ? (r.lastActivity || '').slice(0, 10) : r.decidedBy || '—' }]),
      { key: `f-${r.issueId}`, content: r.flaggedBy === 'person' ? 'a person' : r.flaggedBy === 'screen' ? `screen (${r.score}%)` : '—' },
    ],
  }));
  return (
    <DynamicTable
      head={head}
      rows={tableRows}
      rowsPerPage={20}
      isLoading={loading}
      emptyView={
        <EmptyState
          header={view === 'open' ? 'No open clocks' : view === 'clear' ? 'Nothing screened yet' : 'No decisions yet'}
          description={view === 'open' ? 'Possible reportable events appear here as soon as Day Zero finds them.' : 'Records appear here as tickets are screened and decided.'}
        />
      }
    />
  );
}

export function Kbd({ children }) {
  return <Strong>{children}</Strong>;
}
