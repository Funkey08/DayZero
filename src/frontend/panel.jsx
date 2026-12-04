// Day Zero issue panel (jira:issueContext).
import React, { useState } from 'react';
import ForgeReconciler, {
  Button,
  ButtonGroup,
  DatePicker,
  Em,
  Heading,
  Inline,
  Label,
  List,
  ListItem,
  LoadingButton,
  Lozenge,
  RadioGroup,
  SectionMessage,
  Select,
  Stack,
  Strong,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  TextArea,
  Textfield,
  Tooltip,
  useProductContext,
} from '@forge/react';
import { call, useResolver, StatusLozenge, ErrorNote, Loading } from './shared';

const CATEGORY_LABEL = { harm: 'injury words', malfunction: 'malfunction words', drug: 'drug reaction words' };

function Highlighted({ parts }) {
  return (
    <Text>
      {parts.map((p, i) => (p.category ? <Strong key={i}>{p.text}</Strong> : <React.Fragment key={i}>{p.text}</React.Fragment>))}
    </Text>
  );
}

function Quote({ cite, title, quote }) {
  return (
    <Stack space="space.050">
      <Text size="small" weight="bold">{`${title} (${cite})`}</Text>
      <Text size="small">
        <Em>{`“${quote}”`}</Em>
      </Text>
    </Stack>
  );
}

function Summary({ p }) {
  const c = p.caseData;
  if (!c || c.state === 'unscreened') {
    return (
      <SectionMessage appearance="information" title="Not screened yet">
        <Text>Day Zero screens new tickets in service projects automatically. You can also screen this one now.</Text>
      </SectionMessage>
    );
  }
  if (c.state === 'screened-clear') {
    const reason = c.screening?.reason === 'no-keywords' ? 'No warning words found.' : 'The AI checks found no reportable event.';
    return (
      <SectionMessage appearance="success" title="Screened: nothing found">
        <Text>{`${reason} Screened ${String(c.screening?.screenedAt || '').slice(0, 10)}.`}</Text>
      </SectionMessage>
    );
  }
  if (c.state === 'awaiting-decision') {
    return (
      <SectionMessage appearance="warning" title="Possible reportable event">
        <Text>
          {c.flaggedBy === 'person' ? 'A person flagged this ticket. ' : 'Day Zero found warning signs in this ticket. '}
          A qualified person must decide whether it is reportable.
          {p.clock ? ` Day 0 was ${p.awareDate}; the clock ends ${c.due}.` : ' No expedited clock is suggested.'}
        </Text>
      </SectionMessage>
    );
  }
  if (c.state === 'reportable') {
    return (
      <SectionMessage appearance="error" title="Reportable: report due">
        <Text>{`Decided by ${c.decision?.byName}. The report is due ${c.due}.`}</Text>
      </SectionMessage>
    );
  }
  if (c.state === 'not-reportable') {
    return (
      <SectionMessage appearance="success" title="Decided: not reportable">
        <Text>{`Decided by ${c.decision?.byName} on ${String(c.decision?.at || '').slice(0, 10)}. The rationale is kept in the history.`}</Text>
      </SectionMessage>
    );
  }
  return (
    <SectionMessage appearance="success" title="Report submitted">
      <Text>{`Report ${c.submission?.reportNumber} submitted ${String(c.submission?.submittedAt || '').slice(0, 10)}${c.submission?.onTime === false ? ', after the due date' : ''}.`}</Text>
    </SectionMessage>
  );
}

function EvidenceTab({ p, busy, run, draft }) {
  const c = p.caseData;
  const checks = c?.screening?.checks ?? [];
  const missing = c?.missing ?? [];
  const segments = p.segments.filter((s) => s.hasHits);
  return (
    <Stack space="space.200">
      {checks.length > 0 ? (
        <Stack space="space.150">
          <Heading size="xsmall">AI checks</Heading>
          {checks.map((k) => (
            <Stack key={k.id} space="space.050">
              <Inline space="space.100" alignBlock="center" shouldWrap>
                <Lozenge appearance={k.flagged ? 'warning' : 'success'}>{k.flagged ? 'flagged' : 'clear'}</Lozenge>
                <Text weight="bold">{k.title}</Text>
              </Inline>
              <Text size="small">{`${k.regulation} · answer: ${k.verdict} · score ${Math.round((k.score || 0) * 100)}%${k.status === 'error' ? ' · AI unavailable, flagged on warning words' : ''}`}</Text>
              {k.evidence ? (
                <Inline space="space.100" alignBlock="center" shouldWrap>
                  <Text size="small">
                    <Em>{`“${k.evidence}”`}</Em>
                  </Text>
                  <Tooltip content={k.evidenceVerified ? 'This quote appears word for word in the ticket.' : 'This quote could not be found word for word in the ticket.'}>
                    <Lozenge appearance={k.evidenceVerified ? 'success' : 'danger'}>{k.evidenceVerified ? 'quote verified' : 'quote not found'}</Lozenge>
                  </Tooltip>
                </Inline>
              ) : null}
              {k.rationale ? <Text size="small">{k.rationale}</Text> : null}
            </Stack>
          ))}
        </Stack>
      ) : null}

      <Stack space="space.100">
        <Heading size="xsmall">Warning words in this ticket</Heading>
        {segments.length === 0 ? <Text size="small">None found.</Text> : null}
        {segments.map((s) => (
          <Stack key={s.id} space="space.050">
            <Text size="small" weight="bold">{`${s.label}${s.date ? ` · ${s.date}` : ''}${c?.awareSegmentId === s.id ? ' · Day 0' : ''}`}</Text>
            <Highlighted parts={s.parts} />
          </Stack>
        ))}
        {p.keywordCategories.length > 0 ? (
          <Text size="small">{`Found: ${p.keywordCategories.map((k) => CATEGORY_LABEL[k.id] || k.id).join(', ')}.`}</Text>
        ) : null}
      </Stack>

      {missing.length > 0 ? (
        <Stack space="space.050">
          <Heading size="xsmall">Still missing</Heading>
          <List type="unordered">
            {missing.map((m) => (
              <ListItem key={m}>{m}</ListItem>
            ))}
          </List>
        </Stack>
      ) : null}

      {p.canEdit ? (
        <ButtonGroup>
          <LoadingButton isLoading={busy === 'screen'} onClick={() => run('screenNow')}>
            {c && c.state !== 'unscreened' ? 'Screen again' : 'Screen now'}
          </LoadingButton>
          <LoadingButton isLoading={busy === 'followup'} onClick={() => draft('draftFollowUp', 'followup')}>
            Draft follow-up
          </LoadingButton>
        </ButtonGroup>
      ) : null}
    </Stack>
  );
}

function DecideTab({ p, busy, act }) {
  const c = p.caseData;
  const [outcome, setOutcome] = useState('');
  const [pathway, setPathway] = useState(null);
  const [role, setRole] = useState(null);
  const [rationale, setRationale] = useState('');
  const [awareDate, setAwareDate] = useState(p.awareDate || p.today);
  const [awareReason, setAwareReason] = useState('');
  const [flagReason, setFlagReason] = useState('');
  const [reportNumber, setReportNumber] = useState('');
  const [submittedOn, setSubmittedOn] = useState(p.today);

  if (!p.canEdit) return <Text>You can view this record. Editing the issue is required to record a decision.</Text>;

  const open = c && (c.state === 'awaiting-decision' || c.state === 'reportable' || c.state === 'not-reportable');
  const pathwayOptions = p.pathways.map((x) => ({ label: x.label, value: x.value }));
  const chosenPathway = p.pathways.find((x) => x.value === (pathway?.value || c?.pathway));
  const decisionRecord = p.regulations.find((r) => r.key === 'decisionRecord');
  const qualified = p.regulations.find((r) => r.key === 'qualifiedPersons');

  if (!open && c?.state !== 'submitted') {
    return (
      <Stack space="space.150">
        <Text>If you know something the screen did not see, for example from a phone call, flag this ticket. The clock starts today unless you change it.</Text>
        <Label labelFor="dz-flag-reason">What did you notice?</Label>
        <TextArea id="dz-flag-reason" value={flagReason} onChange={(e) => setFlagReason(e.target.value)} placeholder="For example: the customer said on the phone that the device burned her arm." />
        <LoadingButton appearance="warning" isLoading={busy === 'flag'} isDisabled={!flagReason.trim()} onClick={() => act('flag', { reason: flagReason }, 'flag')}>
          Flag as a possible reportable event
        </LoadingButton>
      </Stack>
    );
  }

  return (
    <Stack space="space.250">
      {c.state !== 'submitted' ? (
        <Stack space="space.100">
          <Heading size="xsmall">Record the decision</Heading>
          <RadioGroup
            name="outcome"
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
            options={[
              { name: 'outcome', value: 'reportable', label: 'Reportable' },
              { name: 'outcome', value: 'not-reportable', label: 'Not reportable' },
            ]}
          />
          {outcome === 'reportable' ? (
            <Stack space="space.100">
              <Label labelFor="dz-pathway">Reporting pathway</Label>
              <Select
                id="dz-pathway"
                options={pathwayOptions}
                value={pathway || pathwayOptions.find((o) => o.value === c.pathway) || null}
                onChange={(o) => setPathway(o)}
              />
              {chosenPathway ? <Quote cite={chosenPathway.regulation} title="Deadline" quote={chosenPathway.quote} /> : null}
            </Stack>
          ) : null}
          {outcome === 'not-reportable' ? (
            <Stack space="space.100">
              <Label labelFor="dz-role">Your qualified role</Label>
              <Select id="dz-role" options={p.roles} value={role} onChange={(o) => setRole(o)} />
              {qualified ? <Quote {...qualified} /> : null}
              {decisionRecord ? <Quote {...decisionRecord} /> : null}
            </Stack>
          ) : null}
          <Label labelFor="dz-rationale">Rationale (kept in the event file)</Label>
          <TextArea id="dz-rationale" value={rationale} onChange={(e) => setRationale(e.target.value)} minimumRows={3} placeholder="What information did you use, and why does it lead to this decision?" />
          <LoadingButton
            appearance="primary"
            isLoading={busy === 'decide'}
            isDisabled={!outcome || rationale.trim().length < 20}
            onClick={() =>
              act(
                'decide',
                { outcome, pathway: pathway?.value || c.pathway || undefined, role: role?.value, rationale },
                'decide',
              )
            }
          >
            Record decision
          </LoadingButton>
        </Stack>
      ) : null}

      {c.state === 'reportable' ? (
        <Stack space="space.100">
          <Heading size="xsmall">Mark the report as submitted</Heading>
          <Label labelFor="dz-report-number">Report number</Label>
          <Textfield id="dz-report-number" value={reportNumber} onChange={(e) => setReportNumber(e.target.value)} />
          <Label labelFor="dz-submitted-on">Submitted on</Label>
          <DatePicker id="dz-submitted-on" value={submittedOn} onChange={(v) => setSubmittedOn(v)} />
          <LoadingButton
            isLoading={busy === 'submit'}
            isDisabled={!reportNumber.trim()}
            onClick={() => act('submit', { reportNumber, submittedAt: `${submittedOn}T12:00:00.000Z` }, 'submit')}
          >
            Mark submitted
          </LoadingButton>
        </Stack>
      ) : null}

      <Stack space="space.100">
        <Heading size="xsmall">Day of awareness</Heading>
        <Text size="small">
          {`Day 0 is ${p.awareDate || 'not set'}${c.awarenessSource === 'manual' ? ' (set by a person)' : c.awareSegmentId ? ' (when the warning words first appeared in Jira)' : ''}. If the company learned of the event earlier, for example by phone or email, move it earlier and say why.`}
        </Text>
        <Label labelFor="dz-aware-date">Became aware on</Label>
        <DatePicker id="dz-aware-date" value={awareDate} onChange={(v) => setAwareDate(v)} />
        <Label labelFor="dz-aware-reason">Reason</Label>
        <Textfield id="dz-aware-reason" value={awareReason} onChange={(e) => setAwareReason(e.target.value)} />
        <LoadingButton
          isLoading={busy === 'aware'}
          isDisabled={!awareReason.trim() || !awareDate}
          onClick={() => act('setAwareness', { awareAt: `${awareDate}T12:00:00.000Z`, reason: awareReason }, 'aware')}
        >
          Change awareness date
        </LoadingButton>
      </Stack>
    </Stack>
  );
}

function RecordTab({ p, busy, act, draft }) {
  const [corrective, setCorrective] = useState(p.caseData?.complaint?.correctiveAction || '');
  const [reply, setReply] = useState(p.caseData?.complaint?.reply || '');
  const statusTone = { 'from-ticket': 'success', partial: 'warning', entered: 'information', missing: 'danger' };
  return (
    <Stack space="space.150">
      <Text size="small">The seven items 21 CFR 820.35(a) requires in a complaint record. Day Zero fills what the ticket shows; you complete the rest.</Text>
      {p.complaint.map((f) => (
        <Stack key={f.key} space="space.025">
          <Inline space="space.100" alignBlock="center" shouldWrap>
            <Text size="small" weight="bold">{f.label}</Text>
            <Lozenge appearance={statusTone[f.status] || 'neutral'}>{f.status.replace('-', ' ')}</Lozenge>
          </Inline>
          {f.key === 'correctiveAction' && p.canEdit ? (
            <TextArea value={corrective} onChange={(e) => setCorrective(e.target.value)} placeholder="Any correction or corrective action taken" />
          ) : f.key === 'reply' && p.canEdit ? (
            <TextArea value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Any reply to the complainant" />
          ) : (
            <Text size="small">{f.value || '—'}</Text>
          )}
        </Stack>
      ))}
      {p.canEdit ? (
        <ButtonGroup>
          <LoadingButton
            isLoading={busy === 'record'}
            onClick={() => act('postComplaint', { entered: { correctiveAction: corrective, reply } }, 'record')}
          >
            Post record as internal note
          </LoadingButton>
          <LoadingButton isLoading={busy === 'narrative'} onClick={() => draft('draftNarrative', 'narrative')}>
            Draft event narrative
          </LoadingButton>
        </ButtonGroup>
      ) : null}
    </Stack>
  );
}

function HistoryTab({ p }) {
  const audit = [...(p.caseData?.audit ?? [])].reverse();
  if (audit.length === 0) return <Text>No history yet.</Text>;
  return (
    <Stack space="space.150">
      {audit.map((a, i) => (
        <Stack key={`${a.at}-${i}`} space="space.025">
          <Text size="small" weight="bold">{`${String(a.at).slice(0, 16).replace('T', ' ')} UTC · ${a.byName} · ${a.action}`}</Text>
          <Text size="small">{a.detail}</Text>
        </Stack>
      ))}
    </Stack>
  );
}

function App() {
  const context = useProductContext();
  const issueId = context?.extension?.issue?.id;
  const panel = useResolver('getPanel', { issueId }, [issueId]);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [draftText, setDraftText] = useState(null);
  const [notice, setNotice] = useState(null);

  if (!issueId || (panel.loading && !panel.data)) return <Loading label="Loading Day Zero" />;
  if (panel.error && !panel.data) return <ErrorNote error={panel.error} />;
  const p = panel.data;

  const run = async (name) => {
    setBusy('screen');
    setError(null);
    const { data, error: err } = await call(name, { issueId });
    setBusy(null);
    if (err) setError(err);
    else {
      panel.setData(data);
      setNotice('Screened.');
    }
  };
  const act = async (name, input, key) => {
    setBusy(key);
    setError(null);
    const { data, error: err } = await call(name, { issueId, input });
    setBusy(null);
    if (err) setError(err);
    else {
      panel.setData(data.panel);
      setNotice(name === 'postComplaint' ? 'Complaint record posted as an internal note.' : 'Saved, and noted on the issue.');
    }
  };
  const draft = async (name, key) => {
    setBusy(key);
    setError(null);
    const { data, error: err } = await call(name, { issueId });
    setBusy(null);
    if (err) setError(err);
    else setDraftText({ title: name === 'draftFollowUp' ? 'Follow-up draft (not sent)' : 'Narrative draft (for review)', text: data.text });
  };

  const c = p.caseData;
  return (
    <Stack space="space.200">
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <StatusLozenge badge={p.badge} />
        {p.clock ? <Text size="small">{`Day ${p.clock.dayNumber} of ${p.clock.totalDays} · due ${c.due}`}</Text> : null}
      </Inline>
      <Summary p={p} />
      <ErrorNote error={error} />
      {notice && !error ? <Text size="small">{notice}</Text> : null}
      {draftText ? (
        <Stack space="space.050">
          <Text weight="bold">{draftText.title}</Text>
          <TextArea value={draftText.text} onChange={(e) => setDraftText({ ...draftText, text: e.target.value })} minimumRows={6} />
          <Button appearance="subtle" onClick={() => setDraftText(null)}>
            Close draft
          </Button>
        </Stack>
      ) : null}
      <Tabs id="dz-panel-tabs">
        <TabList>
          <Tab>Evidence</Tab>
          <Tab>Decide</Tab>
          <Tab>Record</Tab>
          <Tab>History</Tab>
        </TabList>
        <TabPanel>
          <EvidenceTab p={p} busy={busy} run={run} draft={draft} />
        </TabPanel>
        <TabPanel>
          <DecideTab p={p} busy={busy} act={act} />
        </TabPanel>
        <TabPanel>
          <RecordTab p={p} busy={busy} act={act} draft={draft} />
        </TabPanel>
        <TabPanel>
          <HistoryTab p={p} />
        </TabPanel>
      </Tabs>
      <Text size="small">Day Zero flags and documents. A qualified person decides whether an event is reportable.</Text>
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
