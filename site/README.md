# The website

```sh
node site/build.mjs   # writes site/_site, and fails on a sample that is not in the file it names
```

The build script is [graphql-iyi's](https://github.com/jwaldrip/graphql-iyi/tree/main/site). The design is this site's own, and what it shows is the package's own material: statements the driver logged, and the rows they return as tables. `examples/quickstart.out` records the statements but not the rows, so the build runs each one, with the values it bound, over the quickstart's tables in Node's SQLite. `pages/` holds the landing page and the page the documentation is set in, and `docs/` holds the documentation. A code block names its file after the language: ` ```iyi examples/quickstart.iyi `.

The mark is [`assets/mark.svg`](assets/mark.svg): graphql-iyi's graph, standing on the rows of a table.

Bagel Fat One and the Atkinson Hyperlegible faces are used under the [SIL Open Font License](https://openfontlicense.org). The two pictures in `assets/img` are the share card and the banner of the repository's README, set in the page's own type and rows.
