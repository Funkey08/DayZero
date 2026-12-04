// The Day Zero dashboard, used by the service project queue page (one
// project) and the global page (every project, plus setup and accuracy).
import React, { useState } from 'react';
import {
  Checkbox,
  Heading,
  Inline,
  Label,
  List,
  ListItem,
  LoadingButton,
  Lozenge,
  ProgressBar,
  SectionMessage,
  Select,
  Stack,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  Textfield,
  Toggle,
} from '@forge/react';
import { call, useResolver, CaseTable, ErrorNote, Loading, Tile } from './shared';

function Cases({ view, projectKey, allProjects }) {
  const list = useResolver('listCases', { view, projectKey, allProjects }, [view, projectKey, allProjects]);
  return (
    <Stack space="space.100">
      <ErrorNote error={list.error} />
      <CaseTable rows={list.data?.rows} view={view} loading={list.loading} showProject={allProjects} />
      <Inline space="space.100">
        <LoadingButton appearance="subtle" isLoading={list.loading} onClick={() => list.reload()}>
          Refresh
        </LoadingButton>
      </Inline>
    </Stack>
  );
}

function Counts({ projectKey, allProjects }) {
  const list = useResolver('listCases', { view: 'open', projectKey, allProjects }, [projectKey, allProjects]);
  const c = list.data?.counts;
  if (!c) return list.loading ? <Loading label="Counting clocks" /> : null;
  return (
    <Inline space="space.150" shouldWrap>
      <Tile label="Open clocks" value={c.open} />
      <Tile label={`Due within ${list.data.soonDays} days`} value={c.dueSoon} tone={c.dueSoon > 0 ? 'warning' : undefined} />
      <Tile label="Overdue" value={c.overdue} tone={c.overdue > 0 ? 'danger' : undefined} />
      <Tile label="Decided" value={c.decided} />
      <Tile label="Screened: clear" value={c.clear} />
    </Inline>
  );
}

function SampleData({ setup, reload }) {
  const [project, setProject] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [created, setCreated] = useState(null);
  const options = (setup.projects || []).map((p) => ({ label: `${p.name} (${p.key})`, value: p.key }));
  const load = async () => {
    setBusy(true);
    setError(null);
    const { data, error: err } = await call('loadSamples', { projectKey: project.value });
    setBusy(false);
    if (err) setError(err);
    else {
      setCreated(data.created);
      reload();
    }
  };
  const last = created || setup.sampleRun?.created;
  return (
    <Stack space="space.100">
      <Heading size="small">Sample data</Heading>
      <Text>
        {`Creates ${setup.sampleCount} realistic support tickets for a fictional insulin pump maker. Several hide a possible reportable event, one only in a later comment, and the rest are routine. Each ticket is screened within a minute; open any of them to see the Day Zero panel.`}
      </Text>
      {options.length === 0 ? (
        <SectionMessage appearance="warning" title="No service project found">
          <Text>Create a Jira Service Management project first, or ask an administrator to give you access to one.</Text>
        </SectionMessage>
      ) : (
        <Stack space="space.100">
          <Label labelFor="dz-sample-project">Service project</Label>
          <Select id="dz-sample-project" options={options} value={project} onChange={(o) => setProject(o)} />
          <LoadingButton appearance="primary" isDisabled={!project} isLoading={busy} onClick={load}>
            {`Load ${setup.sampleCount} sample tickets`}
          </LoadingButton>
        </Stack>
      )}
      <ErrorNote error={error} />
      {last ? (
        <Stack space="space.050">
          <Text size="small">{`Last sample load${setup.sampleRun?.at ? ` (${setup.sampleRun.at.slice(0, 16).replace('T', ' ')} UTC)` : ''}: ${last.map((x) => x.key).join(', ')}`}</Text>
        </Stack>
      ) : null}
    </Stack>
  );
}

function Settings({ setup, reload }) {
  const s = setup.settings;
  const [device, setDevice] = useState(s.packs.device);
  const [drug, setDrug] = useState(s.packs.drug);
  const [timeZone, setTimeZone] = useState(s.timeZone);
  const [projects, setProjects] = useState(s.projectKeys.join(', '));
  const [alertDays, setAlertDays] = useState(s.alertDays.join(', '));
  const [commentOnFlag, setCommentOnFlag] = useState(s.commentOnFlag);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const save = async () => {
    setBusy(true);
    setError(null);
    setSaved(false);
    const { error: err } = await call('saveSettings', {
      settings: {
        packs: { device, drug },
        timeZone,
        projectKeys: projects.split(',').map((x) => x.trim()).filter(Boolean),
        alertDays: alertDays.split(',').map((x) => Number(x.trim())).filter((n) => !Number.isNaN(n)),
        soonDays: s.soonDays,
        commentOnFlag,
        model: s.model,
      },
    });
    setBusy(false);
    if (err) setError(err);
    else {
      setSaved(true);
      reload();
    }
  };
  if (!setup.isAdmin) {
    return <Text>{`Settings: ${s.packs.device ? 'device' : ''}${s.packs.device && s.packs.drug ? ' and ' : ''}${s.packs.drug ? 'drug' : ''} checks, time zone ${s.timeZone}. A Jira administrator can change them.`}</Text>;
  }
  return (
    <Stack space="space.100">
      <Heading size="small">Settings</Heading>
      <Checkbox label="Device checks: injury and malfunction (21 CFR 803)" isChecked={device} onChange={(e) => setDevice(e.target.checked)} />
      <Checkbox label="Drug checks: adverse drug experiences (21 CFR 314.80)" isChecked={drug} onChange={(e) => setDrug(e.target.checked)} />
      <Label labelFor="dz-tz">Company time zone (decides which calendar day is Day 0)</Label>
      <Textfield id="dz-tz" value={timeZone} onChange={(e) => setTimeZone(e.target.value)} />
      <Label labelFor="dz-projects">Projects to screen (keys, comma separated; leave empty for every service project)</Label>
      <Textfield id="dz-projects" value={projects} onChange={(e) => setProjects(e.target.value)} />
      <Label labelFor="dz-alerts">Reminder thresholds in days before the deadline</Label>
      <Textfield id="dz-alerts" value={alertDays} onChange={(e) => setAlertDays(e.target.value)} />
      <Inline space="space.100" alignBlock="center">
        <Toggle id="dz-note" isChecked={commentOnFlag} onChange={(e) => setCommentOnFlag(e.target.checked)} />
        <Label labelFor="dz-note">Leave an internal note when a ticket is flagged</Label>
      </Inline>
      <LoadingButton appearance="primary" isLoading={busy} onClick={save}>
        Save settings
      </LoadingButton>
      <ErrorNote error={error} />
      {saved ? <Text size="small">Saved.</Text> : null}
    </Stack>
  );
}

function Setup() {
  const setup = useResolver('getSetup', {}, []);
  if (setup.loading && !setup.data) return <Loading label="Loading setup" />;
  if (setup.error) return <ErrorNote error={setup.error} />;
  return (
    <Stack space="space.300">
      <SampleData setup={setup.data} reload={setup.reload} />
      <Settings setup={setup.data} reload={setup.reload} />
    </Stack>
  );
}

const pct = (x) => (x === null || x === undefined ? 'n/a' : `${Math.round(x * 100)}%`);

function MetricsLine({ title, m }) {
  if (!m) return null;
  return (
    <Stack space="space.050">
      <Text weight="bold">{title}</Text>
      <Text>{`Recall ${pct(m.recall)} (${m.tp} of ${m.tp + m.fn} reportable tickets flagged; 95% interval ${pct(m.recallCi?.[0])} to ${pct(m.recallCi?.[1])}). Precision ${pct(m.precision)}. Routine tickets left alone: ${pct(m.specificity)}.`}</Text>
    </Stack>
  );
}

function Accuracy() {
  const report = useResolver('accuracyReport', {}, []);
  const setup = useResolver('getSetup', {}, []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const start = async () => {
    setBusy(true);
    setError(null);
    const { error: err } = await call('startAccuracy', {});
    setBusy(false);
    if (err) setError(err);
    else report.reload();
  };
  const r = report.data;
  return (
    <Stack space="space.150">
      <Heading size="small">Accuracy check</Heading>
      <Text>
        {`Screens ${setup.data?.evalCount ?? 'the'} labelled tickets with the same code and the same Atlassian-hosted model the app uses, and reports how many reportable tickets were caught (recall) and how many flags were right (precision). Labels follow the 21 CFR 803 and 314.80 definitions; ${setup.data?.evalFromFda ?? 'some'} of the reportable tickets are rewritten from public FDA adverse event reports and the rest were written for the set. The test split was never used to tune the keyword list.`}
      </Text>
      {setup.data?.isAdmin ? (
        <LoadingButton appearance="primary" isLoading={busy} onClick={start}>
          Run accuracy check
        </LoadingButton>
      ) : (
        <Text size="small">A Jira administrator can start a run.</Text>
      )}
      <ErrorNote error={error || report.error} />
      {r ? (
        <Stack space="space.150">
          <Inline space="space.100" alignBlock="center">
            <Text size="small">{`Run ${r.runId} · started ${String(r.startedAt).slice(0, 16).replace('T', ' ')} UTC · ${r.done} of ${r.total} screened`}</Text>
            {r.done < r.total ? <Lozenge appearance="information">running</Lozenge> : <Lozenge appearance="success">done</Lozenge>}
          </Inline>
          <ProgressBar value={r.total ? r.done / r.total : 0} ariaLabel="Accuracy run progress" />
          <MetricsLine title="All labelled tickets" m={r.metrics} />
          <MetricsLine title="Held-out test split" m={r.bySplit?.test} />
          <MetricsLine title="Development split" m={r.bySplit?.dev} />
          <Text size="small">{`Model calls: ${r.usage.calls}. Tokens: ${r.usage.inputTokens} in, ${r.usage.outputTokens} out. Tickets cleared by the keyword stage without any AI call: ${r.keywordOnlyClears}.`}</Text>
          {r.misses.length > 0 ? (
            <Stack space="space.050">
              <Text weight="bold">Missed reportable tickets</Text>
              <List type="unordered">
                {r.misses.map((m) => (
                  <ListItem key={m}>{m}</ListItem>
                ))}
              </List>
            </Stack>
          ) : (
            <Text>No reportable ticket was missed in this run.</Text>
          )}
          {r.falseAlarms.length > 0 ? <Text size="small">{`False alarms: ${r.falseAlarms.join(', ')}`}</Text> : null}
          <LoadingButton appearance="subtle" isLoading={report.loading} onClick={() => report.reload()}>
            Refresh
          </LoadingButton>
        </Stack>
      ) : (
        <Text size="small">No run yet.</Text>
      )}
    </Stack>
  );
}

export function Dashboard({ projectKey, allProjects }) {
  return (
    <Stack space="space.300">
      <Stack space="space.100">
        <Heading size="large">Day Zero</Heading>
        <Text>
          Possible FDA-reportable events found in support tickets, with the reporting clock counted from the day the company became aware. Day Zero flags and documents; a qualified person decides.
        </Text>
      </Stack>
      <Counts projectKey={projectKey} allProjects={allProjects} />
      <Tabs id="dz-dashboard-tabs">
        <TabList>
          <Tab>Open clocks</Tab>
          <Tab>Decided</Tab>
          <Tab>Screened: clear</Tab>
          <Tab>Setup</Tab>
          <Tab>Accuracy</Tab>
        </TabList>
        <TabPanel>
          <Cases view="open" projectKey={projectKey} allProjects={allProjects} />
        </TabPanel>
        <TabPanel>
          <Cases view="decided" projectKey={projectKey} allProjects={allProjects} />
        </TabPanel>
        <TabPanel>
          <Cases view="clear" projectKey={projectKey} allProjects={allProjects} />
        </TabPanel>
        <TabPanel>
          <Setup />
        </TabPanel>
        <TabPanel>
          <Accuracy />
        </TabPanel>
      </Tabs>
    </Stack>
  );
}
