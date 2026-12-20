# Coordinates in four quadrants

A coordinate grid has two axes that cross at the **origin**, `(0, 0)`.

- The **x-axis** goes across. Numbers to the right are positive, to the left negative.
- The **y-axis** goes up. Numbers above the origin are positive, below negative.

A point is written `(x, y)`: **across first, then up or down**. A way to remember it: "along the corridor, then up the stairs".

## The four quadrants

The axes split the grid into four quadrants:

| Quadrant     | x        | y        | Example    |
| ------------ | -------- | -------- | ---------- |
| top right    | positive | positive | `(3, 2)`   |
| top left     | negative | positive | `(-3, 2)`  |
| bottom left  | negative | negative | `(-3, -2)` |
| bottom right | positive | negative | `(3, -2)`  |

**Worked example:** plot `(-4, 1)`.

1. Start at the origin.
2. Move **4 left**, because x is -4.
3. Move **1 up**, because y is 1.

```graph
{
  "kind": "coordinate",
  "description": "A grid from -5 to 5 on both axes, with four points: (3, 2) in the top right, (-3, 2) in the top left, (-3, -2) in the bottom left and (3, -2) in the bottom right.",
  "x": {
    "min": -5,
    "max": 5,
    "step": 1,
    "label": "x"
  },
  "y": {
    "min": -5,
    "max": 5,
    "step": 1,
    "label": "y"
  },
  "points": [
    {
      "x": 3,
      "y": 2,
      "label": "(3, 2)"
    },
    {
      "x": -3,
      "y": 2,
      "label": "(-3, 2)"
    },
    {
      "x": -3,
      "y": -2,
      "label": "(-3, -2)"
    },
    {
      "x": 3,
      "y": -2,
      "label": "(3, -2)"
    }
  ]
}
```

## Points on the axes

- A point on the **x-axis** has y-coordinate 0, such as `(5, 0)`.
- A point on the **y-axis** has x-coordinate 0, such as `(0, -2)`.

## Watch out

- `(2, 5)` and `(5, 2)` are different points. The x-coordinate always comes first.
