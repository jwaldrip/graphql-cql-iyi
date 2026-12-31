# Aggregates

A number about the rows that point at a parent. It is asked only when a query selects it, and grouped, so one statement answers for every parent.

```iyi fixtures/blog.iyi
  has_count post_count, of: Post, foreign_key: "author_id"
  has_sum score_sum : Int32?, of: Post, field: "score", foreign_key: "author_id"
  has_avg score_avg : Float64?, of: Post, field: "score", foreign_key: "author_id"
  has_min first_title : String?, of: Post, field: "title", foreign_key: "author_id"
  has_max top_score : Int32?, of: Post, field: "score", foreign_key: "author_id"
```

`field:` is the GraphQL name. Each of these takes a `where`, so a query can count only some of the rows.

| Declaration | GraphQL field |
|---|---|
| `has_count post_count, of: Post, foreign_key: "author_id"` | `postCount(where:): Int!` |
| `has_sum total : Int32?, of: Post, field: "score", foreign_key: "author_id"` | `total(where:): Int` |

## Parents with no rows

A count is 0. The others are null, so declare them nilable.

## Who may read what

A viewer whom `authorize` hides a field from cannot aggregate it. The answer is `FORBIDDEN`, and no statement runs.
