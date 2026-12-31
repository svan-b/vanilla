---
name: prepare
description: Prepare for a call or a meeting out of earlier ones in Vanilla, i.e. what was said with these people last time, who owes what, what is open and what to ask. Use before a call, or when somebody asks what was last discussed with a person, a company or on a deal.
argument-hint: [who it is with, or what it is about]
---
Prepare the owner for a meeting out of what is in Vanilla. It is with, or about: $ARGUMENTS

1. If nobody is named and a calendar is connected, take the next meeting on it. If there is no calendar, ask who it is with
2. find_meetings with the person, then with the company or the subject, and with `project` when they are filed under one. Read the last two or three that fit, and an older one when the last ones point back to it
3. get_log with `who` for each of the people, and with `who` "me", for what is still owed either way

Then one page at most:

- **Last time**: the day, and what it came to in two sentences
- **You owe them** and **they owe you**: with by when, and whether that has passed
- **Open**: what was left open, and what was only floated
- **Figures**: the last ones given, with the day
- **Ask**: three to five questions that follow from the above, each in one sentence that can be said out loud

Say which meeting each thing comes from. If there is nothing on these people, say so rather than filling the page.
