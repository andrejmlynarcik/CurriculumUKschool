# Venn diagrams

A **Venn diagram** sorts things into overlapping circles inside a rectangle.

- Each circle is a **set**, such as "likes football".
- The **overlap** is the things in **both** sets.
- The space outside the circles, but inside the rectangle, is the things in **neither** set.

**Worked example:** in a class of 30 pupils, 18 like football, 12 like tennis and 5 like both.

Fill the overlap **first**, then the rest:

| Region of the diagram | Working           | Pupils |
| --------------------- | ----------------- | ------ |
| Both (the overlap)    | given             | 5      |
| Football only         | `18 - 5`          | 13     |
| Tennis only           | `12 - 5`          | 7      |
| Neither (outside)     | `30 - 13 - 5 - 7` | 5      |

Check: `13 + 5 + 7 + 5 = 30` pupils.

## Probabilities from a Venn diagram

Choose a pupil at random:

- `P(likes both) = 5/30 = 1/6`
- `P(likes football) = 18/30 = 3/5` (football only **and** both)
- `P(likes neither) = 5/30 = 1/6`

## Watch out

- Do not put 18 in the football-only region. The 18 includes the 5 who like both.
- Remember the pupils **outside** both circles.
