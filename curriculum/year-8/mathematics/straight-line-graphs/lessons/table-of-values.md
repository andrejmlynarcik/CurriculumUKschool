# Drawing graphs from a table of values

To draw the graph of an equation such as `y = 2x - 3`:

1. Choose some x values, such as -1 to 3.
2. Substitute each into the equation to find y.
3. Plot the points `(x, y)`.
4. Join them with a **straight line** using a ruler, and extend it to the edges of the grid.

**Worked example:** `y = 2x - 3`

| x   | -1  | 0   | 1   | 2   | 3   |
| --- | --- | --- | --- | --- | --- |
| y   | -5  | -3  | -1  | 1   | 3   |

For `x = -1`: `y = 2 × (-1) - 3 = -2 - 3 = -5`.

Plot `(-1, -5)`, `(0, -3)`, `(1, -1)`, `(2, 1)` and `(3, 3)`, and join them.

```graph
{
  "kind": "coordinate",
  "description": "The graph of y = 2x - 3: the points (-1, -5), (0, -3), (1, -1), (2, 1) and (3, 3) joined by a straight line.",
  "x": {
    "min": -2,
    "max": 4,
    "step": 1,
    "label": "x"
  },
  "y": {
    "min": -7,
    "max": 5,
    "step": 1,
    "label": "y"
  },
  "lines": [
    {
      "points": [
        {
          "x": -1,
          "y": -5
        },
        {
          "x": 3,
          "y": 3
        }
      ],
      "label": "y = 2x - 3"
    }
  ],
  "points": [
    {
      "x": -1,
      "y": -5
    },
    {
      "x": 0,
      "y": -3
    },
    {
      "x": 1,
      "y": -1
    },
    {
      "x": 2,
      "y": 1
    },
    {
      "x": 3,
      "y": 3
    }
  ]
}
```

## Check your table

For a straight line, the y values go up (or down) by the **same amount** each time. Here they go up by 2 each time. If one value breaks the pattern, check it again.

## Watch out

- Take care with negatives: `2 × (-1) - 3` is `-5`, not `-1`.
- Equations like `y = 2x - 3` always give a **straight** line. Use a ruler; don't join the dots with a curve.
