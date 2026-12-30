/* Loading, view switching and the editor. */
(async function () {
  const $ = id => document.getElementById(id);
  const view = $("view"), SIZES = { a4: ["210mm", "297mm"], letter: ["8.5in", "11in"] };
  const params = new URLSearchParams(location.search);
  /* The editor is an authoring aid: it exists only in a local preview, never on the published site. */
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  if (!local) { $("b-edit").remove(); $("editor").remove(); }
  let src = "", bib = "", base = "", tab = "md", dirty = false, run = 0;
  let mode = params.get("view") === "paper" ? "paper" : "web";

  /* Notes beside the text or at the end: the reader's choice wins, then `notes:` in the front matter. */
  let notesPref = null, notesDefault = "side";
  try { notesPref = localStorage.getItem("notes"); } catch {}
  const wantSide = () => (notesPref || notesDefault) !== "bottom";

  const get = async (url, optional) => {
    const r = await fetch(url, { cache: "no-cache" });
    if (r.ok) return r.text();
    if (optional) return "";
    throw new Error(`Could not load ${url} (${r.status}).`);
  };
  function fail(e) {
    view.innerHTML = '<div class="index"><h1>This paper didn’t load</h1><p class="error"></p></div>';
    view.querySelector("p").textContent = e.message + (location.protocol === "file:"
      ? "\n\nBrowsers block file loading when index.html is opened directly. Run “python3 -m http.server” in this folder and open http://localhost:8000."
      : "\n\nCheck that the folder is listed in papers/papers.json and contains paper.md. On GitHub Pages, also check that the empty .nojekyll file is in the repository root.");
  }

  async function draw() {
    const id = ++run;
    let doc;
    try { doc = renderPaper(src, bib, base); }
    catch (e) { $("status").textContent = "Front matter error: " + e.message.split("\n")[0]; return; }
    const { meta } = doc;
    document.title = doc.title.querySelector("h1")?.textContent || "Paper";
    $("name").innerHTML = doc.title.querySelector("h1")?.innerHTML || "";
    $("name").title = document.title;
    document.documentElement.lang = meta.lang || "en";
    notesDefault = meta.notes === "bottom" ? "bottom" : "side";
    const [pw, ph] = SIZES[String(meta.paper || "a4").toLowerCase()] || SIZES.a4;
    const columns = +meta.columns === 1 ? 1 : 2;
    const out = document.createElement("div");
    out.className = "doc " + (mode === "web" ? "web" : "pages") + (columns === 1 ? " onecol" : "");
    out.style.setProperty("--pw", pw); out.style.setProperty("--ph", ph);
    if (meta.fontsize && mode !== "web") {
      const s = parseFloat(meta.fontsize);
      if (s >= 7 && s <= 14) { out.style.setProperty("--body-size", s + "pt"); out.style.setProperty("--leading", s * 1.24 + "pt"); }
    }
    $("page-size").textContent = mode === "web" ? "@page{margin:18mm}" : `@page{size:${pw} ${ph};margin:0}`;

    /* Lay out off screen, then swap, so editing does not flicker. */
    out.style.cssText += "position:absolute;visibility:hidden;left:0;top:0;width:" + (mode === "web" ? view.clientWidth + "px" : pw);
    view.append(out);
    out.append(doc.title, ...doc.blocks);
    await Promise.all([...out.querySelectorAll("img")].map(i => i.decode().catch(() => {})));
    await Promise.all(["400 10pt", "italic 400 10pt", "600 10pt", "italic 600 10pt"].map(f => document.fonts.load(f + ' "Libertinus Serif"')));
    await document.fonts.ready;
    if (id !== run) return out.remove();

    let note = "";
    if (mode === "web") {
      if (doc.notes.size) {
        const n = document.createElement("div"); n.className = "notes";
        doc.notes.forEach((h, k) => {
          const d = document.createElement("div"); d.className = "note"; d.id = k;
          d.innerHTML = `<sup><a href="#fnref${k.slice(2)}" title="Back to the text">${k.slice(2)}</a></sup>` + h; n.append(d);
        });
        out.append(n);
      }
    } else {
      out.replaceChildren();
      const a = doc.names, short = a.length > 2 ? a[0] + " et al." : a.join(" and ");
      const n = paginate(doc, out, { columns, running: [short, meta.running || document.title] });
      note = `${n} page${n > 1 ? "s" : ""}`;
    }
    out.querySelectorAll("figcaption").forEach(c => {
      const r = document.createRange(); r.selectNodeContents(c);
      c.classList.toggle("short", r.getBoundingClientRect().height < parseFloat(getComputedStyle(c).lineHeight) * 1.6);
    });
    const y = scrollY;
    [...view.children].forEach(c => c !== out && c.remove());
    out.style.position = out.style.visibility = out.style.width = out.style.left = out.style.top = "";
    fit(); scrollTo(0, y);
    $("status").textContent = [note, doc.missing.length && "Unresolved: " + doc.missing.join(", ")].filter(Boolean).join(" · ");
  }

  /* Web view: set each note in the right margin beside its reference. When there
     is no room for a margin, notes stay in a list at the end. */
  function sideNotes() {
    const w = view.querySelector(".web"), notes = w ? [...w.querySelectorAll(".notes > .note")] : [];
    const room = notes.length > 0 && view.clientWidth >= 960;
    $("b-notes").hidden = !room;
    $("b-notes").setAttribute("aria-pressed", wantSide());
    if (!notes.length) return;
    w.style.minHeight = "";
    w.classList.toggle("side", room && wantSide());
    notes.forEach(n => (n.style.top = ""));
    if (!w.classList.contains("side")) return;
    const top = w.getBoundingClientRect().top;
    let y = 0;
    for (const n of notes) {
      const ref = w.querySelector(`.footnote-ref[data-fn="${CSS.escape(n.id)}"]`);
      if (ref) y = Math.max(y, ref.getBoundingClientRect().top - top - 4);
      n.style.top = y + "px";
      y += n.offsetHeight + 14;                            // never overlap the previous note
    }
    if (y + 40 > w.offsetHeight) w.style.minHeight = y + 40 + "px";
  }

  function fit() {
    sideNotes();
    const p = view.querySelector(".pages"), pg = p && p.querySelector(".page");
    if (!pg) return;
    p.style.zoom = 1;
    const z = Math.min((view.clientWidth - 24) / pg.offsetWidth, 1.25);
    p.style.zoom = z;
  }

  function press(on, off) { $(on).setAttribute("aria-pressed", "true"); $(off).setAttribute("aria-pressed", "false"); }
  function setMode(m) { mode = m; m === "web" ? press("v-web", "v-paper") : press("v-paper", "v-web"); return draw(); }
  const jump = () => { if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ block: "center" }); };

  function wire() {
    let timer;
    const show = () => { $("src").value = tab === "md" ? src : bib; $("src").scrollTop = 0; };
    $("v-paper").onclick = () => setMode("paper");
    $("v-web").onclick = () => setMode("web");
    $("b-notes").onclick = () => {
      notesPref = wantSide() ? "bottom" : "side";
      try { localStorage.setItem("notes", notesPref); } catch {}
      fit();
    };
    $("b-print").onclick = async () => {   // the PDF is always the paginated layout
      const was = mode;
      if (was === "web") { await setMode("paper"); addEventListener("afterprint", () => setMode("web"), { once: true }); }
      print();
    };
    addEventListener("resize", fit);
    addEventListener("hashchange", jump);
    if (!local) return;
    $("b-edit").hidden = false;
    $("b-edit").onclick = () => {
      const open = $("editor").hidden;
      $("editor").hidden = !open; $("b-edit").setAttribute("aria-pressed", open);
      if (open) show();
      fit();
    };
    $("t-md").onclick = () => { tab = "md"; press("t-md", "t-bib"); show(); };
    $("t-bib").onclick = () => { tab = "bib"; press("t-bib", "t-md"); show(); };
    $("src").oninput = e => {
      tab === "md" ? (src = e.target.value) : (bib = e.target.value);
      dirty = true; clearTimeout(timer); timer = setTimeout(() => draw().catch(fail), 350);
    };
    $("b-dl").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([tab === "md" ? src : bib], { type: "text/plain" }));
      a.download = tab === "md" ? "paper.md" : "refs.bib"; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000); dirty = false;
    };
    addEventListener("beforeunload", e => { if (dirty) e.preventDefault(); });
  }

  try {
    const papers = JSON.parse(await get("papers/papers.json"));
    const slug = params.get("p") || (papers.length === 1 ? papers[0] : null);
    if (!slug) {
      document.title = "Papers";
      document.querySelectorAll("#bar button").forEach(b => (b.hidden = true));
      view.innerHTML = '<div class="index"><h1>Papers</h1><ul></ul></div>';
      for (const s of papers) {
        const { meta, title, names } = renderPaper(await get(`papers/${s}/paper.md`), "", "");
        const li = document.createElement("li"), a = document.createElement("a"), sm = document.createElement("small");
        a.href = "?p=" + encodeURIComponent(s); a.textContent = title.querySelector("h1")?.textContent || s;
        sm.textContent = [names.join(", "), title.querySelector(".date")?.textContent].filter(Boolean).join(" · ");
        li.append(a, sm); view.querySelector("ul").append(li);
      }
      return;
    }
    /* Only folders in this site can be opened, never arbitrary URLs. */
    if (!/^[\w-]+$/.test(slug)) throw new Error("That is not a valid paper name.");
    $("home").hidden = papers.length < 2;
    base = `papers/${slug}/`;
    src = await get(base + "paper.md"); bib = await get(base + "refs.bib", true);
    wire(); await setMode(mode); jump();
  } catch (e) { fail(e); }
})();
