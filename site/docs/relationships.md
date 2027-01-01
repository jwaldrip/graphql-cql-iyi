# Relationships

A relationship is a field that loads rows from another table. However many parents an answer holds, it is one statement for each relationship and set of arguments.

## The three of them

Each is a function you call in a method marked `@[Field]`. It is given the row it starts from, the type it loads, the `Call`, and the column that joins them.

| Call | What it answers |
|---|---|
| `belongs_to(self, User, info, "author_id")` | `Later(User?)` |
| `has_one(self, Profile, info, "user_id")` | `Later(Profile?)`, the first by key |
| `has_many(self, Post, info, "author_id", where, order_by, limit)` | `Later(Array(Post))` |

These are from the tests every database runs:

```iyi fixtures/blog.iyi
  @[Field]
  def posts(info : Call, where : Filter(Post)? = nil, order_by : Array(Order(Post))? = nil, limit : Int32? = nil) : Later(Array(Post))
    has_many(self, Post, info, "author_id", where, order_by, limit)
  end
  # ...
  @[Field]
  def profile(info : Call) : Later(Profile?)
    has_one(self, Profile, info, "user_id")
  end
```

The method's parameters are the field's arguments. Leave `where`, `order_by` or `limit` out of both, and clients are not offered it.

A foreign key is a column name. It does not have to be a GraphQL field, except for `belongs_to`, which reads it from the object.

## Required or not

`belongs_to` and `has_one` answer nil when there is no row, and the field is nullable:

```iyi fixtures/blog.iyi
  @[Field]
  def author(info : Call) : Later(User?)
    belongs_to(self, User, info, "author_id")
  end
```

Wrap either in `required` for a field that is never null. No row is then an error:

```iyi fixtures/blog.iyi
  @[Field]
  def user(info : Call) : Later(User | GraphQLError)
    required(belongs_to(self, User, info, "user_id"))
  end
```

## Limits are for each parent

`posts(limit: 2)` gives every user two posts. The rows are numbered inside the database, in the order the query asked for, and those past the limit are never sent. `most:` in the call is a ceiling a client cannot raise:

```iyi fixtures/blog.iyi
    has_many(self, Post, info, "author_id", where, order_by, limit, most: 2)
```

## After a write

A `Session` keeps what it loads until the operation ends. When a mutation writes and then answers with rows, call `session.clear` between the two.

## Who may read what

A viewer whom `@[Authorize]` hides a field from cannot filter or order on it. The answer is `FORBIDDEN`, and no statement runs.
