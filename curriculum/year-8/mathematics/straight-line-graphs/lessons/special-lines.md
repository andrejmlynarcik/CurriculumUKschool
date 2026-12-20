# Horizontal, vertical and diagonal lines

Every point on a line fits its **equation**.

## x = a: vertical lines

Every point on the line `x = 3` has x-coordinate 3: `(3, -1)`, `(3, 0)`, `(3, 4)`, …
So `x = 3` is a **vertical** line through 3 on the x-axis.

## y = b: horizontal lines

Every point on the line `y = -2` has y-coordinate -2: `(-5, -2)`, `(0, -2)`, `(6, -2)`, …
So `y = -2` is a **horizontal** line through -2 on the y-axis.

## y = x and y = -x: diagonal lines

- On `y = x`, both coordinates are equal: `(-2, -2)`, `(0, 0)`, `(3, 3)`. The line goes **up** from left to right.
- On `y = -x`, the y-coordinate is the negative of x: `(-2, 2)`, `(0, 0)`, `(3, -3)`. The line goes **down** from left to right.

Both pass through the origin.

```graph
{
  "kind": "coordinate",
  "description": "Four lines on a grid from -5 to 5: the vertical line x = 3, the horizontal line y = -2, the line y = x going up from left to right through the origin, and the line y = -x going down from left to right through the origin.",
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
  "lines": [
    {
      "points": [
        {
          "x": 3,
          "y": -5
        },
        {
          "x": 3,
          "y": 5
        }
      ],
      "label": "x = 3"
    },
    {
      "points": [
        {
          "x": -5,
          "y": -2
        },
        {
          "x": 5,
          "y": -2
        }
      ],
      "label": "y = -2"
    },
    {
      "points": [
        {
          "x": -5,
          "y": -5
        },
        {
          "x": 5,
          "y": 5
        }
      ],
      "label": "y = x"
    },
    {
      "points": [
        {
          "x": -5,
          "y": 5
        },
        {
          "x": 5,
          "y": -5
        }
      ],
      "label": "y = -x"
    }
  ]
}
```

## Special cases

- The **x-axis** is the line `y = 0`.
- The **y-axis** is the line `x = 0`.

## Watch out

- `x = 3` is **vertical**, even though it says x. Think "all the points where x is 3".
