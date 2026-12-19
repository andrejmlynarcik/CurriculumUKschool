# Averages from a frequency table

A **frequency table** shows how many times each value appears.

**Worked example:** the goals a team scored in 10 matches.

```graph
{
  "kind": "bar",
  "description": "A bar chart of goals scored in 10 matches: 0 goals in 2 matches, 1 goal in 4 matches, 2 goals in 3 matches and 3 goals in 1 match.",
  "categoryLabel": "Goals scored",
  "y": {
    "min": 0,
    "max": 5,
    "step": 1,
    "label": "Number of matches"
  },
  "bars": [
    {
      "label": "0",
      "value": 2
    },
    {
      "label": "1",
      "value": 4
    },
    {
      "label": "2",
      "value": 3
    },
    {
      "label": "3",
      "value": 1
    }
  ]
}
```

| Goals | Frequency (matches) | Goals × frequency |
| ----- | ------------------- | ----------------- |
| 0     | 2                   | 0                 |
| 1     | 4                   | 4                 |
| 2     | 3                   | 6                 |
| 3     | 1                   | 3                 |
| Total | 10                  | 13                |

- **Mode:** the value with the highest frequency: **1 goal**.
- **Mean:** total goals ÷ number of matches = `13 ÷ 10 = 1.3` goals.
- **Median:** there are 10 matches, so the median is halfway between the 5th and 6th values. Counting through the table: the 1st and 2nd are 0, the 3rd to 6th are 1. Both the 5th and 6th are 1, so the median is **1 goal**.
- **Range:** `3 - 0 = 3` goals.

## Watch out

- The mode is the **value** (1 goal), not its frequency (4).
- For the mean, divide by the **total frequency** (10 matches), not by the number of rows (4).
