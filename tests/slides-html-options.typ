// HTML export with title-slide/section-slide none, authors-short, German
// expect-html: <span>J. Doe</span><span>Kurz</span><span>2. März 2026</span><span>1 / 2</span>
// expect-html: <section class="folie folie" id="folie-1"><header><span class="logo"></span><h2>Abschnitt</h2>
// expect-html: <span class="x">nur HTML</span>
// expect-html: <div class="raster eng" style="grid-template-columns:auto auto"><div>A</div><div>B</div></div>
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
