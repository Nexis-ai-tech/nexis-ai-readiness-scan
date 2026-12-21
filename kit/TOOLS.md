# What we use for public delivery

Install only what you choose, yourself. The links below go to the maintainers. Existing accounts, third-party model calls, runners and hosting can incur costs. A local Markdown handoff needs none of them.

| Task | Our public-facing tools | When to use them |
|---|---|---|
| Review a delivery | [Nexis AI Readiness Scan instructions](../skills/nexis-ai-readiness-scan/SKILL.md) and a text editor | Copy a reviewed file manually. Use your existing assistant if allowed. |
| Collaborate on code | [Git](https://git-scm.com/) and [GitHub](https://github.com/) | Review changes. Keep client reports outside version control. |
| Run the optional local examples | [Node.js](https://nodejs.org/) and the [Nexis CLI](../README.md#command-line-tool) | We tested with Node 24. Choose a supported LTS release yourself. No dependency installation needed. |
| Check layouts | [Playwright](https://playwright.dev/) and Chrome | We use these for local layout checks. Optional for your own site. |
| Build selected website components | [React](https://react.dev/), [Vite](https://vite.dev/) and [Tailwind CSS](https://tailwindcss.com/) | These are examples from our public website. Keep your existing stack. |
| Prepare a demo | [FFmpeg](https://ffmpeg.org/) | Used for the sample video. No recording of client sessions required. |

For online work, choose **one** approved route to Nexis. An existing MCP connection, A2A client, HTTPS client or the optional CLI can handle the call. See [manual setup](../README.md#install-the-skill). We do not install a gateway, extension, tracking pixel or software on the customer website.

## What reaches Nexis

| Action | Observation |
|---|---|
| Read the file locally, edit the template, compare saved records locally | No request to Nexis. Your editor, Git host or AI provider has its own policies. |
| Run a live check | Your client contacts Nexis with the approved public hostname. The scanner visits the public site and may use the hostname for web search. Ordinary network metadata accompanies requests. |
| Collect a result | The service can record channel, action, hostname, time, outcome, duration, a rotating caller hash and a client label from the user agent. Polling can be automatic. |
| Deliver a note yourself | Nexis cannot infer whether the customer received it from a scan request. |

A self-installed skill does not send installation events. The service can count scan calls even without a recognizable label. Labels can be missing or changed by the host. Do not put names, emails or project IDs into the user agent. A scan does not provide Nexis with your customer's visitor analytics.

For a strict no-network task, work in a local editor with offline notes. Keep all credentials, customer files and private URLs out of prompts.
