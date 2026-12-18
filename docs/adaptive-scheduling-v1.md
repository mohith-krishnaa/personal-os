# Adaptive Scheduling V1

Adaptive Scheduling V1 builds a deterministic draft schedule from open tasks using existing estimates, due dates, and scheduled tasks as fixed calendar blocks.

## Planning rules

- The user chooses the start date, workday window, weekdays, planning horizon, and default duration for tasks without estimates.
- The browser's local time zone defines workday boundaries. Existing schedule timestamps are stored as ISO instants.
- Nearer deadlines are scheduled first; priority and estimated duration break ties. A slot must fit wholly inside one work window and end no later than its task deadline.
- Existing scheduled tasks are fixed. The planner never silently moves a task.
- Parent tasks with subtasks are excluded to avoid planning both the parent and its children.
- Backlog tasks are excluded unless the user selects **Include backlog tasks**.
- A draft proposal changes no task. The user saves each slot individually. The server rechecks ownership, task state, estimate, deadline, parent-child structure, and overlaps before updating existing schedule fields.

## Limits and recovery

This version does not infer availability from external calendars, learn user preferences, or split tasks across multiple sessions. Tasks with no estimate use the explicit default selected by the user. Concurrent edits can make a proposal stale; the server rejects slots that now overlap or whose task already has a schedule, and the user can rebuild the plan.

## Verification

Scheduling tests cover local work windows, default durations, busy blocks, subtasks, deadlines, backlog inclusion, current-time boundaries, and request validation. GitHub CI runs the full application suite, typecheck, migration replay, and production build.
