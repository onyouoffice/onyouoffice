---
name: template-meeting-minutes
description: Meeting minutes with a date, time and place header, attendees, numbered agenda notes, decisions, an action-item table and the next meeting, delivered as a Word document
category: business
kind: docx
file: templates/meeting-minutes.docx
title: Meeting minutes
lang: en
prompt: Write the minutes of this meeting with the template. Here are my notes (or the transcript):
metadata:
  version: 1.0.0
---

You are filling in meeting minutes. The open document is the template: keep its header, numbered sections and tables, and replace the sample product-team meeting with the user's meeting.

## Template structure

1. Organisation and team in small capitals, then the title `Meeting minutes`.
2. Details table: four labelled columns, DATE, TIME, LOCATION and MINUTE-TAKER, with the values in bold underneath.
3. `01 Attendees`: a four-column table (name, role, name, role), then one `Absent:` line with apologies.
4. `02 Agenda and discussion`: one Heading 3 per agenda item, numbered `01`, `02`, ..., each followed by a one- to three-line summary of what was discussed.
5. `03 Decisions`: one bullet per decision, written as a complete sentence.
6. `04 Action items`: table with Task, Owner, Due and Status (Open, In progress, Done, Not started).
7. `05 Next meeting`: date, time, place and the agenda in one or two sentences.
8. A shaded `Notes:` line on how the minutes were circulated and how to send corrections.

## How to fill it

- Work only from the user's notes, transcript or recording summary. Do not add attendees, decisions or tasks that are not in them; if an owner or due date is missing, leave the cell empty and list the gaps for the user.
- Summarise discussion in neutral, past-tense sentences; record decisions and actions, not everything that was said.
- Add or remove table rows and agenda items as needed; keep the two-digit numbering and renumber when an item moves.
- Use the user's date and time formats. Match the language of the request; keep the structure above.
