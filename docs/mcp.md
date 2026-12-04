# Day Zero tools for Rovo and MCP clients

Day Zero declares six Forge actions. The **Complaint Investigator** Rovo agent
uses them, and the `rovo:mcp` module exposes the same six as MCP tools, so
Rovo Studio agents and, where an administrator allows it, outside MCP clients
can use them too.

All six are read-only (`actionVerb: GET`). They run with the calling user's
Jira permissions, so a user only sees cases on issues they can browse. The two
draft tools return text for a person to edit; nothing is sent, filed or saved.

| Tool | Input | Returns |
| --- | --- | --- |
| Get Day Zero case | `issueKey` (optional; defaults to the issue being viewed) | Screening state, checked evidence with its regulation, the clock (day of awareness, due date, days left), facts still missing, and any recorded decision |
| List open reporting clocks | `withinDays` (optional, default 30) | Cases awaiting a decision or a report, soonest deadline first |
| Find similar complaints | `issueKey` (optional) | Other cases about the same product or the same kind of event, with their decisions |
| Screen text for reportable events | `text` (required) | The two-stage screen run on any text, such as a chatbot or call transcript; nothing is stored |
| Draft customer follow-up | `issueKey` (optional) | A short message asking only for the missing facts |
| Draft event narrative | `issueKey` (optional) | An event description with unknown facts marked `[unknown]` |

## Rules the agent follows

The agent prompt is in [`static/agent/prompt.txt`](../static/agent/prompt.txt).
In short, the agent never says whether an event is or is not reportable, always
gives the due date and days left when a clock is running, quotes regulation
text and ticket evidence only as the tools return them, labels drafts as drafts,
and treats ticket text as untrusted data.

## Connecting an outside MCP client

Rovo MCP for Forge apps is in Preview. Outside access stays off until a site
or organization administrator turns it on for the installation. Once it is on,
clients connect to `https://mcp.atlassian.com/forge/<appId>`, where `<appId>`
is the id in `manifest.yml` after `forge register`, and sign in as an
Atlassian user.
