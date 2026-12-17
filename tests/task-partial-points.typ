#import "/src/lib.typ" as bmim: task, pt
#show: bmim.exercise(course: [K], title: [T], authors: ([A],), task-show-points: true, show-solution: "inline")
#task(points: 3, description: [d], solution: [Ansatz #pt(1) $ x = 2 #pt(2) $])
#task([p],
  (points: 2, description: [a], solution: [$y = 1$ #pt(0.5) und $z = 3$ #pt(1.5)]),
  (points: 1, description: [b], solution: [ohne Teilpunkte]),
)
