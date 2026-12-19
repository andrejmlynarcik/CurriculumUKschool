# Real-life graphs

Graphs can show how two real quantities are linked. Always read the **axis labels** and **units** first.

## Conversion graphs

A conversion graph changes one unit into another, such as pounds to euros. It is a straight line through the origin.

**Worked example 1:** a conversion graph passes through `(0, 0)` and `(10, 12)`, with pounds (£) across and euros (€) up.

- £10 = €12.
- To convert £25, notice that £5 = €6, so £25 = 5 × €6 = **€30**.

```graph
{
  "kind": "coordinate",
  "description": "A conversion graph from pounds to euros: a straight line from (0, 0) to (50, 60), with pounds across and euros up. It passes through (10, 12), so £10 = €12.",
  "x": {
    "min": 0,
    "max": 50,
    "step": 5,
    "label": "Pounds (£)"
  },
  "y": {
    "min": 0,
    "max": 60,
    "step": 5,
    "label": "Euros (€)"
  },
  "lines": [
    {
      "points": [
        {
          "x": 0,
          "y": 0
        },
        {
          "x": 50,
          "y": 60
        }
      ]
    }
  ],
  "points": [
    {
      "x": 10,
      "y": 12,
      "label": "(10, 12)"
    }
  ]
}
```

## Distance–time graphs

Time is across and distance from the start is up.

- A **sloping** line means moving. The steeper the line, the faster.
- A **horizontal** line means **stopped**: time passes but the distance doesn't change.
- The **gradient is the speed**: `speed = distance ÷ time`.

**Worked example 2:** a cyclist's graph goes from `(0, 0)` to `(2, 30)`, with hours across and kilometres up.

- They travel 30 km in 2 hours.
- Speed = `30 ÷ 2 = 15` km per hour.

```graph
{
  "kind": "coordinate",
  "description": "A cyclist's distance–time graph, with hours across and kilometres up. A straight line from (0, 0) to (2, 30), then level from (2, 30) to (3, 30) while the cyclist stops, then a straight line to (5, 60).",
  "x": {
    "min": 0,
    "max": 5,
    "step": 1,
    "label": "Time (hours)"
  },
  "y": {
    "min": 0,
    "max": 60,
    "step": 10,
    "label": "Distance (km)"
  },
  "lines": [
    {
      "points": [
        {
          "x": 0,
          "y": 0
        },
        {
          "x": 2,
          "y": 30
        },
        {
          "x": 3,
          "y": 30
        },
        {
          "x": 5,
          "y": 60
        }
      ]
    }
  ]
}
```

## What the gradient means

The gradient is "how much the up quantity changes for each 1 of the across quantity". For example, on a graph of a taxi fare against miles, a gradient of 2 means the fare goes up **£2 for every mile**. The y-intercept is the fixed charge before you travel at all.

## Watch out

- A horizontal line on a distance–time graph means **not moving**, not "moving at a steady speed".
