// HTML output of the slides (ported from the lecture notes of lehre-svp):
// with `typst compile --features html --format html`, slides() does not use
// touying but converts its content into <section> slides, which the embedded
// slides.css/slides.js/pen.js turn into a presentation. Typst's HTML export is
// experimental, so is this.
// Levels as on the PDF slides (slide-level 2): = section (section slide),
// == slide. Class names, ids and data-* attributes are the contract with the
// CSS/JS in assets/web/ and therefore stay as they are (German).
#import "helpers.typ": umit-logo, institute-logo, print-date

// Content with its own HTML representation: the PDF shows `pdf`, the HTML
// output the marker in front of it. `kind`: "span" or "div" (`body` with
// `class` and `style`), "switch" (`contents` shown one after another) or
// "qed". The PDF version carries the label <html-pdf>, so it is recognized as
// one unit even inside a surrounding sequence.
#let dual(kind, pdf, ..data) = [#metadata((kind: "html-marker", type: kind, ..data.named()))#[#[]#pdf]<html-pdf>]

#let el(tag, class: none, ..attrs, body) = html.elem(
  tag,
  attrs: {
    let a = if class != none { (class: class) } else { (:) }
    for (k, v) in attrs.named() { if v != none { a.insert(k, v) } }
    a
  },
  body,
)

#let f-seq = ([a] + [ ]).func()
#let f-styled = text(red)[a].func()
#let f-space = [ ].func()
#let f-context = (context none).func()

#let meta-kind(c) = if c.func() == metadata and type(c.value) == dictionary { c.value.at("kind", default: none) }
#let is-marker(c) = meta-kind(c) == "html-marker"
#let is-jump(c) = meta-kind(c) == "touying-jump/pause/meanwhile"
#let is-empty(c) = c.func() == f-space or c.func() == parbreak
// metadata without own output (speaker notes, touying configs, labels)
#let is-invisible(c) = is-empty(c) or c.func() == f-context or (c.func() == metadata and not is-marker(c))

// Flat list of the children; of a dual() only the marker is kept
#let flatten(c) = {
  let kind = meta-kind(c)
  // slides-only/presentation-only/handout-only: HTML is the presentation
  if kind == "touying-slides-only" {
    return if c.value.visible-in == "handout" { () } else { flatten(c.value.body) }
  }
  // content for the article mode only
  if kind in ("touying-article-only", "touying-article-text") { return () }
  // touying-set-config (e.g. #show: appendix): only its body matters here
  if kind == "touying-set-config" { return flatten(c.value.body) }
  // uncover/only("2-")[..]: content as step from the given subslide on
  // shortcut: only the start of the range is used, an end ("2-3") is ignored
  if kind == "touying-fn-wrapper" {
    let p = c.value.args.pos()
    if p.len() == 2 and type(p.at(1)) == content and type(p.at(0)) in (int, str) {
      let from = int(str(p.at(0)).split("-").at(0)) - 1
      return (metadata((kind: "html-marker", type: "from", from: from, body: p.at(1))),)
    }
  }
  // other touying callbacks (alternatives, ...) have no meaning here
  if kind in ("touying-fn-wrapper", "touying-fn-wrapper-raw") { return () }
  // slide functions (touying-slide-wrapper in a block): only the package's
  // tagged ones (title-slide, outline-slide) are kept, see html-slide
  if c.func() == block and meta-kind(c.at("body", default: [])) == "touying-slide-wrapper" {
    let tag = c.body.value.at("html", default: none)
    return if tag == none { () } else { (metadata((kind: "html-slide", ..tag)),) }
  }
  if c.at("label", default: none) == <html-pdf> { return () }
  // a set/show rule in the text wraps all following content (headings
  // included): flatten it and give the styles to each piece; structure
  // (headings, markers, list items) is kept bare, so it loses the styles
  if c.func() == f-styled {
    return flatten(c.child).map(x => if x.func() in (heading, metadata, pagebreak, parbreak, f-space, list.item, enum.item) { x } else { f-styled(x, c.styles) })
  }
  if c.func() != f-seq { return (c,) }
  c.children.map(flatten).flatten()
}

// Column width/gap: Typst gives 45% as relative (45% + 0pt); 1em = 18pt
#let css-length(s) = {
  let r = if type(s) == relative { s.ratio } else if type(s) == ratio { s } else { 0% }
  let l = if type(s) == relative { s.length } else if type(s) == length { s } else { 0pt }
  let em = str(calc.round(l.abs / 18pt + l.em, digits: 3)) + "em"
  let pr = str(calc.round(r / 1%, digits: 3)) + "%"
  if l == 0pt { pr } else if r == 0% { em } else { "calc(" + pr + " + " + em + ")" }
}
#let css-column(s) = if type(s) == fraction { repr(s) } else if type(s) in (ratio, relative, length) { css-length(s) } else { "auto" }

// Convert slide content; `steps`: #pause/#meanwhile split it into steps
#let convert(c, steps: false) = {
  let one(c) = {
    let f = c.func()
    if is-marker(c) {
      let v = c.value
      if v.type == "span" { el("span", class: v.at("class", default: none), style: v.at("style", default: none), convert(v.body)) }
      else if v.type == "div" { el("div", class: v.at("class", default: none), style: v.at("style", default: none), convert(v.body)) }
      else if v.type == "from" {
        if v.from <= 0 { convert(v.body) } else { el("div", class: "schritt", data-schritt: str(v.from), convert(v.body)) }
      }
      else if v.type == "switch" {
        el("div", class: "wechsel", v.contents.enumerate().map(((i, x)) =>
          el("div", class: "schritt", data-schritt: str(i), convert(x))).join())
      }
      else if v.type == "qed" { el("span", class: "qed", [□]) }
    } else if f == f-styled {
      f-styled(convert(c.child), c.styles)
    } else if f == grid {
      let cols = c.fields().at("columns", default: 1)
      let cols = if type(cols) == int { ("auto",) * cols } else { cols.map(css-column) }
      let class = if cols.all(s => s == "auto") { "raster eng" } else { "raster" }
      // align: top as in the PDF (centered otherwise)
      let a = c.fields().at("align", default: auto)
      if type(a) == alignment and a.y == top { class += " oben" }
      // column gap as in the PDF (otherwise the one of slides.css)
      let g = c.fields().at("column-gutter", default: auto)
      let g = if type(g) == array { g.at(0, default: auto) } else { g }
      let gap = if type(g) in (ratio, relative, length) { ";column-gap:" + css-length(g) }
        else if class == "raster" { ";column-gap:0" } else { "" }
      el("div", class: class, style: "grid-template-columns:" + cols.join(" ") + gap,
        c.children.map(z => {
          // grid.cell with a fixed position (x, y) as in the PDF
          let pos = if z.func() == grid.cell {
            let f = z.fields()
            let t = ()
            if type(f.at("x", default: auto)) == int { t.push("grid-column:" + str(f.x + 1)) }
            if type(f.at("y", default: auto)) == int { t.push("grid-row:" + str(f.y + 1)) }
            if t.len() > 0 { t.join(";") }
          }
          el("div", style: pos, convert(if z.func() == grid.cell { z.body } else { z }))
        }).join())
    } else if f == table {
      // own table instead of Typst's HTML table, so steps (uncover) in the
      // cells survive; lines as in the PDF only if stroke is set
      let n = c.fields().at("columns", default: 1)
      let n = if type(n) == int { n } else { n.len() }
      let no-lines(zs) = zs.filter(z => z.func() not in (table.hline, table.vline))
      let rows(zs, tag) = no-lines(zs).chunks(n).map(row => el("tr", row.map(z =>
        el(tag, convert(if z.func() == table.cell { z.body } else { z }))).join())).join()
      // table.header as <thead>, otherwise the whole header counts as one cell
      let head = c.children.filter(z => z.func() == table.header).map(h => h.children).sum(default: ())
      let cells = c.children.filter(z => z.func() != table.header)
      let lines = c.fields().at("stroke", default: auto) != none
      el("table", class: if lines { "tabelle linien" } else { "tabelle" }, {
        if head.len() > 0 { el("thead", rows(head, "th")) }
        rows(cells, "td")
      })
    } else if f == align and c.alignment.x == center {
      el("div", class: "mitte", convert(c.body))
    } else if f in (align, block, pad, scale, move, place) {
      // placed content flows, spacing and scaling are left to the CSS
      convert(c.body)
    } else if f == stack {
      c.children.filter(x => type(x) == content).map(x => el("div", convert(x))).join()
    } else if f in (hide, v) {
      []
    } else if f == box {
      // box of fixed width (e.g. image with caption) as inline block
      let b = c.fields().at("width", default: auto)
      let (share, fixed) = if type(b) == relative { (b.ratio, b.length) }
        else if type(b) == ratio { (b, 0pt) } else if type(b) == length { (0%, b) } else { (none, none) }
      let style = if share == none { none }
        else if share != 0% { "width:" + str(share / 1%) + "%" }
        else { "width:" + str(calc.round(fixed.to-absolute() / 18pt, digits: 2)) + "em" }
      if c.body == none { [] } else { el("span", class: "kiste", style: style, convert(c.body)) }
    } else if f == emph {
      emph(convert(c.body))
    } else if f == line {
      html.elem("hr", attrs: (class: "strich"))
    } else if f in (rect, square, circle, ellipse, polygon, curve) {
      // drawings have no HTML counterpart: embedded as SVG
      html.frame(c)
    } else if f == h {
      [~~]
    } else { c }
  }

  let step = 0
  let out = ()
  let buffer = ()
  let list = none // (tag, items)
  let wrap(s, body) = if s == 0 { body } else { el("div", class: "schritt", data-schritt: str(s), body) }

  for k in flatten(c) {
    if list != none and not (is-empty(k) or is-jump(k) or k.func() in (std.list.item, enum.item)) {
      out.push(el(list.tag, list.items.join()))
      list = none
    }
    if is-marker(k) and k.value.type == "from" {
      // uncover/only: its own step, not part of the preceding #pause step
      if buffer.len() > 0 { out.push(wrap(step, buffer.join())); buffer = () }
      out.push(one(k))
    } else if steps and is-jump(k) {
      if buffer.len() > 0 { out.push(wrap(step, buffer.join())); buffer = () }
      // #pause is relative (+1), #meanwhile/#jump(n) absolute (subslide n)
      step = if k.value.relative { step + k.value.n } else { k.value.n - 1 }
    } else if k.func() in (std.list.item, enum.item) {
      if buffer.len() > 0 { out.push(wrap(step, buffer.join())); buffer = () }
      let tag = if k.func() == std.list.item { "ul" } else { "ol" }
      if list == none { list = (tag: tag, items: ()) }
      let body = convert(k.body)
      list.items.push(
        if step == 0 { el("li", body) }
        else { el("li", class: "schritt", data-schritt: str(step), body) }
      )
    } else if list == none or not is-empty(k) {
      buffer.push(one(k))
    }
  }
  if list != none { out.push(el(list.tag, list.items.join())) }
  if buffer.len() > 0 { out.push(wrap(step, buffer.join())) }
  out.join()
}

// Outline as list of numbered boxes; `active`: highlighted section or none
#let outline-html(sections, active) = el("ol", class: "gliederung",
  sections.enumerate().map(((i, t)) =>
    el("li", class: if active == none or i == active { "aktiv" } else { "blass" }, el("span", t))).join())

// Base64 for the background photo, which is set once as CSS background
// instead of an <img> per section slide (each one would embed the photo again)
#let base64-pairs = {
  let digits = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".clusters()
  digits.map(a => digits.map(b => a + b)).flatten()
}
// 3 bytes = 24 bits = two 12-bit pairs of digits
#let base64-group(v) = base64-pairs.at(calc.quo(v, 4096)) + base64-pairs.at(calc.rem(v, 4096))
#let base64(data) = {
  let a = array(data)
  let rest = calc.rem(a.len(), 3)
  let full = a.slice(0, a.len() - rest).chunks(3).map(((x, y, z)) => base64-group(x * 65536 + y * 256 + z)).join()
  if rest == 0 { return full }
  let tail = a.slice(-rest)
  full + base64-group(tail.at(0) * 65536 + tail.at(1, default: 0) * 256).slice(0, rest + 1) + "=" * (3 - rest)
}

// title-info: (title, subtitle, authors, institution, conference, location,
// date) for the title slide, as title-slide in the PDF; footer: (author,
// title, date) as the footer of the PDF; show-title, show-sections: false for
// the options title-slide/section-slide none
#let html-slides(title-info: none, footer: none, show-title: true, show-sections: true, body) = {
  // split the content at the headings into slides
  let sections = () // titles of the sections for the outline
  let slides = ()
  let last-title = none
  for k in flatten(body) {
    let level = if k.func() == heading { k.at("level", default: k.at("depth", default: 1)) }
    if level != none and level <= 2 {
      let lbl = k.at("label", default: none)
      if level == 1 {
        if lbl != <touying:unoutlined> { sections.push(k.body) }
        if show-sections and lbl != <touying:skip> {
          slides.push((kind: "kapitel", title: k.body))
        }
        // content right after the section heading is a slide with its title
        slides.push((kind: "folie", title: k.body, content: (), implicit: true))
      } else {
        slides.push((kind: "folie", title: k.body, content: ()))
      }
      last-title = k.body
    } else if meta-kind(k) == "html-slide" {
      if k.value.slide == "title" {
        if show-title { slides.push((kind: "titelfolie")) }
      } else {
        slides.push(k.value + (kind: "gliederung"))
      }
      // content after a slide function belongs to a new slide, as in touying
      slides.push((kind: "folie", title: last-title, content: (), implicit: true))
    } else if k.func() == pagebreak {
      // touying continues the slide with the same title on a new page
      slides.push((kind: "folie", title: last-title, content: (), implicit: true))
    } else if slides.len() > 0 and slides.last().kind == "folie" {
      slides.last().content.push(k)
    }
  }
  let slides = slides.filter(s => not s.at("implicit", default: false) or s.content.any(k => not is-invisible(k)))
  let count = slides.filter(s => s.kind != "titelfolie").len()

  html.elem("style", read("/assets/web/slides.css")
    + ".titelfolie .hintergrund, .kapitel .hintergrund { background: url(data:image/jpeg;base64,"
    + base64(read("/assets/background_bettelwurf.jpg", encoding: none))
    + ") center bottom / cover; }")
  let background = el("div", class: "hintergrund", [])
  let number = 0
  el("main", id: "folien", for s in slides {
    if s.kind != "titelfolie" { number += 1 }
    el("section", class: "folie " + s.kind, id: "folie-" + str(if s.kind == "titelfolie" { 0 } else { number }),
    if s.kind == "titelfolie" {
      let t = title-info
      background
      el("div", class: "titelkasten", {
        el("div", class: "autoren", (t.authors,).flatten().join(", "))
        if t.institution != none {
          el("div", class: "institution", (t.institution,).flatten().join(linebreak()))
        }
        el("h1", (t.title,).flatten().at(0, default: none))
        if t.subtitle != none { el("div", class: "untertitel", t.subtitle) }
        el("div", class: "titelfuss", {
          el("span", {
            if t.conference != none { t.conference; linebreak() }
            if t.date != none { print-date(t.date) }
            if t.location != none [, #t.location]
          })
          el("span", class: "titellogos", {
            institute-logo(alt: "")
            umit-logo(alt: "")
          })
        })
      })
    } else if s.kind == "kapitel" {
      // section number for the equation numbers
      counter("html-kapitel").step()
      counter(math.equation).update(0)
      background
      el("div", class: "inhalt", el("h1", s.title))
    } else {
      el("header", {
        el("span", class: "logo", institute-logo(alt: ""))
        el("h2", if s.kind == "gliederung" { s.at("title", default: none) } else { s.title })
        el("span", class: "logo", umit-logo(subtitle: false, alt: ""))
      })
      el("div", class: "inhalt", el("div", class: "satz",
        if s.kind == "gliederung" {
          // as outline-slide in the PDF: cover-lvl n highlights section n - 1
          let active = s.cover-lvl - 2
          outline-html(sections, if active >= 0 { active })
        } else {
          convert(s.content.join(), steps: true)
        }
      ))
      el("footer", {
        el("span", footer.author)
        el("span", footer.title)
        el("span", footer.date)
        el("span", [#number / #count])
      })
    })
  })
  html.elem("script", read("/assets/web/slides.js"))
  html.elem("script", read("/assets/web/pen.js"))
}
