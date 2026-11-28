# Account Replay

Replay dated ZoomInfo signals to see when the recommended sales action changes. Each checkpoint shows the previous action, the current recommendation, and the signal behind it. The public demo opens with three fictional accounts.

## Preview

From this directory, run `node serve.mjs` with Node.js 22 or later and open [Account Replay](http://127.0.0.1:4175/account-replay/). Use **Replay** to watch Aster Cloud move from research to outreach, then revisit the buying group after an executive change and pause outreach after a reorganization. The as-of date can also be set between signals to see when a rule expires.

## Import ZoomInfo signals

Install the [ZoomInfo GTM CLI](https://github.com/Zoominfo/gtm-ai-cli) and run `gtm auth login` in your terminal. Use `gtm companies search --name "Company name" -f json` to find the ZoomInfo company ID. Replace the sample ID in the command below. You can list up to 10 IDs.

```sh
gtm signals --company-ids 344589814 -f json > signals.json
```

The signals command can use [ZoomInfo data credits](https://gtm.ai/docs/mcp/credits). In the app, select **Import signals** and choose the JSON output. Set **Intent topic** to the relevant ZoomInfo topic, then step through the signal history. **Download brief** saves a Markdown copy with the current decision and the evidence visible at that date.

The app reads the JSON in memory in the browser. Keep exports and any briefs with account data out of the publishing directory. Use the fictional examples for a public demonstration unless your data can be shared.

## Publish on GitHub Pages

For a dedicated repository, push these files and choose **Settings → Pages → Deploy from a branch**. Select the branch and **/docs**, then save. For an existing Pages site, copy the contents of `docs/` into an `account-replay/` folder within its publishing root.

The app uses relative URLs and requires no build step, server runtime, or GitHub secrets. [GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## How recommendations work

Disruption takes precedence over leadership, intent, and growth. A matching intent topic must score at least 70. Growth qualifies for 45 days and the other decision signals qualify for 30 days. The rules use the provider’s signal dates to approximate what a rep could have seen. A current export can lack signals that previously existed, so replay is a reconstruction from the file.

Run `node --test` to check import and decision behavior.
