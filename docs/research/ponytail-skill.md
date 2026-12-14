# Ponytail principles used for code suggestions

The [Ponytail skill](https://github.com/DietrichGebert/ponytail/blob/main/skills/ponytail/SKILL.md) says to choose the first complete solution in this order: existing project helper or system, platform or standard library, installed dependency, then the minimum new code. It favors local edits and deletion over new layers, while keeping required security and correctness.

The [Ponytail review skill](https://github.com/DietrichGebert/ponytail/blob/main/skills/ponytail-review/SKILL.md) requires a concrete failure case and the smallest fix that works. If a larger fix is needed, it should explain why a smaller option fails.

For the first traversal finding, Git's [`ls-files` documentation](https://git-scm.com/docs/git-ls-files) confirms that `--cached` lists tracked files, `--others` lists untracked files, `--exclude-standard` applies `.gitignore` files throughout the repository, and `-z` safely separates unusual filenames. Node's v22 [`lstatSync` docs](https://nodejs.org/docs/latest-v22.x/api/fs.html#fslstatsyncpath-options) say it stats a symbolic link itself; Node's [v22 recursive `readdir` implementation](https://github.com/nodejs/node/blob/v22.24.0/lib/fs.js#L1450-L1461) also shows why switching to recursive `readdir` with `Dirent`s alone would not avoid following directory symlinks.

Reviewtool applies these rules in `src/review/prompt.ts`: suggestions should check Git's own file-list and ignore commands before proposing custom repository traversal.
