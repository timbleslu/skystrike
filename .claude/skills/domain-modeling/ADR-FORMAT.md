# ADR Format

ADRs live in `docs/adr/`, numbered sequentially: `0001-slug.md`, `0002-slug.md`, … Scan `docs/adr/` for the highest number and increment by one. Match the existing ADRs (e.g. `docs/adr/0006-stealth-blown-cover-go-loud.md`).

## Template

```md
# ADR-{NNNN} — {Short title stating the decision}

**Status:** Accepted ({YYYY-MM-DD})

## Context
{The situation and forces at play: what problem, what constraint, what evidence. Cite code (`file.js` `fn`) where it matters.}

## Decision
{What we decided, stated plainly. Bullets for the concrete rules.}

## Consequences
{Downstream effects, trade-offs accepted, what this rules out.}
```

Keep it as short as the decision allows; Context/Decision/Consequences are required, but each can be a sentence or two.

## Optional sections

Only when they add genuine value:

- **Considered Options** (under Decision or its own `##`): only when the rejected alternatives are worth remembering.
- **History** (`### History` under Consequences): later amendments to an accepted ADR.
- **If revisited later**: for a Proposed/Deferred ADR, what would trigger reopening it.

## Status

`Proposed`, `Accepted ({date})`, `Proposed / Deferred → {condition}`, or `Superseded by [ADR-NNNN](./NNNN-slug.md)`.

## When a decision changes

The code says _what_ the app does; an ADR adds _why_. Do not delete old ADRs. Write a new ADR for the new decision (list the old approach under Considered Options: "we did this, and dropped it, because…"), and set the old ADR's status to `Superseded by [ADR-NNNN](…)`. Small amendments that don't reverse the decision go in the existing ADR's `### History`.

Also update `CLAUDE.md` (file map / conventions) and `docs/CHANGELOG.md` if the decision changes them.

## When to offer an ADR

All three of these must be true:

1. **Hard to reverse**: the cost of changing your mind later is meaningful
2. **Surprising without context**: a future reader will look at the code and wonder "why on earth did they do it this way?"
3. **The result of a real trade-off**: there were genuine alternatives and you picked one for specific reasons

If a decision is easy to reverse, skip it: you'll just reverse it. If it's not surprising, nobody will wonder why. If there was no real alternative, there's nothing to record beyond "we did the obvious thing."

### What qualifies

- **Architectural shape.** "We're using a monorepo." "The write model is event-sourced, the read model is projected into Postgres."
- **Integration patterns between contexts.** "Ordering and Billing communicate via domain events, not synchronous HTTP."
- **Technology choices that carry lock-in.** Database, message bus, auth provider, deployment target. Not every library: just the ones that would take a quarter to swap out.
- **Boundary and scope decisions.** "Customer data is owned by the Customer context; other contexts reference it by ID only." The explicit no-s are as valuable as the yes-s.
- **Deliberate deviations from the obvious path.** "We're using manual SQL instead of an ORM because X." Anything where a reasonable reader would assume the opposite. These stop the next engineer from "fixing" something that was deliberate.
- **Constraints not visible in the code.** "We can't use AWS because of compliance requirements." "Response times must be under 200ms because of the partner API contract."
- **Rejected alternatives when the rejection is non-obvious.** If you considered GraphQL and picked REST for subtle reasons, record it; otherwise someone will suggest GraphQL again in six months.
