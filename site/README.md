# The website

```sh
node site/build.mjs   # writes site/_site, and fails on a sample that is not in the file it names
```

The build script is [graphql-iyi's](https://github.com/jwaldrip/graphql-iyi/tree/main/site). The design is this site's own: a row is an egg and a batch is a tray. `pages/` holds the landing page and the page the documentation is set in, and `docs/` holds the documentation. A code block names its file after the language: ` ```iyi examples/quickstart.iyi `.

The mark is [`assets/mark.svg`](assets/mark.svg): graphql-iyi's graph, standing on the rows of a table.

Bagel Fat One and the Atkinson Hyperlegible faces are used under the [SIL Open Font License](https://openfontlicense.org). The photographs in `assets/img` are generated.
