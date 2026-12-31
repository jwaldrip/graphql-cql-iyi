# Relationships

A relationship is a field that loads rows from another table. However many parents an answer holds, it is one statement for each relationship and set of arguments.

## The three of them

| Declaration | GraphQL field |
|---|---|
| `belongs_to author : User, foreign_key: "author_id"` | `author: User!` |
| `belongs_to author : User?, foreign_key: "author_id"` | `author: User` |
| `has_one profile : Profile?, foreign_key: "user_id"` | `profile: Profile`, the first by key |
| `has_many posts : Post, foreign_key: "author_id"` | `posts(where:, orderBy:, limit:): [Post!]!` |
| `has_many recent : Post, foreign_key: "author_id", limit: 10` | The same, at most 10 for each parent |

This type, from the tests every database runs, has most of them:

```iyi fixtures/blog.iyi
  has_many posts : Post, foreign_key: "author_id"
  has_many top_posts : Post, foreign_key: "author_id", limit: 2
  has_one first_post : Post?, foreign_key: "author_id"
  has_one profile : Profile?, foreign_key: "user_id"
```

A foreign key is a column name. It does not have to be a GraphQL field, except for `belongs_to`, which reads it from the object.

## Required or not

`belongs_to author : User` is an error when no row answers. `User?` is null.

## Limits are for each parent

`posts(limit: 2)` gives every user two posts. The rows are numbered inside the database, in the order the query asked for, and those past the limit are never sent. A `limit:` on the declaration is a ceiling a client cannot raise.

## After a write

A `Session` keeps what it loads until the operation ends. When a mutation writes and then answers with rows, call `session.clear` between the two.

## Who may read what

A viewer whom `authorize` hides a field from cannot filter or order on it. The answer is `FORBIDDEN`, and no statement runs.
