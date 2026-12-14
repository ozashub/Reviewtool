# reviewtool

- Used AI for the terminal rendering (render.ts) and usage estimating (usage.ts/usageTypes.ts), and worker (proxy so it works in college)

Review the current Git changes or source files in a repository using OpenAI.

## Requirements

- Node.js and npm
- Git
- An OpenAI API key from the [OpenAI API keys page](https://platform.openai.com/api-keys)

## Install

After `reviewtool` has been published to npm, install it globally:

```sh
npm install --global @ozas/reviewtool
```

The `reviewtool` command will then be available in your terminal.

## OpenAI API key

On the first run, Reviewtool asks for your OpenAI API key and saves it in `.reviewtool-key` in your home directory. You do not need to create the file yourself. Later runs reuse the saved key.

Reviewtool sends the diff or source files being reviewed to OpenAI, directly unless you use the [proxy](#blocked-networks). The key is saved in your home directory, not in the repository. Do not share it.

## Blocked networks

Some school and work networks block OpenAI. Add `--proxy` to send the review through a Cloudflare Worker instead:

```sh
reviewtool review --proxy
reviewtool review src/ --proxy
```

Without `--proxy`, a reset connection to OpenAI asks whether to retry through the proxy (`y/N`). Nothing goes through it unless you choose to.

**Trust:** whoever runs a proxy can read your API key and the code you send. The shared worker is run by the maintainer of this project. [proxy/worker.js](https://github.com/ozashub/Reviewtool/blob/main/proxy/worker.js) is its whole source: it forwards review requests and the pricing page to OpenAI, and stores nothing. You cannot verify what is deployed, so for sensitive code, run your own copy:

```sh
npx wrangler login
npx wrangler deploy proxy/worker.js --name reviewtool-proxy --compatibility-date 2026-12-01
```

Then set `REVIEWTOOL_PROXY_URL` to the address it prints. A new worker has request logging on; you can switch it off in the Cloudflare dashboard.

Check that your network's rules allow this.

## Use

Run commands from the root of the Git repository you want to review. The `--all` option also requires a `.gitignore` file:

```sh
reviewtool review
```

This reviews the changes compared with `HEAD`. To review eligible files throughout the repository instead, run:

```sh
reviewtool review --all
```

To review only certain files or folders, name them:

```sh
reviewtool review src/
reviewtool review src/main.ts README.md
```

Named paths follow the same rules as the all-files mode, and take priority over `--all`.

The all-files mode reads `.gitignore`, skips Git metadata and common dependency lockfiles, and includes source files for TypeScript, JavaScript, C/C++, C#, Java, Python, Go, Rust, and many other languages. It also includes common configuration and markup files such as JSON, YAML, HTML, CSS, and Markdown. Reviewtool prints findings in a table with severity, category, function, file and line location, issue, a concise prose fix, and numbered source references. File locations and source URLs are bright blue and underlined. Full source URLs appear in a separate section below the table. High marks a risk of data exposure or major impact; Medium marks a workflow failure or wrong result; Low marks limited impact. The table adapts to the terminal width, and severity labels remain readable when color is unavailable. If it finds no issues, it reports that no real errors or performance bottlenecks were found.

Review summaries show total tokens, estimated API cost, and elapsed time below the sources. Elapsed time covers the model request and pricing lookup. Reviewtool fetches OpenAI's current Standard pricing table and estimates cost for the model returned by the Responses API, including cached input and web-search calls. OpenAI does not return a per-response dollar charge, so the estimate may differ from the final bill. If the pricing page is unavailable or has no matching rate, Reviewtool still reports tokens and elapsed time but omits the cost. See [OpenAI API pricing](https://developers.openai.com/api/docs/pricing/).

To print the saved API key, run:

```sh
reviewtool key
```

The command prints the full key, so treat the terminal output as a secret.

## How it works

Reviewtool gathers either the Git diff or the eligible project files, then sends that text to the OpenAI Responses API for review, streaming the reply. The default model is `gpt-6.2-sol`. The review prompt asks for concrete defects, missing error handling, and measurable performance problems. It uses web search only when a finding depends on external behavior, such as a runtime, library, or API contract. Each finding includes primary-source URLs when it relies on external documentation. Code-only findings do not need citations.

The diff review ignores whitespace-only changes and excludes dependency lockfiles and `dist`. The all-files review respects `.gitignore` and only includes the file types listed above.

## Update

To install the latest published version:

```sh
npm install --global @ozas/reviewtool@latest
```

Reviewtool can display a notice when a newer version is available, but it does not install updates automatically.
