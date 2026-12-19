# Relative frequency and expected outcomes

Sometimes you cannot work out a probability from equally likely outcomes. Instead, you **experiment** and count.

**relative frequency = number of times it happened ÷ number of trials**

A **trial** is one go of the experiment.

**Worked example:** a dice is rolled 60 times.

```graph
{
  "kind": "bar",
  "description": "A bar chart of the results of rolling a dice 60 times: 1 came up 8 times, 2 came up 11 times, 3 came up 9 times, 4 came up 10 times, 5 came up 7 times and 6 came up 15 times.",
  "categoryLabel": "Score on the dice",
  "y": {
    "min": 0,
    "max": 16,
    "step": 2,
    "label": "Frequency"
  },
  "bars": [
    {
      "label": "1",
      "value": 8
    },
    {
      "label": "2",
      "value": 11
    },
    {
      "label": "3",
      "value": 9
    },
    {
      "label": "4",
      "value": 10
    },
    {
      "label": "5",
      "value": 7
    },
    {
      "label": "6",
      "value": 15
    }
  ]
}
```

- A 6 came up 15 times, so the relative frequency of a 6 is `15 ÷ 60 = 0.25`.
- For a fair dice we would expect a 6 about `1/6 × 60 = 10` times. Getting 15 might be chance, or the dice might be **biased** (unfair). Rolling it more times would help to decide.

The **more trials** you do, the better the relative frequency is as an estimate of the probability.

## Expected outcomes

**expected number = probability × number of trials**

**Worked example:** the probability that a seed grows is 0.8. If you plant 50 seeds, you expect `0.8 × 50 = 40` to grow.

## Watch out

- The expected number is what happens **on average**. You will not always get exactly that number.
- A few trials can give a misleading result. Trust the experiment with more trials.
