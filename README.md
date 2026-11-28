# Account Replay

Review planned outreach against new ZoomInfo signals. Account Replay shows what you planned, whether the recommendation changed, and which evidence contributed. The public demo opens with three fictional accounts.

## Preview

From this directory, run `node serve.mjs` with Node.js 22 or later and open [Account Replay](http://127.0.0.1:4175/account-replay/). At the Nov 3 checkpoint, Aster Cloud's planned RevOps follow-up aligns with the recommendation. Advance to Nov 12 and Nov 21 to see how a new revenue chief and a sales reorganization change that recommendation. Try Juniper Health for a plan that still aligns.

## Capture ZoomInfo signals

Install the [ZoomInfo GTM CLI](https://github.com/Zoominfo/gtm-ai-cli) and run `gtm auth login` in your terminal. Use `gtm companies search --name "Company name" -f json` to find the ZoomInfo company ID. Replace the sample ID in the commands below. You can list up to 10 IDs.

```sh
node capture-signals.mjs signals-baseline.json 344589814
```

1. Select **Import signals** and choose the baseline capture. Set **Intent topic**, then use **Set plan** to record the planned action and the baseline checkpoint.
2. When you want to review the plan, run `node capture-signals.mjs signals-review.json 344589814`. Import the new file in the same tab. You can also import both captures together and select the earlier checkpoint when setting a plan.
3. Step through the captures. **Download brief** records the selected checkpoint, plan assessment, and evidence first seen by that checkpoint.

Each capture runs `gtm signals` once and can use [ZoomInfo data credits](https://gtm.ai/docs/mcp/credits). The helper writes a UTC timestamp after the CLI returns and uses a fresh filename for each capture. An existing `gtm signals --company-ids 344589814 -f json` export still works for replay by signal date. Choose one raw export at a time or select up to 20 timestamped captures together.

The app holds imports and plans in memory. Refreshing restores the fictional demo. Keep real data and briefs outside `docs/`. The repository ignores `signals*.json` files at the project root.

## Publish on GitHub Pages

For a dedicated repository, push these files and choose **Settings → Pages → Deploy from a branch**. Select the branch and **/docs**, then save. For an existing Pages site, copy the contents of `docs/` into an `account-replay/` folder within its publishing root.

The app uses relative URLs and requires no build step, server runtime, or GitHub secrets. [GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## How recommendations work

Disruption takes precedence over leadership, intent, and growth. A matching intent topic must score at least 70. Growth qualifies for 45 days and the other decision signals qualify for 30 days. Those windows use ZoomInfo's signal dates.

Timestamped capture replay includes the evidence first seen across the supplied files up to the selected capture. A signal remains in the timeline if it was present in an earlier capture. First capture time records when the collector retrieved the record. A raw export approximates availability using the signal date.

The plan review checks the recommendation at the plan checkpoint and the selected checkpoint. If a newer driver changes the recommendation, the review cites it. A plan that already differed at its initial checkpoint is marked accordingly. Recommendations are for review by the account owner.

Run `node --test` to check import and decision behavior.

## License

[MIT](LICENSE). Imported ZoomInfo data follows the terms of your ZoomInfo account.
