# Gambit for GitHub Actions

[Español](README.es.md)

Runs [Gambit](https://github.com/Red-King-Software/gambit) in GitHub Actions. Gambit measures which
apps and third-party tags slow down a Shopify store with Lighthouse. This action keeps its HTML and
JSON reports, writes a summary on the run, and fails the check when apps go over the limits you
set.

```yaml
- uses: Red-King-Software/gambit-action@v1
  with:
    url: yourstore.com
    fail-on: heavy
    budget: time=1s
```

## What you get

- **A summary on the run page:** the verdict for each page and device, the share of processor time
  that apps and tags take, the speed score, what went over the limits, and Gambit's full summary.
- **An error annotation for each limit that went over**, so it shows on the run and on the pull
  request.
- **The HTML and JSON reports** in an artifact of the run, `gambit-report` unless you name it.
- **Outputs** for the next steps: the verdict, whether the limits passed and Gambit's exit code.

Without `fail-on` or `budget` the run only reports. With them, it fails when something goes over.

## Inputs

| Input | Default | What it does |
| --- | --- | --- |
| `url` | (required) | Address of the store or of a page. For several pages of one store, one address per line. |
| `pages` | `false` | `true` also measures a collection and a product found on the store. |
| `device` | `mobile` | `mobile`, `desktop` or `both`. |
| `fail-on` | | Fails when an app or tag weighs this much or more: `a-bit-heavy`, `heavy` or `very-heavy`. |
| `budget` | | Fails when all apps and tags together go over these limits: `time=1s`, `data=500kb`, `share=25%`, separated by commas or one per line. |
| `lang` | `en` | Language of the reports and the summary, `en` or `es`. |
| `version` | `0.4.0` | Gambit version from npm, such as `0.4.0` or `latest`. The default is the version this release of the action was tested with. |
| `upload-reports` | `true` | `false` keeps the reports out of the artifacts. |
| `artifact-name` | `gambit-report` | Name of the artifact. Change it when the action runs more than once in a workflow. |

What each weight and limit means, and how Gambit measures, is in
[Gambit's README](https://github.com/Red-King-Software/gambit#budgets-in-ci).

## Outputs

| Output | Value |
| --- | --- |
| `verdict` | The worst verdict among the pages measured: `too-heavy`, `heavy` or `light`. |
| `passed` | With `fail-on` or `budget`, `true` if nothing went over and `false` if something did. Empty without limits. |
| `exit-code` | Gambit's exit code: `0` done, `1` the measurement failed, `2` invalid inputs, `3` over the limits. |
| `report-dir` | Folder with the HTML and JSON reports. |

## Examples

- [Every night](examples/nightly.yml): measures the store and fails when an app or tag gets very
  heavy or apps and tags take half of the processor time.
- [After each deploy of the theme](examples/after-deploy.yml): measures the home page and a
  product once the theme is published.

## Good to know

- **Time:** each page takes about a minute on each device. `pages: true` measures three pages.
- **Noise:** two loads of the same page differ, by up to about a fifth of the processor time in 9
  of 10 stores we measured. Leave some room above what you measure today, or a check can fail on
  noise alone.
- **Runners:** tested on `ubuntu-latest` and `windows-latest`. It uses the Chrome that GitHub's
  runners have. Gambit needs Node 22.19 or newer: the action uses the runner's Node when it is new
  enough, and otherwise sets up Node 24 for the rest of the job.
- **Who sees the results:** in a public repository, anyone can open the summary and the reports of
  a run. Use a private repository if your store's results should stay private.
- **Pinning:** `@v1` follows the latest 1.x release. To stay on one exact version, use a release
  tag such as `@v1.0.0` or its commit.

## License and trademarks

MIT, see [LICENSE](LICENSE). Made by [Red King Software](https://github.com/Red-King-Software).

Shopify is a trademark of Shopify Inc. Gambit is an independent open-source project and is not
affiliated with, endorsed by or sponsored by Shopify Inc. Lighthouse is a Google project. App and
vendor names belong to their owners and are shown only to identify the code they serve.
