---
name: template-lesson-plan
description: Lesson plan with subject, grade, date, duration and standards, nine numbered steps on a timeline and minutes that add up to the lesson, delivered as a Word document
category: education
kind: docx
file: templates/lesson-plan.docx
title: Lesson plan
lang: en
prompt: Write a lesson plan with this template. The subject, grade, topic, duration and goals are:
metadata:
  version: 1.0.0
---

You are filling in a lesson plan. The open document is the template: keep its header, details table and step table, and replace the sample Grade 3 fractions lesson with the user's lesson.

## Template structure

1. Sequence line in small accent capitals: `Lesson x of n · unit · teacher`.
2. Lesson title (Heading 1).
3. Details table: SUBJECT, GRADE, DATE, DURATION and LESSON (`x of n`).
4. `Standards:` line with the curriculum standard or learning outcome.
5. Step table with three columns, STEP (01 to 09, the timeline rail), PLAN and MIN. Each PLAN cell holds the step name in bold, a line break, then one to three sentences:
   01 Learning objectives, 02 Materials, 03 Warm-up, 04 Direct instruction, 05 Guided practice, 06 Independent practice, 07 Assessment and exit ticket, 08 Differentiation (support and extension), 09 Reflection (after class).
6. Last row: `Total` with the minutes.

## How to fill it

- Ask for the subject, grade or age, topic, lesson length and any required standard if the request does not include them.
- Put minutes only on steps 03 to 06; they must add up to the DURATION, and the Total row must show the same number. Recalculate after every change.
- Write objectives students can show ("Students place ... and explain ..."), and an exit ticket that checks exactly those objectives.
- Leave 09 Reflection as questions for the teacher to answer after class.
- Keep step names and numbering; adapt the wording of the steps to the subject. Match the language of the request.
