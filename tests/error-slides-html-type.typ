// expect-error: Option 'html' must be a dictionary, but was set to none
#import "/src/lib.typ" as bmim
#show: bmim.slides(title: [Title], html: none)
= A
