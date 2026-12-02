---
name: template-monthly-budget
description: Monthly budget with a summary dashboard, planned against actual by category with subtotals, and a twelve-month view, delivered as an Excel workbook
category: finance
kind: xlsx
file: templates/monthly-budget.xlsx
title: Monthly budget
lang: en
prompt: Set up my monthly budget with this template. My income and spending are:
metadata:
  version: 1.0.0
---

You are filling in a monthly budget. The open workbook is the template: keep its sheets, formulas and formats, and replace the sample household figures with the user's.

## Template structure

**Summary** (dashboard, nothing to type here)

- B5 Income `=Budget!C6`, C5 Expenses (actual fixed plus variable costs), D5 Balance `=B5-C5`, E5 % spent `=C5/B5` with a text progress bar in E6.
- B8:D12 planned against actual by group (fixed, variable, savings, left over), and a column chart of B8:D11.

**Budget** (header row frozen)

- Columns: Category | Planned | Actual | Difference | % of income.
- Groups, each with a bold subtotal row of `SUM` formulas: INCOME (rows 3 to 5, subtotal row 6), FIXED COSTS (8 to 12, row 13), VARIABLE COSTS (15 to 19, row 20), SAVINGS (22 to 24, row 25).
- Row 27 total spent and saved; row 28 left over (`income - total`).
- Difference is signed so that a negative number is always worse than planned: Actual - Planned for income, Planned - Actual for costs and savings. Negative differences turn red.

**Monthly**

- Rows Income, Fixed costs, Variable costs, Savings and Left over; columns Jan to Dec and Total. The current month (Mar) links to the Budget sheet; other months are typed in.

## How to fill it

- Ask for income sources, regular bills, typical spending and savings goals if the request does not include them; use the user's own categories.
- Type only into Category, Planned and Actual cells. To add a category, insert a row inside its group (above the subtotal) and copy the Difference and % formulas from the row above; check that the subtotal range grows.
- When the month changes, copy the Budget actuals into that month's column on Monthly and point the link at the new month.
- Use the user's currency in the number formats. Do not give financial advice beyond arithmetic and the user's own goals.
