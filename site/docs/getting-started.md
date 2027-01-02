# Getting started

## Install

v0.2.0 needs graphql-iyi v0.2.0, and so an iyi release that has the macro method `as_written`. iyi 0.22.0 does not have it. In a project with an `iyi.mod`:

```sh README.md
iyi get github.com/jwaldrip/graphql-iyi@v0.2.0 --as graphql
iyi get github.com/jwaldrip/graphql-cql-iyi@v0.2.0 --as graphql_cql
iyi get github.com/iyilang/db@v0.6.0 --as db
```

If the compiler stops with `undefined macro method 'TypeNode#as_written'`, your iyi is too old. Get `@v0.1.1` of both instead. It declares types and relationships with macros, and [the changelog](https://github.com/jwaldrip/graphql-cql-iyi/blob/main/CHANGELOG.md#moving-from-011) has the two side by side.

If you have not used graphql-iyi, [start there](https://jwaldrip.github.io/graphql-iyi/docs/getting-started.html): this package only adds the database.

## Say where the rows are

`@[Table]` names a type's table. Each getter marked `@[Field]` is a column of the same name, and each row is built through `initialize`, which takes them by name.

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
```

[A relationship](relationships.md) is a method with one call in it, and the call is given the column that joins the two tables.

Types that name each other share a file, because iyi's imports cannot form a cycle.

## Answer a list

`Filter(User)` and `Order(User)` are the inputs graphql-iyi writes from the type. `all` turns them into one statement.

```iyi examples/quickstart.iyi
class Query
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

[`examples/quickstart.iyi`](https://github.com/jwaldrip/graphql-cql-iyi/blob/main/examples/quickstart.iyi) is all of the above with two tables of data. **It drops and creates `users` and `posts`**, so give it a database with neither. From a clone:

```sh README.md
cd examples
DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres iyi run quickstart.iyi
```

This is its query, with `$skip` set to `"alan"`:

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
