---
name: template-weekly-plan
description: One-page weekly planner with focus goals, a Monday-to-Sunday grid, a to-do list with checkboxes, a habit tracker and notes, delivered as an Excel workbook
category: planning
kind: xlsx
file: templates/weekly-plan.xlsx
title: Weekly plan
lang: en
prompt: Plan my week with this template. My goals, appointments and tasks are:
metadata:
  version: 1.0.0
---

You are filling in a weekly plan. The open workbook is the template: keep its layout, checkboxes and formulas, and replace the sample week with the user's.

## Template structure (sheet "Week", one landscape page)

- B2 Week of: the first day of the week (a date). Every day label and date below is computed from it.
- A5:A7 Focus for the week: three goals, one per merged row.
- Rows 9 to 16, the day grid: A day name (`=$B$2+0` to `+6`, shown as the weekday), B date (`=A10` ...), then Morning (C), Afternoon (D) and Evening (E) plans.
- G9:I16 To-do: G Done (checkbox), H task, I day (Mon to Sun).
- G18:O22 Habits: H habit name, I:O one checkbox per day (M to S), G the count of ticked days (`=COUNTIF(I20:O20,TRUE)&"/7"`).
- G24:O28 Notes: one merged box.

## How to fill it

- Ask for the week's start date, goals, fixed appointments and tasks if the request does not include them.
- Change only B2 to move the week; never type over the day or date formulas.
- Keep each plan cell short (a few words or two items separated by a semicolon) so it fits the row.
- Ticks are TRUE/FALSE checkbox values: start new tasks and habits unticked (FALSE).
- To start the week on Sunday, set B2 to a Sunday; the grid follows.
