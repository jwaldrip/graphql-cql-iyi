# Databases

| Import | URL | Runs on |
|---|---|---|
| `graphql_cql/adapter/postgresql` | `postgres://` | Postgres. CI uses `{{ci:POSTGRES_IMAGE}}` |
| `graphql_cql/adapter/mysql8` | `mysql://` | MySQL 8 or MariaDB. CI uses `{{ci:MYSQL_IMAGE}}` |
| `graphql_cql/adapter/sqlite3` | `sqlite3:` | SQLite 3.32 or later. Links `libsqlite3` |

`open(url)` makes the pool, and `on(db)` wraps one you made. Pool sizes are URL parameters, such as `?max_pool_size=10&max_idle_pool_size=10`.

## IDs a column cannot hold

A client's `ID` is bound as text, and the database reads it as the column's type.

- In a lookup by key, `"abc"` for an integer column is a key no row has.
- In a filter, Postgres refuses it and the client gets `BAD_USER_INPUT`. SQLite matches no row.
- MySQL compares them as numbers, so `"1abc"` equals 1. Keep that in mind before you trust an `ID` against a numeric column.

## Text

Under MySQL and SQLite, text matching follows the database. A relationship joins rows by the key's exact text, so store a key and its foreign keys the same way. MySQL's default collation ignores case, and would otherwise call two of them equal.

## Times in SQLite

SQLite keeps a time as text. Store it as RFC 3339 in UTC, `2026-01-01T09:00:00Z`, because filters and cursors compare that text.

## When a database fails

The client reads `The database could not answer.` The driver's message is in `extensions["panic"]`, which a `Hooks#on_error` of yours sees and which is removed before the response is sent.

## Prepared statements

A client decides how many different statements there are. The Postgres driver keeps a bounded number prepared. On MySQL and SQLite each statement is prepared, run and closed.
