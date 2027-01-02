# Limits

## Not here

- **Writes.** Use `iyilang/db` in your mutations, then `session.clear`.
- **Composite keys.** A table has one key column.
- **Many-to-many** through a join table.
- **Connections on a `has_many`.** Only a root list can be a connection.
- **Text keys that only the database's collation calls equal.** A relationship joins rows by the key's exact text.
- **A relationship as an annotation.** An iyi annotation cannot add a method, so a relationship is a method you write, with one call in it.

## Worth knowing

- iyi 0.22.0 cannot build v0.2.0. [Which iyi it needs](getting-started.md#install).
- A connection with neither `first` nor `last` reads every row.
- MySQL compares a text `ID` with a numeric column as numbers. [More on that](databases.md#ids-a-column-cannot-hold).
- A filter that binds more values than the database takes in one statement is refused with `BAD_USER_INPUT`.
- When there are more parents than one statement can name, the relationship is loaded in several.

graphql-iyi has [limits of its own](https://jwaldrip.github.io/graphql-iyi/docs/limits.html).
