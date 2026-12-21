// expect-error: Option 'html.outline' must be a function, but was set to "x"
#import "/src/lib.typ" as bmim
#show: bmim.slides(title: [Title], html: (outline: "x"))
= A
