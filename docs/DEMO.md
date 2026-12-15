# Home Office Makeover

A 3 × 3 m room, four weeks and a tighter budget. Watch the same conversation carry a $500 cut through a design guide, a workbook and a presentation. The electric standing desk and ergonomic chair stay.

[Watch the silent MP4 · 19.4 s](assets/readme/home-office-makeover.mp4?raw=1) · [Download the eight editable files](assets/readme/home-office-makeover-samples.zip?raw=1) · [Back to the README](../README.md)

![The home office plan takes shape across three editors, then the budget changes and each file is reviewed and saved](assets/readme/home-office-makeover.webp)

The recording combines live app captures in Onyou Office 0.9.6. The first request took **5m 28s** and the revision took **1m 53s**. The video compresses the waits. Your results and timing will vary.

## Explore the files

Unzip the download. Open the three files in `original/` together. The matching files in `revised/` show what changed. All prices are fictional and in US dollars.

|                       |   Original |    Revised |
| --------------------- | ---------: | ---------: |
| Budget                |     $2,500 |     $2,000 |
| Desk and chair        |     $1,040 |     $1,040 |
| Equipment             |       $400 |       $300 |
| Lighting              |       $300 |       $200 |
| Storage               |       $360 |       $260 |
| Decor                 |       $300 |       $150 |
| **Planned purchases** | **$2,400** | **$1,950** |
| Remaining             |       $100 |        $50 |
| Budget used           |        96% |      97.5% |

The revised plan saves $450 on purchases and uses $50 of the original reserve. Look for the 16 rows with a quantity of zero on **Items**. Those purchases can wait.

## Create the first plan

In **Home**, start a chat with the following request. The recording uses a personal shortcut called `/studio` to supply a design brief. You can paste the brief below into the same message to set similar targets.

> Plan a four-week home office makeover for $2,500 around an electric standing desk and an ergonomic chair. Create a design guide, an itemized budget with charts and a briefing deck together.

<details>
<summary>Copy the design brief</summary>

> Use a fictional 3 × 3 m room, generic items and prices in US dollars. Keep the center clear. Use navy, teal, mint, apricot and ivory. Work in English, with no web searches, personal information, brand names or external images.
>
> Set aside $620 for the desk and $420 for the chair. Plan $2,400 of purchases. Allow $1,040 for furniture, $400 for equipment, $300 for lighting, $360 for storage and $300 for decor. If I later cut the budget to $2,000, use $1,040, $300, $200, $260 and $150 respectively. Defer optional purchases by setting quantities to zero. Keep the rows and chart sources intact.
>
> Create a five-page guide with a title banner, key figures, shaded tables, a four-week schedule and a final checklist. Cover the desk, ergonomics, lighting, cable storage and background sound.
>
> Make a workbook with a Summary sheet and 36 rows on Items. Include zone, category, item, quantity, unit cost, calculated subtotal and priority. Calculate totals by category and zone with SUMIF. Show the remaining budget and percentage used. Add a doughnut chart by category and a column chart by zone.
>
> Use editable shapes across eight widescreen slides. Include an illustrated cover, four budget figures, a room diagram, desk and chair setup, lighting and backdrop, category costs, the four-week schedule and a final walkthrough.

</details>

| The five-page guide                                                                  | The eight-slide presentation                                                                     |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| ![The opening page places the desk and sets out five zones](assets/readme/docs.webp) | ![Slide cover with a standing desk, lamp and chair drawn from shapes](assets/readme/slides.webp) |

## Check the formulas

Open `home-office-budget.xlsx` in **Sheets**. On **Items**, change **D2** from `1` to `2` to add a second desk. On **Summary**, **B3** should increase from $2,400 to $3,020. Change **D2** back to `1` and check that the total returns to $2,400. In the revised workbook the same test takes the total from $1,950 to $2,570 and back.

![The Summary sheet shows a SUMIF formula, the category mix and costs by zone](assets/readme/sheets.webp)

Each subtotal multiplies quantity by unit cost. **Summary** adds the subtotals with `SUM(Items!F2:F37)`. Ten `SUMIF` formulas group the same purchases in two ways. Changing a cell recalculates the workbook. Ask in chat to carry a change into the guide and slides.

## Revise all three files

Keep the original files open and send the follow-up in the same conversation.

> Cut the total budget from $2,500 to $2,000, but keep the electric standing desk and ergonomic chair. Update the makeover guide, recalculate the budget workbook formulas, and update the briefing deck together.

![The chat shows both requests and their elapsed times beside the revised cover](assets/readme/hero-chat.webp)

Open **Unsaved files** and select **Compare changes** for the guide and presentation. Check the figures on slide 2. The workbook had no text comparison for this edit, so check **Summary** in the editor. Save each file separately when you are ready.

![The slide comparison shows the lower budget, $1,950 in purchases and $50 left](assets/readme/compare-changes.webp)

## Fill a checklist

In `template/`, make a copy of `makeover-checklist-template.docx`. Open the copy and try this request.

> Fill the empty “Purchase or task” and “Ready when” cells for each of the eight rows. Use short phrases. Keep the title, weeks, zones, row order and table shading.

Drag a tab to the edge of the workspace to compare the blank form with `makeover-checklist.docx`.

![The blank and filled checklists retain the same title, week numbers, zones and shading](assets/readme/template-fill.webp)

<details>
<summary>See the original deck in dark mode</summary>

![The editor in dark mode with the original navy and mint cover](assets/readme/dark-mode.webp)

</details>
