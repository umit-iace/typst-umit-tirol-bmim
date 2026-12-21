// expect-error: Option 'html.tail' must be content or none, but was set to "x"
#import "/src/lib.typ" as bmim
#show: bmim.slides(title: [Title], html: (tail: "x"))
= A
