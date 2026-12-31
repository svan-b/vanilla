---
name: names
description: Put the names in a Vanilla meeting right, i.e. who each voice is and how people, companies and terms are spelled, going by the invite, the contacts and what was said. Use when notes say Speaker 2, or when a name in them is wrong.
argument-hint: [which meeting]
---
Put the names in a meeting right. Asked for: $ARGUMENTS

1. read_meeting with both notes and transcript, the last meeting if none is named
2. Collect what is known about who was there: the invite in a connected calendar at that time, contacts, earlier meetings with the same people through find_meetings
3. A voice gets a name only when something shows it: somebody is addressed and that voice answers, a voice says its own name, or only one voice and one invited person are left. If two people could be it, leave the number
4. Spelling: compare the names marked as only heard, and each name and company in the notes, with the invite and the contacts. Change one only when it is clearly the same person or company
5. Make the changes with change_meeting, `speaker` for voices and `word` for spelling. `word` changes it everywhere in the meeting

Then list what was changed and on what grounds, and what is still open. A wrong name is worse than a number.
