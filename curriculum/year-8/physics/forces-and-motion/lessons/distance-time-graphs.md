# Distance-time graphs

A distance-time graph shows how far something has moved. Time goes along the bottom, and distance goes up the side.

| Line                    | What it means            |
| ----------------------- | ------------------------ |
| Flat                    | not moving               |
| Straight and sloping    | moving at a steady speed |
| Steeper                 | moving faster            |
| Curved, getting steeper | speeding up              |

This graph shows Sam's walk to a shop.

```graph
{
  "kind": "coordinate",
  "description": "Sam's walk. Distance rises steadily from 0 m to 120 m between 0 s and 60 s. It stays at 120 m from 60 s to 100 s. It then rises steadily to 200 m at 120 s.",
  "x": {
    "min": 0,
    "max": 120,
    "step": 20,
    "label": "Time (s)"
  },
  "y": {
    "min": 0,
    "max": 200,
    "step": 40,
    "label": "Distance (m)"
  },
  "lines": [
    {
      "points": [
        {
          "x": 0,
          "y": 0
        },
        {
          "x": 60,
          "y": 120
        },
        {
          "x": 100,
          "y": 120
        },
        {
          "x": 120,
          "y": 200
        }
      ],
      "label": "Sam"
    }
  ]
}
```

- **0 to 60 s:** Sam walks at a steady speed.
- **60 to 100 s:** the line is flat, so Sam has stopped.
- **100 to 120 s:** the line is steeper than before, so Sam is moving faster.

## Finding the speed

Speed is the change in distance divided by the change in time.

**Worked example:** what is Sam's speed from 100 s to 120 s?

- Change in distance: 200 − 120 = 80 m.
- Change in time: 120 − 100 = 20 s.
- Speed: 80 ÷ 20 = 4 m/s.

## Watch out

The graph is not a picture of a hill. A line going up means that the distance is increasing, not that Sam is walking uphill.
