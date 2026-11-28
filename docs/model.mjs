const dayMs = 86_400_000;
export const defaultTopic = 'Revenue Operations';
export const captureSchema = 'account-replay.capture.v1';

const actions = {
  research: ['Research first', 'Account owner', 'Confirm fit and find a current business trigger before planning outreach.'],
  verify: ['Validate the trigger', 'Account owner', 'Check whether the development creates a problem your offer can solve.'],
  engage: ['Start a targeted conversation', 'Relevant functional lead', 'Ask how the team is handling the priority behind the relevant research activity.'],
  remap: ['Re-map the buying group', 'Account owner', 'Confirm who owns the initiative after the leadership change, then update the outreach plan.'],
  pause: ['Pause scheduled outreach', 'Account owner', 'Review affected teams and revisit timing before resuming the sequence.'],
};
export const actionLabels = Object.fromEntries(Object.entries(actions).map(([code, [title]]) => [code, title]));

export const signalKinds = {
  growth: 'Growth',
  intent: 'Buyer intent',
  leadership: 'Leadership',
  disruption: 'Disruption',
  other: 'Context',
};

const dateAt = (ms) => new Date(ms).toISOString().slice(0, 10);
export const currentDay = () => dateAt(Date.now());
const clean = (value) => typeof value === 'string' ? value.trim() : '';
const key = (value) => clean(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function validDate(value) {
  const input = clean(value);
  if (!/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(input)) return '';
  const time = Date.parse(input);
  if (!Number.isFinite(time) || dateAt(Date.parse(input.slice(0, 10))) !== input.slice(0, 10)) return '';
  return dateAt(time);
}

function field(...values) {
  return values.map(clean).find(Boolean) || '';
}

function httpUrl(...values) {
  for (const value of values) {
    try {
      const url = new URL(clean(value));
      if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) return url.href;
    } catch {
      // Provider records can omit a source URL.
    }
  }
  return '';
}

function eventKind(type, label) {
  if (type === 'INTENT') return 'intent';
  const value = key(label);
  if (/\b(layoffs?|restructur\w*|workforce reduction|plant closure|office closure)\b/.test(value)) return 'disruption';
  if (/\b(leadership change|leadership|executive move|executive hire|executive appointment|management change|new (ceo|cfo|cro|cto))\b/.test(value)) return 'leadership';
  if (/\b(funding|expansion|product launch|new office|new location)\b/.test(value)) return 'growth';
  return 'other';
}

export function importSignals(payload) {
  const root = payload?.results ? payload : payload?.data?.attributes;
  if (!Array.isArray(root?.results) || !root.results.length || root.results.length > 10) {
    throw new Error('Choose a GTM CLI signals JSON export containing 1–10 company results.');
  }
  let skipped = 0;
  const accounts = new Map();
  for (const result of root.results) {
    const company = result?.company;
    const rawId = company?.zoominfoCompanyId ?? company?.companyId ?? company?.id;
    const id = typeof rawId === 'number' && Number.isSafeInteger(rawId) ? String(rawId) : clean(rawId);
    const name = field(company?.companyName, company?.name);
    if ((!id && !name) || !Array.isArray(result?.signals)) {
      throw new Error('A company result is missing its identity or signals array.');
    }
    const accountId = id || name;
    const account = accounts.get(accountId) ?? {
      id: accountId,
      name: name || `Company ${accountId}`,
      domain: field(company.domain, company.website, company.companyWebsite),
      context: 'ZoomInfo company signals',
      events: [],
    };
    const seen = new Set(account.events.map((event) => event.id));
    result.signals.forEach((signal) => {
      const type = clean(signal?.signalType).toUpperCase();
      const date = validDate(signal?.date);
      const details = signal?.details ?? {};
      const summary = field(signal?.summary, details.description, details.excerpt, details.title);
      if (!['SCOOP', 'INTENT', 'NEWS'].includes(type) || !date || !summary) {
        skipped += 1;
        return;
      }
      const topic = field(details.topic, details.topicName, signal.topic);
      const value = details.signalScore ?? details.score ?? signal.signalScore;
      const score = (typeof value === 'number' || clean(value)) && Number.isFinite(Number(value))
        && Number(value) >= 0 && Number(value) <= 100 ? Number(value) : null;
      const label = type === 'SCOOP'
        ? field(details.scoopType, details.scoopTypeName, details.eventType, details.type, signal.scoopType)
        : field(details.category, details.newsCategory, signal.category);
      const title = type === 'INTENT'
        ? topic || 'Intent activity'
        : field(details.title, details.headline, signal.title, label.replaceAll('_', ' '), type === 'NEWS' ? 'Company news' : 'Company event');
      const category = eventKind(type, label);
      const kind = category === 'other' ? eventKind(type, field(details.title, details.headline, signal.title)) : category;
      const url = httpUrl(details.url, details.link, details.articleUrl, details.sourceUrl, signal.url, signal.link);
      const signalId = JSON.stringify([type, date, title, summary, topic, score, url]);
      if (seen.has(signalId)) {
        skipped += 1;
        return;
      }
      seen.add(signalId);
      account.events.push({ id: signalId, kind, type, date, title, summary, topic, score, url });
    });
    accounts.set(accountId, account);
  }
  return { accounts: [...accounts.values()], skipped };
}

export function importBatch(payloads, previousAccounts = []) {
  const stamped = payloads.some((payload) => payload?.schema === captureSchema);
  if (!stamped && payloads.length === 1) return { ...importSignals(payloads[0]), stamped: false };
  if (!stamped || payloads.some((payload) => payload?.schema !== captureSchema)) {
    throw new Error('Choose one raw CLI export or select timestamped captures together.');
  }

  const accounts = new Map(previousAccounts.map(({ captures, events, ...company }) => [
    company.id, { ...company, captures: new Set(captures), events: new Map(events.map((event) => [event.id, event])) },
  ]));
  let skipped = 0;
  const captures = payloads.map(({ capturedAt, signals }) => {
    // The capture tool writes exact, sortable UTC timestamps.
    if (!validDate(capturedAt) || new Date(capturedAt).toISOString() !== capturedAt) {
      throw new Error('A capture is missing its UTC capture timestamp.');
    }
    const imported = importSignals(signals);
    skipped += imported.skipped;
    return { capturedAt, accounts: imported.accounts };
  }).sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));

  for (const { capturedAt, accounts: capturedAccounts } of captures) {
    for (const { events, ...company } of capturedAccounts) {
      const account = accounts.get(company.id) ?? { ...company, captures: new Set(), events: new Map() };
      account.captures.add(capturedAt);
      for (const event of events) {
        const earlier = account.events.get(event.id);
        if (!earlier || capturedAt < earlier.observedAt) account.events.set(event.id, { ...event, observedAt: capturedAt });
      }
      accounts.set(account.id, account);
    }
  }
  return {
    accounts: [...accounts.values()].map(({ captures, events, ...company }) => ({
      ...company, captures: [...captures].sort(), events: [...events.values()],
    })),
    skipped,
    stamped: true,
  };
}

export function checkpoints(events, through) {
  const dates = [...new Set(events.map((event) => event.date))].filter((date) => date <= through).sort();
  if (!dates.length) return [through];
  const before = dateAt(Date.parse(dates[0]) - dayMs);
  return [...new Set([before, ...dates, through])].sort();
}

function evidenceAt(events, asOf) {
  return events.filter((event) => event.date <= asOf.slice(0, 10)
    && (!event.observedAt || event.observedAt <= asOf));
}

export function evaluate(events, asOf, topic) {
  const evidence = evidenceAt(events, asOf)
    .toSorted((a, b) => b.date.localeCompare(a.date) || (b.observedAt ?? '').localeCompare(a.observedAt ?? ''));
  const within = (event, days) => (Date.parse(asOf.slice(0, 10)) - Date.parse(event.date)) / dayMs < days;
  const disruption = evidence.find((event) => event.kind === 'disruption' && within(event, 30));
  const leadership = evidence.find((event) => event.kind === 'leadership' && within(event, 30));
  const matchingIntent = evidence.find((event) => event.kind === 'intent' && key(topic)
    && key(event.topic) === key(topic) && event.score >= 70 && within(event, 30));
  const growth = evidence.find((event) => event.kind === 'growth' && within(event, 45));
  const code = disruption ? 'pause' : leadership ? 'remap' : matchingIntent ? 'engage' : growth ? 'verify' : 'research';
  const driver = disruption || leadership || matchingIntent || growth;
  const [title, owner, next] = actions[code];
  return { code, title, owner, next, driver, evidence };
}

export function reviewPlan(events, plan, asOf, topic, decision = evaluate(events, asOf, topic)) {
  if (!plan) return { status: 'empty', label: 'Set a plan', text: 'Record the action you intended to take and the checkpoint when you planned it.' };
  if (asOf < plan.checkpoint) {
    return { status: 'before', label: 'Before plan', text: 'Advance the replay to review this plan.' };
  }
  const baseline = evaluate(events, plan.checkpoint, topic);
  if (plan.action === decision.code) {
    return baseline.code === plan.action
      ? { status: 'aligned', label: 'Plan still aligns', text: 'The recommendation at this checkpoint matches the planned action.' }
      : { status: 'aligned', label: 'Plan now aligns', text: `The recommendation now matches the plan. At the plan checkpoint it was “${baseline.title}.”` };
  }
  if (baseline.code !== plan.action) {
    return { status: 'review', label: 'Already differed', text: `The plan already differed at its checkpoint. The recommendation then was “${baseline.title}.”` };
  }
  const withoutNewEvidence = evaluate(baseline.evidence, asOf, topic);
  if (withoutNewEvidence.code !== decision.code && decision.driver
      && (!decision.driver.observedAt || decision.driver.observedAt > plan.checkpoint)
      && !baseline.evidence.some((event) => event.id === decision.driver.id)) {
    return { status: 'review', label: 'New evidence changes action', text: `Review the plan. “${decision.driver.title}” supports the updated recommendation.` };
  }
  return { status: 'review', label: 'Recommendation changed', text: 'Review the plan. Signal timing changed which evidence qualifies at this checkpoint.' };
}

export function makeBrief({ account, date, topic, decision, previous, source, plan, review }) {
  const inline = (value) => value.replace(/\s+/g, ' ').replace(/[\\`*_{}\[\]<>]/g, '\\$&');
  return [
    `# ${inline(account.name)} | ${date}`,
    '',
    `Data source: ${source}`,
    `Intent topic: ${inline(topic) || 'Unspecified'}`,
    '',
    `## ${decision.title}`,
    previous ? `Previous action (${previous.date}): ${previous.decision.title}` : 'First replay checkpoint.',
    `Owner: ${decision.owner}`,
    decision.next,
    ...(decision.driver ? [`Decision driver: ${inline(decision.driver.title)} (${decision.driver.date})`] : []),
    ...(plan && review ? [
      '', '## Planned action',
      `${actionLabels[plan.action]} | Checkpoint: ${plan.checkpoint}`,
      ...(plan.note ? [`Plan details: ${inline(plan.note)}`] : []),
      `**${review.label}**. ${inline(review.text)}`,
    ] : []),
    '',
    '## Available evidence',
    ...decision.evidence.map((event) => `- ${event.date} | ${event.type} | ${inline(event.title)}. ${inline(event.summary)}${event.observedAt ? ` First captured: ${event.observedAt}.` : ''}${event.url ? ` <${event.url}>` : ''}`),
    ...(decision.evidence.length ? [] : ['No dated signals at this checkpoint.']),
    '',
    account.captures
      ? 'Replay uses the first capture in the supplied files. Signal age uses the provider dates.'
      : 'Replay uses provider signal dates as a proxy for availability.',
    'Recommendations use the workspace rules and require human review.',
    '',
  ].join('\n');
}
