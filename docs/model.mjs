const dayMs = 86_400_000;
export const defaultTopic = 'Revenue Operations';

const actions = {
  research: ['Research first', 'Account owner', 'Confirm fit and find a current business trigger before planning outreach.'],
  verify: ['Validate the trigger', 'Account owner', 'Check whether the development creates a problem your offer can solve.'],
  engage: ['Start a targeted conversation', 'Relevant functional lead', 'Ask how the team is handling the priority behind the relevant research activity.'],
  remap: ['Re-map the buying group', 'Account owner', 'Confirm who owns the initiative after the leadership change, then update the outreach plan.'],
  pause: ['Pause scheduled outreach', 'Account owner', 'Review affected teams and revisit timing before resuming the sequence.'],
};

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

export function checkpoints(events, through) {
  const dates = [...new Set(events.map((event) => event.date))].filter((date) => date <= through).sort();
  if (!dates.length) return [through];
  const before = dateAt(Date.parse(dates[0]) - dayMs);
  return [...new Set([before, ...dates, through])].sort();
}

export function evaluate(events, asOf, topic) {
  const evidence = events
    .filter((event) => event.date <= asOf)
    .toSorted((a, b) => b.date.localeCompare(a.date));
  const within = (event, days) => (Date.parse(asOf) - Date.parse(event.date)) / dayMs < days;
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

export function makeBrief({ account, date, topic, decision, previous, source }) {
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
    '',
    '## Available evidence',
    ...decision.evidence.map((event) => `- ${event.date} | ${event.type} | ${inline(event.title)}. ${inline(event.summary)}${event.url ? ` <${event.url}>` : ''}`),
    ...(decision.evidence.length ? [] : ['No dated signals at this checkpoint.']),
    '',
    'Replay uses provider signal dates as a proxy for availability. Recommendations use the workspace rules and require human review.',
    '',
  ].join('\n');
}
