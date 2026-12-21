# Nexis Scan

Check whether a public website is easy for AI assistants to read. This bilingual Agent Skill supports English and Thai requests for SEO, AEO, GEO, launch reviews and client handoffs. It uses the free [Nexis AI scan](https://nexis-ai.tech/free-ai-scan-guide).

## Install

```sh
npx skills add Nexis-ai-tech/nexis-scan-skill --skill nexis-scan
```

For a manual install, copy [skills/nexis-scan](skills/nexis-scan) into your agent's skills directory. The skill contains instructions only. It requires a supported agent with MCP, A2A or HTTPS access. No Nexis account or API key is needed.

## Try it

Ask your agent to check whether AI assistants can read your public website. Include the production hostname you control. For example, ask "Check example.com for AI readiness before launch" with your own domain.

When available, the report gives a score out of 100, five areas and up to three findings. Scores do not measure rankings or citations. [Limits and caching](https://agents.nexis-ai.tech/v1) apply. A recent result may be reused for 24 hours.

## Data and permission

The agent sends the public hostname to Nexis AI for analysis. Nexis receives request metadata and stores scan results. Only submit websites you are authorized to check. Keep private URLs, credentials and files out of requests. Do not use this service to bypass website access controls or rate limits.

## Use of this skill

You may install and use these instructions and share unmodified copies with attribution to Nexis AI. Directories may index the skill and link to this repository. This permission covers the published instructions only. Nexis AI retains its brand and service rights. Do not imply endorsement or present a modified copy as an official Nexis AI release.

## Client work

[Five copyable workflows](WORKFLOWS.md) cover launch checks, SEO reviews, weekly comparisons, post-deployment checks and handoff notes. All start on demand.

## Manual client brief

[Download the inactive n8n workflow](examples/n8n-client-brief.json). Inspect it before importing into your own trusted instance. Set one authorised public hostname. Run manually and review the output locally. No credentials or automatic messages. [Six review templates](WORKFLOWS.md).
