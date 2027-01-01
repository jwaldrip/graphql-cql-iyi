# Aggregates

A number about the rows that point at a parent. It is asked only when a query selects it, and grouped, so one statement answers for every parent.

```iyi fixtures/blog.iyi
  @[Field]
  def post_count(info : Call, where : Filter(Post)? = nil) : Later(Int32 | GraphQLError)
    has_count(self, Post, info, "author_id", where)
  end

  @[Field]
  def score_sum(info : Call, where : Filter(Post)? = nil) : Later(Int32? | GraphQLError)
    has_sum(Int32?, self, Post, info, "score", "author_id", where)
  end
```

`has_sum` is given the type to answer, then the row, the type it reads, the `Call`, the field to add up by its GraphQL name, and the foreign key. The other three read the same way:

| Call | What it answers |
|---|---|
| `has_avg(Float64?, self, Post, info, "score", "author_id", where)` | `Later(Float64? \| GraphQLError)` |
| `has_min(String?, self, Post, info, "title", "author_id", where)` | `Later(String? \| GraphQLError)` |
| `has_max(Int32?, self, Post, info, "score", "author_id", where)` | `Later(Int32? \| GraphQLError)` |

Each takes a `where`, so a query can count only some of the rows. Leave it out of the method and the call, and clients are not offered it.

## Parents with no rows

A count is 0. The others are null, so ask for a nilable type.

## Who may read what

A viewer whom `@[Authorize]` hides a field from cannot aggregate it. The answer is `FORBIDDEN`, and no statement runs.
