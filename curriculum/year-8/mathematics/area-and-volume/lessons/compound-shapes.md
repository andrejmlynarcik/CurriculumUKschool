# Compound shapes

A **compound shape** is made of simpler shapes, such as rectangles and triangles.

## Area

Split the shape into simple shapes, find each area, then add them. Sometimes it is easier to find a big rectangle and **subtract** the missing part.

**Worked example:** this L-shape is drawn on a 1 cm grid.

```graph
{
  "kind": "coordinate",
  "description": "An L-shape drawn on a 1 cm grid. The bottom edge is 8 cm long and the left edge is 6 cm tall. The top edge is 3 cm long. A 5 cm by 3 cm rectangle is cut out of the top right corner.",
  "x": {
    "min": 0,
    "max": 9,
    "step": 1,
    "label": "cm"
  },
  "y": {
    "min": 0,
    "max": 7,
    "step": 1,
    "label": "cm"
  },
  "lines": [
    {
      "points": [
        {
          "x": 0,
          "y": 0
        },
        {
          "x": 8,
          "y": 0
        },
        {
          "x": 8,
          "y": 3
        },
        {
          "x": 3,
          "y": 3
        },
        {
          "x": 3,
          "y": 6
        },
        {
          "x": 0,
          "y": 6
        },
        {
          "x": 0,
          "y": 0
        }
      ]
    }
  ]
}
```

Method 1, split it into two rectangles:

- Bottom rectangle: `8 × 3 = 24` cm²
- Top rectangle: `3 × 3 = 9` cm²
- Total: `24 + 9 = 33` cm²

Method 2, big rectangle minus the missing corner:

- Big rectangle: `8 × 6 = 48` cm²
- Missing corner: `5 × 3 = 15` cm²
- `48 - 15 = 33` cm²

Both methods give the same answer.

## Missing lengths and perimeter

To find the perimeter you need **every** side. Work out missing sides from the ones you know.

In the L-shape, the sides are 8, 3, 5, 3, 3 and 6 cm. The 5 cm side is `8 - 3`, and the 3 cm side going up is `6 - 3`.
Perimeter = `8 + 3 + 5 + 3 + 3 + 6 = 28` cm.

## Watch out

- Check you have not counted any part of the area twice.
- The perimeter of an L-shape is the same as the perimeter of the big rectangle it fits in (`8 + 6 + 8 + 6 = 28` cm), but this only works for shapes with right-angled corners cut out.
