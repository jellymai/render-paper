---
title: "Writing Papers in Markdown: A Working Example"
authors:
  - name: Your Name
    affiliation: Your Institution
    email: you@example.org
  - name: A Co-Author
    affiliation: Another Institution
date: 2026-12-31
keywords: [Markdown, typesetting, pagination, GitHub Pages]
subject: Coding
running: Writing Papers in Markdown
paper: a4                # a4 | letter
columns: 2               # 1 | 2
citations: numeric       # numeric | author-year
macros:
  "\\R": "\\mathbb{R}"
abstract: |
  This document is both a template and a test page. It is a plain Markdown file,
  laid out in the browser as numbered two-column pages with mathematics, citations,
  footnotes, floating figures and cross-references. The boxes on screen are the boxes
  that print, so saving as PDF gives the same pages. Replace the text with your own,
  keep the parts you need, and push to GitHub.
---

# Introduction {#sec:intro}

Markdown was designed to be readable as plain text [@gruber2004markdown], which makes it pleasant to draft and easy to review in version control. What it lacks is most of what a paper needs: numbered sections, labelled equations, a bibliography, and pages. LaTeX [@lamport1994latex] has all of these, at the cost of a toolchain.

This renderer sits between the two. You write `paper.md` and `refs.bib`; the browser does the rest. There is no build step, and every library is stored in the repository, so a paper published today does not depend on a third-party server later.[^cdn] @fig:pipeline shows the path from source to page.

![How a paper is rendered. Numbering is resolved before layout, so a reference may point forwards as well as backwards.](pipeline.svg){#fig:pipeline .wide width=82%}

[^cdn]: The fonts, the mathematics engine and the Markdown parser are all in the `lib` folder.

The rest of this example shows each feature in use. @sec:math covers mathematics, @sec:floats covers figures and tables, and @sec:layout explains how columns are filled.

# Mathematics {#sec:math}

Inline mathematics such as $f\colon \R^n \to \R$ goes between single dollar signs, and prices such as $5 or $10 are left alone. Display equations use double dollar signs. The attention function of @vaswani2017attention is

$$
\mathrm{Attention}(Q, K, V) = \mathrm{softmax}\!\left(\frac{QK^\top}{\sqrt{d_k}}\right)V,
$$ {#eq:attention}
where $d_k$ is the dimension of the keys. An equation gets a number only if it has a label, as @eq:attention does. Multi-line derivations use the usual environments:

$$
\begin{aligned}
\nabla_\theta\, \mathbb{E}_{x \sim p_\theta}[f(x)]
  &= \int f(x)\, \nabla_\theta\, p_\theta(x)\, dx \\
  &= \mathbb{E}_{x \sim p_\theta}\!\left[ f(x)\, \nabla_\theta \log p_\theta(x) \right].
\end{aligned}
$$

## Theorems and proofs

Theorem-like blocks are fenced with three colons. They can be named, labelled and cited like anything else.

::: theorem {#thm:amgm} AM–GM, two variables
For all real $a, b \ge 0$, we have $\sqrt{ab} \le \tfrac{1}{2}(a + b)$, with equality if and only if $a = b$.
:::

::: proof
Since $(\sqrt{a} - \sqrt{b})^2 \ge 0$, expanding gives $a + b - 2\sqrt{ab} \ge 0$. Equality holds exactly when $\sqrt{a} = \sqrt{b}$.
:::

The available kinds are theorem, lemma, proposition, corollary, definition, remark, example and proof. Each has its own counter, so the first lemma after @thm:amgm would be Lemma 1.

# Figures, tables and code {#sec:floats}

An image alone in a paragraph becomes a numbered figure, and its alt text becomes the caption. If it does not fit in the current column it moves to the top of the next one, as @fig:float illustrates. Adding `.wide` makes it span both columns at the top of a page.

![A figure that does not fit moves to the next column, and the text closes up behind it.](column.svg){#fig:float width=78%}

A table becomes numbered when a paragraph beginning with `Table:` sits next to it. @tbl:syntax lists the syntax added to standard Markdown.

Table: Syntax beyond standard Markdown. {#tbl:syntax}

| To get | Write |
|:--|:--|
| Citation | `[@key, p. 3]` |
| Several citations | `[@one; @two]` |
| Citation in text | `@key` |
| Cross-reference | `@fig:name` |
| Section label | `# Title {#sec:name}` |
| Equation label | `$$ … $$ {#eq:name}` |
| Footnote | `[^1]` and `[^1]: …` |

Fenced code is highlighted, and long listings can break across columns:

```python
def fill(blocks, column):
    """Place blocks until the text runs out."""
    for block in blocks:
        while not column.fits(block):
            head, block = block.split(column.room)
            column.add(head)
            column = column.next()
        column.add(block)
```

# Layout {#sec:layout}

Pages are filled greedily, one column at a time. When a paragraph overflows, it is split at a line boundary, subject to a few rules:

1. At least two lines stay behind and at least two move on, which avoids widows and orphans.
2. A heading always travels with the text that follows it.
3. A footnote is set at the bottom of the column that refers to it.[^foot]

[^foot]: Like this one. Room for the note is reserved before the paragraph is split, so the two cannot drift apart.

This is simpler than what TeX does. @knuth1981breaking choose all the line breaks in a paragraph together, minimising a total penalty; here the browser breaks lines, one after another, and justified text is a little looser as a result. Hyphenation follows the document language, which you can set with `lang` in the front matter.

## Other views

The *Web* view, which opens first, shows the same source as one continuous column. Where the screen is wide enough, footnotes sit in the right margin beside the text they annotate. *Pages* shows the layout described above. When you preview the site on your own computer, *Edit* opens the source next to the pages and updates them as you type. Readers of the published site do not get an editor.

# Conclusion

Literate programming asked authors to treat a program as something to be read [@knuth1984literate, p. 97]. The same courtesy is worth extending to the source of a paper. To begin, copy the `example` folder, rename it, add its name to `papers.json`, and start writing.

# Acknowledgements {.unnumbered}

Unnumbered sections carry the `.unnumbered` class. An appendix carries `.appendix`, and is lettered from A.
