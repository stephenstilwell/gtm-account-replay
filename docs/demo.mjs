const makeEvent = (id, date, kind, type, title, summary, topic = '', score = null) => ({
  id, date, kind, type, title, summary, topic, score, url: '',
});

export const demoDay = '2026-11-21';
export const demoPlans = [
  ['aster', { action: 'engage', checkpoint: '2026-11-03', note: 'Follow up with the RevOps lead about pipeline reporting.' }],
  ['juniper', { action: 'engage', checkpoint: '2026-11-14', note: 'Ask the revenue team how they measure hospital expansion.' }],
];
export const demoAccounts = [
  {
    id: 'aster', name: 'Aster Cloud', domain: 'astercloud.example', context: 'Cloud infrastructure',
    events: [
      makeEvent('aster-funding', '2026-10-20', 'growth', 'NEWS', 'Expansion funding announced',
        'Aster Cloud announced a growth round to expand its enterprise sales and partner teams.'),
      makeEvent('aster-intent', '2026-11-03', 'intent', 'INTENT', 'Revenue Operations research rises',
        'The account showed research activity around Revenue Operations with a signal score of 82.', 'Revenue Operations', 82),
      makeEvent('aster-leadership', '2026-11-12', 'leadership', 'SCOOP', 'New revenue chief appointed',
        'Aster Cloud appointed a new chief revenue officer to oversee sales and revenue operations.'),
      makeEvent('aster-reorg', '2026-11-21', 'disruption', 'SCOOP', 'Sales reorganization announced',
        'Aster Cloud announced a sales reorganization with role reductions across two regional teams.'),
    ],
  },
  {
    id: 'juniper', name: 'Juniper Health', domain: 'juniperhealth.example', context: 'Healthcare software',
    events: [
      makeEvent('juniper-expansion', '2026-10-26', 'growth', 'NEWS', 'New regional office opens',
        'Juniper Health opened a regional office to support hospital deployments.'),
      makeEvent('juniper-intent', '2026-11-14', 'intent', 'INTENT', 'Revenue Operations research rises',
        'The account showed research activity around Revenue Operations with a signal score of 76.', 'Revenue Operations', 76),
    ],
  },
  {
    id: 'meridian', name: 'Meridian Works', domain: 'meridianworks.example', context: 'Industrial software',
    events: [
      makeEvent('meridian-news', '2026-10-29', 'other', 'NEWS', 'Industry award shortlist published',
        'The company was shortlisted for an industry design award.'),
      makeEvent('meridian-intent', '2026-11-18', 'intent', 'INTENT', 'Industrial Robotics research rises',
        'The account showed research activity around Industrial Robotics with a signal score of 91.', 'Industrial Robotics', 91),
    ],
  },
];
