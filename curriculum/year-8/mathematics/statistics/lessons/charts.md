# Bar charts, pie charts and stem-and-leaf diagrams

## Bar charts

Bars are the same width with gaps between them. The height of each bar shows its frequency. Label both axes.

```graph
{
  "kind": "bar",
  "description": "A bar chart of the favourite pets of 30 pupils: dog 12, cat 9, fish 3, rabbit 6.",
  "categoryLabel": "Favourite pet",
  "y": {
    "min": 0,
    "max": 14,
    "step": 2,
    "label": "Number of pupils"
  },
  "bars": [
    {
      "label": "Dog",
      "value": 12
    },
    {
      "label": "Cat",
      "value": 9
    },
    {
      "label": "Fish",
      "value": 3
    },
    {
      "label": "Rabbit",
      "value": 6
    }
  ]
}
```

From this chart, 12 pupils chose a dog and 3 chose a fish, so `12 - 3 = 9` more pupils chose a dog.

## Pie charts

A pie chart shows how a whole is shared. The whole circle is **360°**.

**Worked example:** draw a pie chart of the pets above (30 pupils).

1. Each pupil gets `360° ÷ 30 = 12°`.
2. Multiply each frequency by 12°:

| Pet    | Frequency | Angle            |
| ------ | --------- | ---------------- |
| Dog    | 12        | `12 × 12 = 144°` |
| Cat    | 9         | `9 × 12 = 108°`  |
| Fish   | 3         | `3 × 12 = 36°`   |
| Rabbit | 6         | `6 × 12 = 72°`   |
| Total  | 30        | 360°             |

Check: the angles add up to 360°. Draw each angle with a protractor.

## Stem-and-leaf diagrams

A stem-and-leaf diagram keeps every value and puts them in order. The **stem** is the tens digit and the **leaf** is the units digit. Always give a **key**.

| Stem | Leaves  |
| ---- | ------- |
| 1    | 2 5 7   |
| 2    | 0 3 3 8 |
| 3    | 1 4     |

Key: 1 | 2 means 12.

The values are 12, 15, 17, 20, 23, 23, 28, 31, 34. There are 9 values, so the median is the 5th: **23**.

## Watch out

- In a pie chart, find the angle for **one** item first: `360 ÷ total`.
- Leaves must be in order, and every value needs its own leaf, even repeats.
