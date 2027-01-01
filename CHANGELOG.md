# Changelog

## 0.2.0

**Needs graphql-iyi v0.2.0, and so an iyi release that has the macro method `as_written`.** iyi 0.22.0 does not have it, and stops with `undefined macro method 'TypeNode#as_written'`. Stay on v0.1.1 until you can move iyi.

Types are plain classes with annotations, as in [graphql-iyi 0.2.0](https://github.com/jwaldrip/graphql-iyi/blob/main/CHANGELOG.md). The macros that declared relationships are gone, with no compatibility layer.

- A relationship or an aggregate is a function you call in a method marked `@[Field]`. The method's parameters are the field's arguments, so a field offers only the ones you write.
- `belongs_to` and `has_one` answer nil when there is no row. `required` makes that an error.
- A row is built through the type's `initialize`, which is given each stored field by name.
- The SQL is the same: the quickstart prints the same statements as in 0.1.1.

### Moving from 0.1.1

| 0.1.1 | 0.2.0 |
|---|---|
| `graphql_table "users"` | `@[Table("users")]` above the class |
| `graphql_row` | `def initialize(@id : ID, @name : String)`, with every stored field |
| `field name : String` | `@[Field]` above `getter name : String` |
| `belongs_to author : User?, foreign_key: "author_id"` | `belongs_to(self, User, info, "author_id")`, answered as `Later(User?)` |
| `belongs_to author : User, foreign_key: "author_id"` | `required(belongs_to(self, User, info, "author_id"))`, answered as `Later(User \| GraphQLError)` |
| `has_one profile : Profile?, foreign_key: "user_id"` | `has_one(self, Profile, info, "user_id")`, answered as `Later(Profile?)` |
| `has_many posts : Post, foreign_key: "author_id"` | `has_many(self, Post, info, "author_id", where, order_by, limit)`, answered as `Later(Array(Post))` |
| `has_many recent : Post, foreign_key: "author_id", limit: 10` | The same call with `most: 10` |
| `has_count post_count, of: Post, foreign_key: "author_id"` | `has_count(self, Post, info, "author_id", where)`, answered as `Later(Int32 \| GraphQLError)` |
| `has_sum total : Int32?, of: Post, field: "score", foreign_key: "author_id"` | `has_sum(Int32?, self, Post, info, "score", "author_id", where)`, answered as `Later(Int32? \| GraphQLError)` |
| `has_avg`, `has_min`, `has_max` | As `has_sum` |

Each call goes in a method such as this one, from [`examples/quickstart.iyi`](examples/quickstart.iyi):

```iyi examples/quickstart.iyi
  @[Field]
  def posts(info : Call, where : Filter(Post)? = nil, order_by : Array(Order(Post))? = nil, limit : Int32? = nil) : Later(Array(Post))
    has_many(self, Post, info, "author_id", where, order_by, limit)
  end
```

### What is refused

- A relationship as an annotation. An iyi annotation cannot add a method.
- What [graphql-iyi refuses](https://jwaldrip.github.io/graphql-iyi/docs/limits.html#what-iyi-does-not-allow-yet).

## 0.1.1

- Requires graphql-iyi v0.1.1, and its documentation builds on docs.iyi.dev.
- `graphql_cql/adapter` compiles when it is the only module a file imports.

## 0.1.0

The first release.
