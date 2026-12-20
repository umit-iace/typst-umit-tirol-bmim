// HTML export of the slides: title slide, outline, section slides, steps
// expect-html: <title>Long Title of the Talk</title>
// expect-html: <section class="folie titelfolie" id="folie-0">
// expect-html: <h1>Long Title of the Talk</h1><div class="untertitel">The Subtitle</div>
// expect-html: <ol class="gliederung"><li class="aktiv"><span>Introduction</span></li></ol>
// expect-html: <section class="folie kapitel" id="folie-2">
// expect-html: <p>First</p><div class="schritt" data-schritt="1"><p>Second</p></div><p>Always</p><div class="schritt" data-schritt="2">Third</div>
// expect-html: <ul><li>One</li><li class="schritt" data-schritt="1">Two</li></ul>
// expect-html: <span>Jane Doe</span><span>Short Title</span><span>March 2, 2026</span><span>3 / 6</span>
// expect-html: <span class="qed">□</span>
#import "/src/lib.typ" as bmim
#import "@preview/touying:0.8.1": pause, meanwhile, uncover

#show: bmim.slides(
  title: ("Long Title of the Talk", "Short Title"),
  subtitle: "The Subtitle",
  lang: "en",
  institution: "Institute of Testing",
  authors: ("Jane Doe", "John Doe"),
  date: datetime(day: 2, month: 3, year: 2026),
)

#bmim.title-slide()

#bmim.outline-slide(title: "Contents")

= Introduction

== Steps

First

#pause

Second

#meanwhile

Always

#uncover("3-")[Third]

== List

- One
#pause
- Two

= Appendix <touying:unoutlined>

== Extra

#bmim.dual("qed", [PDF only])
