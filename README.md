# Paper renderer

Write a paper in Markdown and publish it on GitHub Pages as numbered, two-column pages. No build step.

## Publish

1. Create a repository and push everything in this folder to it, including the hidden `.nojekyll` file. Without that file GitHub converts your Markdown itself and the paper will not load.
2. In the repository, open **Settings → Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.
3. Your paper appears at `https://USERNAME.github.io/REPOSITORY/`.

## Preview locally

    python3 -m http.server

Then open <http://localhost:8000>. Opening `index.html` directly will not work, because browsers block local file loading.

The local preview has an **Edit** button with a live side-by-side editor. Download the file when you are done and replace the one in the repository. The published site has no editor.

## Write

Edit `papers/example/paper.md` and `papers/example/refs.bib`. The example shows every feature.

To add a paper, make a folder in `papers/` with a `paper.md` (and optionally `refs.bib` and images), then add its name to `papers/papers.json`. With one paper listed, the site opens it directly. With several, it shows a list. Each paper has its own link: `?p=folder-name`. Papers open in the Web view; add `&view=paper` to link to the two-column pages.

### Several papers and subjects

Give each paper a `subject:` in its front matter, such as `subject: Philosophy`, to group the list of papers by subject. Subjects appear in the order they first occur in `papers.json`, and papers without one are listed last under **Other**. Each subject has its own page: `?subject=philosophy`.

Inside a paper, the top bar shows where you are (**All papers › Philosophy ›** title), and the end of the paper links to the previous and next paper in the same subject, in `papers.json` order. The paper's sections are listed under **Contents** in the empty margin left of the text, which stays centred; the section you are reading is marked. Where the margin is too narrow, the **Contents** button opens the list over the text instead, and on phones it is not shown. The button also hides or shows the list, and the choice is remembered.

### Front matter

| Field | Values |
|:--|:--|
| `title`, `date`, `abstract`, `keywords` | Text; `keywords` is a list |
| `authors` | List of names, or of `name`, `affiliation`, `email`, `url` |
| `columns` | `2` (default) or `1` |
| `paper` | `a4` (default) or `letter` |
| `fontsize` | `7` to `14`, in points; default `10` |
| `citations` | `numeric` (default) or `author-year` |
| `numbering` | `false` turns off section numbers |
| `notes` | `side` (default) or `bottom`: where notes start in Web view; readers can switch with the **Side notes** button |
| `subject` | Groups the paper with others on the same subject; see above |
| `running` | Short title for page headers |
| `lang` | Language code for hyphenation, default `en` |
| `macros` | KaTeX macros |

### Syntax

| Feature | Write |
|:--|:--|
| Math | `$x$`, or `$$ … $$ {#eq:name}` for a numbered equation |
| Citation | `[@key]`, `[@one; @two, p. 3]`, or `@key` in running text |
| Figure | `![Caption](file.svg){#fig:name width=80%}`; add `.wide` to span both columns |
| Table caption | `Table: Caption {#tbl:name}` in the paragraph before or after the table |
| Note | `text[^1]`, then `[^1]: The note.` on its own line; shown in the right margin in Web view, at the foot of the column in Pages |
| Section label | `# Title {#sec:name}`; also `.unnumbered` and `.appendix` |
| Theorem | `::: theorem {#thm:name} Optional name`, closed by `:::` |
| Cross-reference | `@fig:name`, `@tbl:name`, `@eq:name`, `@sec:name`, `@thm:name` |

Fonts, margins and colours are variables at the top of `css/paper.css`.

## Good to know

- For the PDF, use the **Save as PDF** button in Chrome or Edge, with margins set to Default and browser headers and footers off. The button always prints the two-column pages, even from the Web view.
- Raw HTML in a paper is rendered as is, so only publish Markdown you trust.
- Third-party licences are in `lib/LICENSES.txt`.
