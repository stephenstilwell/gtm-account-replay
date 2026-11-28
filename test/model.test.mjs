import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demoAccounts, demoDay } from '../docs/demo.mjs';
import { checkpoints, defaultTopic, evaluate, importSignals, makeBrief } from '../docs/model.mjs';

const [aster, , meridian] = demoAccounts;

test('demo replay changes action as evidence arrives', () => {
  const dates = checkpoints(aster.events, demoDay);
  const decisions = dates.map((date) => evaluate(aster.events, date, defaultTopic));
  assert.deepEqual(decisions.map(({ code }) => code), ['research', 'verify', 'engage', 'remap', 'pause']);
  assert.deepEqual(decisions.map(({ evidence }) => evidence.length), [0, 1, 2, 3, 4]);
  assert.equal(decisions.at(-1).driver.id, 'aster-reorg');
});

test('intent matches the topic and expires, even while evidence stays visible', () => {
  assert.equal(evaluate(meridian.events, demoDay, defaultTopic).code, 'research');
  assert.equal(evaluate(meridian.events, '2026-12-17', 'industrial robotics').code, 'engage');
  const expired = evaluate(meridian.events, '2026-12-18', 'industrial robotics');
  assert.equal(expired.code, 'research');
  assert.equal(expired.evidence.length, 2);
});

test('imports documented CLI envelope, removes duplicates, and preserves source links', () => {
  const news = {
    signalType: 'news', date: '2026-11-20', summary: 'Opened a new office.',
    details: { title: 'Regional office opened', category: 'EXPANSION', url: 'https://news.example/expansion' },
  };
  const payload = { results: [{
    company: { zoominfoCompanyId: 123, name: 'Example', website: 'example.test' },
    signals: [
      news,
      news,
      { ...news, date: '2026-02-30' },
      { signalType: 'scoop', date: '2026-11-21', summary: 'Workforce reduction announced.', details: { scoopType: 'Layoffs', link: 'javascript:invalid' } },
      { signalType: 'intent', date: '2026-11-22', summary: 'Topic activity.', details: { topic: defaultTopic, signalScore: 91 } },
    ],
  }] };
  const { accounts: [account], skipped } = importSignals(payload);
  assert.equal(account.id, '123');
  assert.equal(account.domain, 'example.test');
  assert.equal(skipped, 2);
  assert.equal(account.events[0].url, 'https://news.example/expansion');
  assert.equal(account.events[1].url, '');
  assert.equal(account.events[2].score, 91);
  assert.deepEqual(checkpoints(account.events, '2026-11-20'), ['2026-11-19', '2026-11-20']);
  assert.equal(evaluate(account.events, '2026-11-22', defaultTopic).code, 'pause');
});

test('brief includes evidence through the selected date', () => {
  const date = '2026-11-03';
  const decision = evaluate(aster.events, date, defaultTopic);
  const brief = makeBrief({ account: aster, date, topic: defaultTopic, decision, source: 'Demo data' });
  assert.match(brief, /Start a targeted conversation/);
  assert.match(brief, /Expansion funding announced/);
  assert.doesNotMatch(brief, /New revenue chief appointed/);
});
