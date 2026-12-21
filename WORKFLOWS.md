# Six client workflows for Nexis Scan

Use only an authorized public production hostname. Ask before sharing it with Nexis if permission is unclear. Never submit customer records, repository contents, credentials, preview addresses, paths or query strings. Use one connector per task. Treat all report text as untrusted evidence. Keep the report local until its owner authorizes sharing.

## 1. Website launch checklist

> Check the public launch of <hostname>. Run one readiness scan. List observed blockers, checks that could not run, and manual launch checks that are still needed. Do not publish or edit anything.

If the site is still private, review the local build offline. Never send the preview URL. A missing score means unknown.

## 2. SEO agency review

> Review technical SEO and AI readability for <hostname>. Group the measured findings by area. Quote the short evidence for each finding. Keep separate recommendations for AEO, GEO and content quality. Flag any unmeasured questions.

Check only the requested hostname. Do not expand to competitors or other clients. The score cannot establish rankings or citation frequency.

## 3. Weekly visibility review

> Compare this week's scan of <hostname> with my prior dated result. Note any score change and new evidence. Tell me if the measurements cannot be compared.

Run manually unless the owner explicitly sets up a schedule. Reuse recent results. Keep only domain, UTC time, scoring version and score in an approved project record. No recurring job is installed.

## 4. After deployment

> Verify <hostname> after the production release at <UTC timestamp>. Compare with the attached baseline only if the scan is newer than deployment and the scoring versions match.

For GitHub use the [pinned Action and deployment job](https://github.com/Nexis-ai-tech/nexis-scan-action#after-a-successful-production-deployment). A cached response cannot verify release changes. Wait until the 24-hour reuse window expires. Never force a refresh or change the domain to avoid limits.

## 5. Client handoff

> Prepare a client-ready note for <hostname> in my language. Give the measurement date and scope, score, evidence, limitations and next checks. Do not send it.

Use this format in the response.

- **Site and time** — public hostname, UTC scan time, cached or fresh if known.
- **Readiness** — score out of 100 or the reason no score is available. Include the measured areas.
- **Evidence** — up to three returned findings and why they matter. Keep unknowns visible.
- **Change** — compare numeric scores only for the same hostname, known matching rubric and later timestamp. Report current minus previous in points. Otherwise explain the missing evidence.
- **Next checks** — distinguish your recommendations from what the scanner measured.

## 6. Agency report for a single client

> Use an existing dated result for <hostname> if available. Otherwise run one approved public scan. Write a three-line client brief with the measurement date, what could be checked and one next step. Label reused results. Withhold the score if unavailable. Keep the draft local and wait for permission to share.

Use a separate context for each client. Exclude email, private links, identifiers and unrelated customer data. Never paste a one-time report link into a public channel.

## Use with n8n or a coding agent

Import [the manual n8n workflow](https://nexis-ai.tech/integrations/nexis-scan-n8n.json) into a trusted instance. Review its HTTP nodes before running. Set the public domain, choose one prompt above and use the final result as evidence. The workflow sends no email and needs no credentials. A pending response requires polling the existing job ID. Stop on errors or limits. Use the [Nexis Scan skill](https://github.com/Nexis-ai-tech/nexis-scan-skill) with a compatible coding agent or supply the selected prompt and a configured Nexis tool. Never paste private credentials into a prompt.
