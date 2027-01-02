<p align="center">
  <a href="https://jwaldrip.github.io/graphql-cql-iyi/"><img src="site/assets/img/readme.png" width="100%" alt="graphql-cql-iyi. One statement per relationship. The ids of two users go into one SQL statement, and a count of posts comes back for each."></a>
</p>

The database half of [graphql-iyi](https://github.com/jwaldrip/graphql-iyi)'s CQL.
graphql-iyi builds `where` and `orderBy` inputs from your types and imports no
database. This package runs them on Postgres, MySQL or SQLite, and adds
relationships that load in batches.

- `has_many`, `has_one`, `belongs_to`: one statement per relationship, however many parents.
- `limit` on `has_many` counts per parent.
- `has_count`, `has_sum`, `has_avg`, `has_min`, `has_max`: asked only when selected, grouped in one statement.
- Root lists and Relay connections with keyset cursors.
- Every value is bound as an argument. Table and column names come from your code.

[Getting started](https://jwaldrip.github.io/graphql-cql-iyi/docs/getting-started.html) · [Relationships](https://jwaldrip.github.io/graphql-cql-iyi/docs/relationships.html) · [Aggregates](https://jwaldrip.github.io/graphql-cql-iyi/docs/aggregates.html) · [Limits](https://jwaldrip.github.io/graphql-cql-iyi/docs/limits.html)

## Install

v0.2.0 needs graphql-iyi v0.2.0, and so an iyi release that has the macro method
`as_written`. **iyi 0.22.0 does not have it**, and stops with
`undefined macro method 'TypeNode#as_written'`.

```sh
iyi get github.com/jwaldrip/graphql-iyi@v0.2.0 --as graphql
iyi get github.com/jwaldrip/graphql-cql-iyi@v0.2.0 --as graphql_cql
iyi get github.com/iyilang/db@v0.6.0 --as db
```

On iyi 0.22.0, get `@v0.1.1` of both. It declares types and relationships with
macros instead, and the [changelog](CHANGELOG.md#moving-from-011) has the two side
by side.

## Quickstart

This is [`examples/quickstart.iyi`](examples/quickstart.iyi), which CI builds and
runs against Postgres. The types:

```iyi examples/quickstart.iyi
@[Table("users")]
class User
  def initialize(@id : ID, @name : String)
  end

  @[Field]
  getter id : ID

  @[Field]
  getter name : String

  @[Field]
  def posts(info : Call, where : Filter(Post)? = nil, order_by : Array(Order(Post))? = nil, limit : Int32? = nil) : Later(Array(Post))
    has_many(self, Post, info, "author_id", where, order_by, limit)
  end

  @[Field]
  def post_count(info : Call, where : Filter(Post)? = nil) : Later(Int32 | GraphQLError)
    has_count(self, Post, info, "author_id", where)
  end
end

@[Table("posts")]
class Post
  def initialize(@id : ID, @title : String, @author_id : ID)
  end

  @[Field]
  getter id : ID

  @[Field]
  getter title : String

  @[Field]
  getter author_id : ID

  @[Field]
  def author(info : Call) : Later(User | GraphQLError)
    required(belongs_to(self, User, info, "author_id"))
  end
end

class Query
  @[Field]
  def users(info : Call, where : Filter(User)? = nil, order_by : Array(Order(User))? = nil) : Later(Array(User) | GraphQLError)
    all(User, info, where, order_by)
  end
end
```

Each getter marked `@[Field]` is a column of the same name, and each row is built
through `initialize`. The context holds a `Session`, one per request:

```iyi examples/quickstart.iyi
class AppCtx
  getter cql : Session

  def initialize(@cql : Session)
  end
end

impl Context for AppCtx
end

impl CqlContext for AppCtx
end
```

Open a store once and give each request a session over it:

```iyi
store = open(url)
raise "no Postgres at " + url if store.is_a?(Error)

engine = GraphqlIyi::Engine.build(query: Query.new)
context = AppCtx.new(Session.new(store))
```

Run it from the repository:

```sh
cd examples
DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres iyi run quickstart.iyi
```

For this query, with `$skip` set to `"alan"`:

```graphql examples/quickstart.iyi
query($skip: String) {
  users(where: {name: {neq: $skip}}, orderBy: [{name: ASC}]) {
    name
    postCount
    posts(limit: 2, orderBy: [{id: DESC}]) { title author { name } }
  }
}
```

it prints the answer, then each statement the driver ran with its arguments:

```text examples/quickstart.out
{"data":{"users":[{"name":"ada","postCount":3,"posts":[{"title":"loops","author":{"name":"ada"}},{"title":"notes","author":{"name":"ada"}}]},{"name":"grace","postCount":1,"posts":[{"title":"compilers","author":{"name":"grace"}}]}]}}
select "id", "name" from "users" where "name" <> $1 order by "name" asc, "id" asc  ["alan"]
select "author_id", count(*) from "posts" where "author_id" in ($1, $2) group by "author_id"  ["1", "2"]
select "id", "title", "author_id", "__cql_by" from (select "id", "title", "author_id", "author_id" as "__cql_by", row_number() over (partition by "author_id" order by "id" desc) as "__cql_n" from "posts" where "author_id" in ($1, $2)) as "__cql_rows" where "__cql_n" <= $3 order by "__cql_by", "__cql_n"  ["1", "2", 2]
select "id", "name" from "users" where "id" in ($1, $2) order by "id" asc  ["1", "2"]
```

## Imports

```iyi
import graphql/cql::{Table, Filter, Order}
import graphql_cql/queries::{Session, CqlContext, all, paginate, one}
import graphql_cql/relations::{belongs_to, required, has_many, has_one, has_count, has_sum, has_avg, has_min, has_max}
import graphql_cql/adapter/postgresql::{open}
```

## Relationships

A relationship is a method marked `@[Field]` with one call in it. The method's
parameters are the field's arguments, so leave out any you do not want to offer.

| Call | What it answers |
|---|---|
| `belongs_to(self, User, info, "author_id")` | `Later(User?)` |
| `has_one(self, Profile, info, "user_id")` | `Later(Profile?)`, the first by key |
| `required(belongs_to(...))`, `required(has_one(...))` | `Later(User \| GraphQLError)`: no row is an error |
| `has_many(self, Post, info, "author_id", where, order_by, limit)` | `Later(Array(Post))` |
| The same, with `most: 10` | At most 10 per parent, whatever `limit` asks |
| `has_count(self, Post, info, "author_id", where)` | `Later(Int32 \| GraphQLError)` |
| `has_sum(Int32?, self, Post, info, "score", "author_id", where)` | `Later(Int32? \| GraphQLError)` |

`has_avg`, `has_min` and `has_max` read like `has_sum`. Ask for a nilable type: a
parent with no rows gets null.

A foreign key is a column name. It does not have to be a GraphQL field, except
for `belongs_to`, which reads it from the object.

A viewer whom `@[Authorize]` hides a field from cannot filter, order or aggregate
on it: the answer is `FORBIDDEN` and no statement runs.

A `Session` caches what it loads until the operation ends. After a write in a
mutation, call `session.clear`.

## Queries

| Call | What it answers |
|---|---|
| `all(User, info, where, order_by, limit)` | `Later(Array(User) \| GraphQLError)` |
| `paginate(User, info, page, where, order_by)` | `Later(Connection(User) \| GraphQLError)` |
| `one(User, info, key)` | `Later(User?)`, batched by key |
| `from_plan(User, info, query)` | a plan you narrowed yourself |
| `find_by_key(User, session, key)` | one row now, for Relay's `def self.find` |

`paginate` reads one page by keyset. `totalCount` runs one more statement, only
when it is selected. A connection with neither `first` nor `last` reads every
row, even if only `totalCount` is asked for: to count alone, ask for
`first: 0`.

`one` refuses a viewer who may not read the key. `find_by_key` has no operation
to ask, so a Relay `find` that needs that check makes it itself.

To add a condition of your own, such as a tenant, narrow the plan:

```iyi
query = plan(User, info, where, nil)
query = query.restrict("tenantId", tenants) unless query.is_a?(GraphQLError)
from_plan(User, info, query)
```

## Databases

| Import | URL | Notes |
|---|---|---|
| `graphql_cql/adapter/postgresql` | `postgres://` | |
| `graphql_cql/adapter/mysql8` | `mysql://` | MySQL 8 or MariaDB. |
| `graphql_cql/adapter/sqlite3` | `sqlite3:` | SQLite 3.32 or later. Links `libsqlite3`. |

`open(url)` makes the pool; `on(db)` wraps one you made. Pool sizes are URL
parameters, such as `?max_pool_size=10&max_idle_pool_size=10`.

A client's `ID` is bound as text and the database reads it as the column's type:

- In a lookup by key, one the column cannot hold, such as `"abc"` for an integer,
  is a key no row has.
- In a filter, Postgres refuses it and the client gets `BAD_USER_INPUT`. SQLite
  matches no row.
- MySQL compares them as numbers, so `"1abc"` equals 1. Keep that in mind before
  you trust an `ID` against a numeric column.

A database that fails answers `The database could not answer.` The driver's
message is in `extensions["panic"]`, which `Hooks#on_error` sees and the core
removes before the response is sent.

A client decides how many different statements there are. The Postgres driver
keeps a bounded number prepared; on MySQL and SQLite each statement is prepared,
run and closed.

SQLite keeps a time as text. Store it as RFC 3339 in UTC
(`2026-01-01T09:00:00Z`), because filters and cursors compare that text.

## Not here

- Connections on a `has_many`. Root connections only.
- Composite keys, many-to-many through a join table, and writes.
- Text keys that only the database's collation calls equal. A relationship joins
  rows by the key's exact text, so store a key and its foreign keys the same way
  (MySQL's default collation ignores case).
- Under MySQL and SQLite, text matching follows the database: see graphql-iyi's
  CQL notes.

MIT.
