# Getting started

## Install

In a project with an `iyi.mod`, on iyi 0.22.0:

```sh README.md
iyi get github.com/jwaldrip/graphql-iyi@graphql --as graphql
iyi get github.com/jwaldrip/graphql-cql-iyi --as graphql_cql
iyi get github.com/iyilang/db@v0.6.0 --as db
```

graphql-iyi is not tagged yet, so it is taken from its `graphql` branch. If you have not used it, [start there](https://jwaldrip.github.io/graphql-iyi/docs/getting-started.html): this package only adds the database.

## Say where the rows are

`graphql_table` names a type's table and `graphql_row` lets it be built from one. Each `field` is a column of the same name.

```iyi examples/quickstart.iyi
class User
  graphql_type
  graphql_table "users"
  graphql_row

  field id : ID
  field name : String

  has_many posts : Post, foreign_key: "author_id"
  has_count post_count, of: Post, foreign_key: "author_id"
end

class Post
  graphql_type
  graphql_table "posts"
  graphql_row

  field id : ID
  field title : String
  field author_id : ID

  belongs_to author : User, foreign_key: "author_id"
end
```

Types that name each other share a file, because iyi's imports cannot form a cycle.

## Answer a list

`Filter(User)` and `Order(User)` are the inputs graphql-iyi writes from the type. `all` turns them into one statement.

```iyi examples/quickstart.iyi
class Query
  graphql_type

  @[Field]
  def users(info : Call, where : Filter(User)? = nil, order_by : Array(Order(User))? = nil) : Later(Array(User) | GraphQLError)
    all(User, info, where, order_by)
  end
end
```

## Give each request a session

A `Session` holds one request's loaders. The context has it and says so with `CqlContext`:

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

Open the store once. It is a pool of connections.

```iyi examples/quickstart.iyi
store = open(url)
raise "no Postgres at " + url if store.is_a?(Error)
```

## Run it

[`examples/quickstart.iyi`](https://github.com/jwaldrip/graphql-cql-iyi/blob/main/examples/quickstart.iyi) is all of the above with two tables of data. From a clone, with a Postgres you do not mind it creating `users` and `posts` in:

```sh README.md
cd examples
DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres iyi run quickstart.iyi
```

It drops those two tables first if they exist. This is its query, with `$skip` set to `"alan"`:

```graphql examples/quickstart.iyi
query($skip: String) {
  users(where: {name: {neq: $skip}}, orderBy: [{name: ASC}]) {
    name
    postCount
    posts(limit: 2, orderBy: [{id: DESC}]) { title author { name } }
  }
}
```

It prints the answer, then each statement the driver ran:

```sql examples/quickstart.out
{"data":{"users":[{"name":"ada","postCount":3,"posts":[{"title":"loops","author":{"name":"ada"}},{"title":"notes","author":{"name":"ada"}}]},{"name":"grace","postCount":1,"posts":[{"title":"compilers","author":{"name":"grace"}}]}]}}
select "id", "name" from "users" where "name" <> $1 order by "name" asc, "id" asc  ["alan"]
select "author_id", count(*) from "posts" where "author_id" in ($1, $2) group by "author_id"  ["1", "2"]
select "id", "title", "author_id", "__cql_by" from (select "id", "title", "author_id", "author_id" as "__cql_by", row_number() over (partition by "author_id" order by "id" desc) as "__cql_n" from "posts" where "author_id" in ($1, $2)) as "__cql_rows" where "__cql_n" <= $3 order by "__cql_by", "__cql_n"  ["1", "2", 2]
select "id", "name" from "users" where "id" in ($1, $2) order by "id" asc  ["1", "2"]
```

CI builds this program the way a project outside the package would, runs it against Postgres, and compares every line.
