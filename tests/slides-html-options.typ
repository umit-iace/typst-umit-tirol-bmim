// HTML export with title-slide/section-slide none, authors-short, German;
// a set rule keeps its paragraph whole, h(1fr) is dropped, math spacing kept
// expect-html: <span>J. Doe</span><span>Kurz</span><span>2. März 2026</span><span>1 / 2</span>
// expect-html: <section class="folie folie" id="folie-1"><header><span class="logo"></span><h2>Abschnitt</h2>
// expect-html: <span class="x">nur HTML</span>
// expect-html: <div class="raster eng" style="grid-template-columns:auto auto"><div>A</div><div>B</div></div>
// expect-html: <div><strong>fett</strong> und
// expect-html: <math><mi>𝑎</mi><mspace width="0.1667em"/><mi>𝑏</mi></math></div><div>B</div>
#import "/src/lib.typ" as bmim

#show: bmim.slides(
  title: ("Langer Titel", "Kurz"),
  lang: "de",
  institute: none,
  authors: "Jane Doe",
  authors-short: "J. Doe",
  date: datetime(day: 2, month: 3, year: 2026),
  title-slide: none,
  section-slide: none,
)

#bmim.title-slide()

= Abschnitt

#grid(columns: 2, [A], [B])

== Folie

#bmim.dual("span", [nur PDF], class: "x", body: [nur HTML])

#grid(columns: 2, [#set par(justify: false); *fett* und #h(1fr) $a thin b$], [B])
