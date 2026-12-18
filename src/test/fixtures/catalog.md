# metric

::metric{label="Latency" value="2.4" as-of="2026-01-01" prior="3.1" target="2" delta="-0.7" source="src:a,src:b"}

# bad number

::metric{label="Latency" value="2.4ms"}

# bar

:::chart{id="chart:load" title="Daily load" x="Day" y="Load" source="src:run" min="0" max="10"}
| Load | Day |
| ---: | --- |
| 10 | Mon |
| 0 | Tue |
:::

# distribution

:::chart{id="chart:load" title="Daily load" type="distribution" views="violin,histogram,box" view="box" x="Day" y="Load" source="src:run"}
| Day | Load |
| --- | ---: |
| Mon | 10 |
| Tue | 0 |
:::

# line

:::chart{id="chart:load" title="Daily load" type="line" x="Day" y="Load" time="Date" markers="true" source="src:run"}
| West | Day | Date | East |
| ---: | --- | --- | ---: |
| 0 | Mon | 2026-11-23 | — |
| - | Tue | 2026-11-24T01:00+01:00 | 2 |
| 3 | Wed | 2026-11-25T02:00Z | |
:::

# stacked

:::chart{id="chart:load" title="Daily load" type="stacked-bar" x="Day" y="Load" max="10" source="src:run"}
| Day | West | East |
| --- | ---: | ---: |
| Mon | 4 | 6 |
| Tue | — | 0 |
:::

# local time

:::chart{id="chart:load" title="Daily load" type="line" x="Day" y="Load" time="Date" source="src:run"}
| Day | Date | Load |
| --- | --- | ---: |
| Mon | 2026-11-23T12:30 | 4 |
:::

# wrong series

:::chart{id="chart:load" title="Daily load" type="line" x="Day" y="Load" source="src:run"}
| Day | West |
| --- | ---: |
| Mon | 4 |
:::

# legacy points

:::chart{id="chart:load" title="Daily load" x="Day" y="Load" source="src:run" points='[{"label":"Mon","value":4}]'}
| Day | Load |
| --- | ---: |
| Mon | 4 |
:::

# tabs

::tabs
:::tab{label="Summary"}
**Fast** and [stable](/runs).

- No drops
- No retries
:::
:::tab[Details]
`1 ms`
:::
::

# examples

````markdown
::tabs
```
::tab
````

~~~md
:::chart
~~~

# missing label

::tabs
:::tab
No label
:::
::

# orphan

:::tab{label="Summary"}
No parent
:::

# unknown

::metrci{label="Latency" value="2.4"}

# unclosed

::tabs
:::tab{label="Summary"}
No outer close
:::
