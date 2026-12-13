# reviewtool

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

Reviewtool sends the diff or source files being reviewed to OpenAI. The key stays in your home directory, not in the repository. Do not share it.

## Use

Run commands from the root of the Git repository you want to review. The `--all` option also requires a `.gitignore` file:

```sh
reviewtool review
```

This reviews the changes compared with `HEAD`. To review eligible files throughout the repository instead, run:

```sh
reviewtool review --all
```

The all-files mode reads `.gitignore`, skips Git metadata and common dependency lockfiles, and includes TypeScript, JavaScript, JSON, HTML, CSS, and Markdown files. Reviewtool prints each finding's category, issue, suggestion, and any source URLs. If it finds no issues, it reports that no real errors or performance bottlenecks were found.

To print the saved API key, run:

```sh
reviewtool key
```

The command prints the full key, so treat the terminal output as a secret.

## How it works

Reviewtool gathers either the Git diff or the eligible project files, then sends that text to the OpenAI Responses API for review. The default model is `gpt-6.2-sol`. The review prompt asks for concrete defects, missing error handling, and measurable performance problems. It uses web search only when a finding depends on external behavior, such as a runtime, library, or API contract. Each finding includes primary-source URLs when it relies on external documentation. Code-only findings do not need citations.

The diff review ignores whitespace-only changes and excludes dependency lockfiles and `dist`. The all-files review respects `.gitignore` and only includes the file types listed above.

## Update

To install the latest published version:

```sh
npm install --global @ozas/reviewtool@latest
```

Reviewtool can display a notice when a newer version is available, but it does not install updates automatically.
