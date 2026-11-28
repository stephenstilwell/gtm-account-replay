import { checkpoints, currentDay, defaultTopic, evaluate, importSignals, makeBrief, signalKinds } from './model.mjs';
import { demoAccounts, demoDay } from './demo.mjs';

const get = (id) => document.getElementById(id);
const set = (id, value) => { get(id).textContent = value; };
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const format = (date, formatter = shortDate) => formatter.format(new Date(date));
const file = get('signal-file');
const dialog = get('import-dialog');
const topic = get('topic');
const dateInput = get('as-of');
const notice = get('notice');
const steps = get('steps');
let accounts = demoAccounts;
let through = demoDay;
let source = 'Demo data';
let account;
let dates;
let asOf;
let timer;
let currentDecision;
let previousDecision;

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

function showNotice(message = '') {
  notice.textContent = message;
  notice.hidden = !message;
}

function stopReplay() {
  clearInterval(timer);
  timer = undefined;
  set('play', 'Replay');
}

function mountAccounts() {
  set('account-count', accounts.length);
  const buttons = accounts.map((item) => {
    const button = element('button', 'account-button');
    button.type = 'button';
    button.dataset.id = item.id;
    const mark = element('span', 'monogram', item.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase());
    mark.setAttribute('aria-hidden', 'true');
    button.append(mark, element('span', '', item.name));
    button.addEventListener('click', () => selectAccount(item));
    return button;
  });
  get('accounts').replaceChildren(...buttons);
}

function selectAccount(item) {
  stopReplay();
  account = item;
  dates = checkpoints(account.events, through);
  for (const button of get('accounts').children) button.setAttribute('aria-pressed', String(button.dataset.id === account.id));
  set('account-name', account.name);
  set('account-meta', [account.domain, account.context].filter(Boolean).join(' · '));
  set('source-label', source === 'Demo data' ? 'Fictional demo' : 'ZoomInfo import');
  get('load-demo').hidden = source === 'Demo data';
  dateInput.max = dates.at(-1);
  const byDate = new Map();
  for (const event of account.events) {
    const signals = byDate.get(event.date) ?? [];
    signals.push(event);
    byDate.set(event.date, signals);
  }
  steps.replaceChildren(...dates.map((date, index) => {
    const events = byDate.get(date);
    const caption = events?.length > 1 ? `${events.length} signals` : events
      ? signalKinds[events[0].kind] : index === 0 && dates.length > 1 ? 'Baseline' : 'Review date';
    const button = element('button', 'step');
    button.type = 'button';
    button.dataset.date = date;
    button.setAttribute('aria-label', `${format(date, longDate)}, ${caption}`);
    button.append(element('span', 'step-marker'), element('span', 'step-date', format(date)), element('span', 'step-label', caption));
    button.addEventListener('click', () => { stopReplay(); setDate(date); });
    return button;
  }));
  setDate(dates.at(-1));
}

function setDate(date) {
  asOf = date;
  dateInput.value = date;
  render();
  const selected = [...steps.children].find((step) => step.dataset.date === date);
  if (selected && (selected.offsetLeft < steps.scrollLeft || selected.offsetLeft + selected.offsetWidth > steps.scrollLeft + steps.clientWidth)) {
    steps.scrollLeft = selected.offsetLeft - (steps.clientWidth - selected.offsetWidth) / 2;
  }
}

function evidenceList(evidence, driver) {
  if (!evidence.length) {
    return [element('p', 'empty', 'No dated signals are available at this checkpoint.')];
  }
  return evidence.map((event) => {
    const row = element('article', 'evidence-row');
    const when = element('time', 'event-date', format(event.date));
    when.dateTime = event.date;
    const body = element('div', 'event-body');
    body.append(element('h3', '', event.title), element('p', '', event.summary));
    if (event.url) {
      const link = element('a', 'docs-link', 'View source');
      link.href = event.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      body.append(link);
    }
    const tags = element('div', 'tags');
    tags.append(element('span', `tag ${event.kind}`, signalKinds[event.kind]));
    if (driver?.id === event.id) tags.append(element('span', 'tag driver', 'Decision driver'));
    const metadata = { SCOOP: 'Scoop', INTENT: 'Intent', NEWS: 'News' }[event.type];
    tags.append(element('span', 'event-type', event.score === null ? metadata : `${metadata} · ${event.score}/100`));
    row.append(when, body, tags);
    return row;
  });
}

function render() {
  const previousDate = dates.findLast((date) => date < asOf);
  const nextDate = dates.find((date) => date > asOf);
  const intentTopic = topic.value.trim();
  currentDecision = evaluate(account.events, asOf, intentTopic);
  previousDecision = previousDate ? { date: previousDate, decision: evaluate(account.events, previousDate, intentTopic) } : undefined;
  const status = !previousDecision ? 'First checkpoint'
    : previousDecision.decision.code === currentDecision.code ? 'Same action' : 'Action changed';
  set('decision-status', status);
  get('decision-status').dataset.changed = String(status === 'Action changed');
  get('decision-panel').dataset.action = currentDecision.code;
  if (get('action').textContent !== currentDecision.title) set('action', currentDecision.title);
  set('next-action', currentDecision.next);
  set('prior-action', previousDecision ? `${previousDecision.decision.title} · ${format(previousDate)}` : 'Start of replay');
  set('driver', currentDecision.driver?.title ?? 'No qualifying signal');
  for (const step of steps.children) {
    step.setAttribute('aria-pressed', String(step.dataset.date === asOf));
    step.dataset.future = String(step.dataset.date > asOf);
  }
  get('previous').disabled = !previousDate;
  get('next').disabled = !nextDate;
  get('play').disabled = dates.length < 2;
  set('evidence-count', currentDecision.evidence.length);
  set('evidence-subtitle', `Signals dated through ${format(asOf, longDate)}`);
  get('evidence').replaceChildren(...evidenceList(currentDecision.evidence, currentDecision.driver));
}

function advance(direction) {
  const date = direction < 0 ? dates.findLast((day) => day < asOf) : dates.find((day) => day > asOf);
  if (date) setDate(date);
  if (!date || date === dates.at(-1)) stopReplay();
}

get('play').addEventListener('click', () => {
  if (timer) {
    stopReplay();
    return;
  }
  setDate(dates[0]);
  set('play', 'Pause replay');
  timer = setInterval(() => advance(1), 1700);
});
get('previous').addEventListener('click', () => { stopReplay(); advance(-1); });
get('next').addEventListener('click', () => { stopReplay(); advance(1); });
dateInput.addEventListener('change', () => {
  stopReplay();
  if (dateInput.value && dateInput.validity.valid) setDate(dateInput.value);
  else dateInput.value = asOf;
});
topic.addEventListener('input', render);

get('open-import').addEventListener('click', () => {
  stopReplay();
  file.value = '';
  get('import-error').hidden = true;
  dialog.showModal();
});

file.addEventListener('change', async () => {
  const selected = file.files[0];
  if (!selected) return;
  try {
    if (selected.size > 2 * 1024 * 1024) throw new Error('Choose a JSON file up to 2 MB.');
    const bytes = new Uint8Array(await selected.arrayBuffer());
    if (!dialog.open || selected !== file.files[0]) return;
    const encoding = bytes[0] === 255 && bytes[1] === 254 ? 'utf-16le'
      : bytes[0] === 254 && bytes[1] === 255 ? 'utf-16be' : 'utf-8';
    const result = importSignals(JSON.parse(new TextDecoder(encoding).decode(bytes)));
    accounts = result.accounts;
    through = currentDay();
    source = 'ZoomInfo GTM CLI';
    mountAccounts();
    selectAccount(accounts[0]);
    const total = accounts.reduce((sum, item) => sum + item.events.length, 0);
    const skipped = result.skipped ? ` Skipped ${result.skipped} unsupported or duplicate records.` : '';
    showNotice(`Loaded ${total} signals across ${accounts.length} accounts.${skipped}`);
    dialog.close();
  } catch (error) {
    set('import-error', error instanceof SyntaxError ? 'The file could not be read as JSON.' : error.message);
    get('import-error').hidden = false;
    file.value = '';
  }
});

get('load-demo').addEventListener('click', () => {
  accounts = demoAccounts;
  through = demoDay;
  source = 'Demo data';
  topic.value = defaultTopic;
  showNotice();
  mountAccounts();
  selectAccount(accounts[0]);
  get('accounts').firstElementChild.focus();
});

get('download').addEventListener('click', () => {
  const report = makeBrief({
    account, date: asOf, topic: topic.value.trim(), decision: currentDecision, previous: previousDecision, source,
  });
  const url = URL.createObjectURL(new Blob([report], { type: 'text/markdown;charset=utf-8' }));
  const a = element('a');
  a.download = `${account.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'account'}-${asOf}.md`;
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

topic.value = defaultTopic;
mountAccounts();
selectAccount(accounts[0]);
