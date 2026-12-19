# Gradient, intercept and y = mx + c

## Gradient

The **gradient** measures how steep a line is.

`gradient = change in y ÷ change in x`

**Worked example 1:** a line passes through `(1, 2)` and `(3, 8)`.

- Change in y: `8 - 2 = 6`
- Change in x: `3 - 1 = 2`
- Gradient: `6 ÷ 2 = 3`

A line going **up** from left to right has a **positive** gradient. A line going **down** has a **negative** gradient.

```graph
{
  "kind": "coordinate",
  "description": "A straight line through (1, 2) and (3, 8). From (1, 2) to (3, 8), y goes up by 6 while x goes up by 2, so the gradient is 3.",
  "x": {
    "min": -1,
    "max": 4,
    "step": 1,
    "label": "x"
  },
  "y": {
    "min": -4,
    "max": 11,
    "step": 1,
    "label": "y"
  },
  "lines": [
    {
      "points": [
        {
          "x": -1,
          "y": -4
        },
        {
          "x": 4,
          "y": 11
        }
      ]
    }
  ],
  "points": [
    {
      "x": 1,
      "y": 2,
      "label": "(1, 2)"
    },
    {
      "x": 3,
      "y": 8,
      "label": "(3, 8)"
    }
  ]
}
```

## y-intercept

The **y-intercept** is where the line crosses the y-axis, where `x = 0`.

## y = mx + c

Any straight line (except vertical lines) can be written as `y = mx + c`:

- `m` is the **gradient**;
- `c` is the **y-intercept**.

**Worked example 2:** `y = 4x - 1` has gradient 4 and crosses the y-axis at `(0, -1)`.

**Worked example 3:** `y = 5 - 2x` can be written `y = -2x + 5`. The gradient is -2 and the y-intercept is 5.

**Worked example 4:** a line has gradient 3 and crosses the y-axis at `(0, -4)`. Its equation is `y = 3x - 4`.

## Parallel lines

Parallel lines have the **same gradient**. `y = 2x + 1` and `y = 2x - 6` are parallel.

## Watch out

- The gradient is the number **multiplying x**, not the first number you see: in `y = 5 - 2x`, m is -2.
- Gradient is change in y **over** change in x, not the other way round.
