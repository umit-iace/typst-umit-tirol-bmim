// expect-error: Unknown key(s) of option 'html': markes
#import "/src/lib.typ" as bmim
#show: bmim.slides(title: [Title], html: (markes: (:)))
= A
