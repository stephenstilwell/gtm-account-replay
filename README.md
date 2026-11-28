# Account Replay

Account Replay is an open-source micro-app for reviewing planned outreach against new ZoomInfo signals. See what you planned, whether the recommended action changed, and which evidence drove the change. [Try the live demo](https://stephenstilwell.github.io/gtm-account-replay/)

## Why we built it

An account can change between the day a rep plans a follow-up and the day it goes out. A new revenue leader can change who owns the initiative. A reorganization can make a message that made sense yesterday feel out of step today. The rep still has to decide what to do with the follow-up already on their list.

Account Replay brings the plan and the evidence into one view. A rep can review whether to proceed, revisit the buying group, or pause outreach. A manager can inspect the signal behind the recommendation and download a brief for a handoff or account review. The replay shows the date on each signal and the first loaded capture that contained it, so the team can review the evidence recorded at each checkpoint.

## The ZoomInfo Builder Contest

We built Account Replay for Henry Schuck's GTM.AI challenge. The announcement invited builders to create an agent, workflow, or micro-app using ZoomInfo data and named **creativity** and **real-world usefulness** as the judging criteria. It listed December 2, 2026 for the signup credit offer and December 13 for posting a demo on LinkedIn or X with `#ZoominfoContest` and submitting the post link by 11:59 p.m. ET. [Contest details](https://zoominfo.com/builder-contest)

- **Creativity.** Replay the same outreach plan against the evidence captured at two checkpoints. When a new signal changes the recommendation, the timeline shows when it appeared and which action it supports.
- **Real-world usefulness.** Use the replay before sending a planned follow-up or during an account review. The app shows whether the plan still aligns, already differed, or needs a fresh look. The account owner can use the evidence and brief to decide what to do next.

## How GTM.AI powers the replay

The local capture helper runs ZoomInfo's `gtm signals` command to retrieve buyer intent, company news, and Scoops such as executive changes or layoffs. The helper timestamps the response. Import a baseline and a later capture into the browser to evaluate the same plan against both sets of evidence. Sign-in and any credit usage happen in the CLI. The browser applies the documented decision rules and keeps the evidence visible alongside the recommendation. [GTM CLI signals command](https://github.com/Zoominfo/gtm-ai-cli#gtm-signals--per-company-intent--news--scoops)

## Preview

The live demo opens with three fictional accounts. Open **Aster Cloud** and select **Nov 3** to see when a planned RevOps follow-up aligns with the recommendation. Advance to **Nov 12** to see why the rep should revisit who owns the initiative, then to **Nov 21** to see why the app recommends pausing outreach. Try **Juniper Health** to see a plan that still aligns.

To run the same demo locally, use Node.js 22 or later and run `node serve.mjs` from the repository root. [Open the local preview](http://127.0.0.1:4175/account-replay/)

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
