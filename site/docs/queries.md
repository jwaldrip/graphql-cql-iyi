# Queries

What a resolver calls. They are in `graphql_cql/queries`.

| Call | What it answers |
|---|---|
| `all(User, info, where, order_by, limit)` | `Later(Array(User) \| GraphQLError)` |
| `paginate(User, info, page, where, order_by)` | `Later(Connection(User) \| GraphQLError)` |
| `one(User, info, key)` | `Later(User?)`, batched by key |
| `from_plan(User, info, query)` | A plan you narrowed yourself |
| `find_by_key(User, session, key)` | One row now, for Relay's `def self.find` |

## A list

```iyi fixtures/blog.iyi
  @[Field]
  def users(info : Call, where : Filter(User)? = nil, order_by : Array(Order(User))? = nil, limit : Int32? = nil) : Later(Array(User) | GraphQLError)
    all(User, info, where, order_by, limit)
  end
```

## A Relay connection

```iyi fixtures/blog.iyi
  @[Field]
  def people(info : Call, page : Page, where : Filter(User)? = nil, order_by : Array(Order(User))? = nil) : Later(Connection(User) | GraphQLError)
    paginate(User, info, page, where, order_by)
  end
```

A page is read by keyset: the cursor holds the last row's values, and the next page starts after them. `totalCount` runs one more statement, only when it is selected.

A connection with neither `first` nor `last` reads every row, even if only `totalCount` is asked for. To count alone, ask for `first: 0`.

## One row

```iyi fixtures/blog.iyi
  @[Field]
  def user(info : Call, id : ID) : Later(User?)
    one(User, info, id.value)
  end
```

Three of these under three aliases are one statement. `one` refuses a viewer who may not read the key. `find_by_key` has no operation to ask, so a Relay `find` that needs that check makes it itself.

## A condition of your own

Take the plan, narrow it, and run it. The client's filter still applies, and it cannot undo yours.

```iyi fixtures/blog.iyi
  # A query of the code's own: grown-ups only, on top of the client's filter.
  @[Field]
  def adults(info : Call, where : Filter(User)? = nil) : Later(Array(User) | GraphQLError)
    query = plan(User, info, where, nil)
    grown = [18_i64] of Datum
    # A condition of the code's own names its column itself.
    only = [Compare.new("age", Op::Gte, grown, "age")] of Where
    query = query.restrict(only[0]) unless query.is_a?(GraphQLError)
    from_plan(User, info, query)
  end
```

For a list of values, such as the tenants a caller belongs to, `query.restrict("tenantId", tenants)` is enough.
