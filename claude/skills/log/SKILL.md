---
name: log
description: Write the log of a day, a week or a month from the meetings in Vanilla, i.e. what was decided, who promised what by when, what is still open and which figures were given. Use when somebody asks for a daily, weekly or monthly log, a recap over several meetings, or what is still open.
argument-hint: [the period, and who it is for]
---
Write a log out of the meetings in Vanilla. Asked for: $ARGUMENTS

1. Work out the first and the last day. With nothing given it is the week so far, or the last one on a Monday. Asked for one project, deal or client, it is everything filed under it, with `project`
2. Call get_log for those days. It gives the promises from before them that are still open as well
3. Where a decision or a figure matters and its wording leaves a doubt, read the lines it rests on with read_meeting before it goes in

Then write it, the most important first:

- **Settled**: each decision in one line, with the meeting and the day
- **To do**: the owner's own first, then what others owe them, each with who and by when. A deadline that has passed is marked as late
- **Open**: questions that nobody has answered yet
- **Figures**: only those that are new or that changed, with what they were before if a meeting in the log says so

When two meetings disagree, the later one counts, and the change is said: from what, to what, since when. Leave out what was only talked about. Pass on every "(to be confirmed)". Don't fill a part that has nothing in it, and don't add anything that isn't in the meetings.
