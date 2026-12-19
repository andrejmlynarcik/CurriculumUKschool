# Scatter graphs and correlation

A **scatter graph** plots pairs of data, to see if they are linked. Each pupil, day or item is one point.

**Worked example:** hours of revision and test scores for 9 pupils.

```graph
{
  "kind": "coordinate",
  "description": "A scatter graph of hours of revision (across) against test score (up) for 9 pupils: (1, 30), (2, 38), (3, 45), (4, 50), (5, 62), (6, 64), (7, 75), (8, 80) and (9, 88). The points go up from left to right. A line of best fit goes from (0, 22) to (10, 96).",
  "x": {
    "min": 0,
    "max": 10,
    "step": 1,
    "label": "Hours of revision"
  },
  "y": {
    "min": 0,
    "max": 100,
    "step": 10,
    "label": "Test score"
  },
  "lines": [
    {
      "points": [
        {
          "x": 0,
          "y": 22
        },
        {
          "x": 10,
          "y": 96
        }
      ],
      "label": "best fit"
    }
  ],
  "points": [
    {
      "x": 1,
      "y": 30
    },
    {
      "x": 2,
      "y": 38
    },
    {
      "x": 3,
      "y": 45
    },
    {
      "x": 4,
      "y": 50
    },
    {
      "x": 5,
      "y": 62
    },
    {
      "x": 6,
      "y": 64
    },
    {
      "x": 7,
      "y": 75
    },
    {
      "x": 8,
      "y": 80
    },
    {
      "x": 9,
      "y": 88
    }
  ]
}
```

## Correlation

| Pattern                               | Correlation |
| ------------------------------------- | ----------- |
| Points go **up** from left to right   | positive    |
| Points go **down** from left to right | negative    |
| No clear pattern                      | none        |

Here the points go up: pupils who revised for longer tended to score higher. This is **positive correlation**.

## Line of best fit

A **line of best fit** is a straight line through the middle of the points, with about as many points on each side. Use it to estimate.

**Worked example:** estimate the score of a pupil who revised for 6.5 hours. Go up from 6.5 on the across axis to the line, then across to the score axis: about **70**.

## Watch out

- Only estimate **inside** the range of the data. The line may not work far beyond it.
- Correlation does not prove that one thing **causes** the other.
