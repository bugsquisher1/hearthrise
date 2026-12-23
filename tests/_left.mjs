// tests/_left.mjs — A LINE THAT SAYS HOW LONG UNTIL SOMETHING, read the same at any hour of the day.
// What is still to come is a length (src/render/format.js timeLeft, dayLeft), so a line read on the wall clock ends "Resets in 4h 12m." now and
// "Resets in 42m." later. `leftAs(words)` writes that length as {left}, and refuses nothing: a line with no length comes back as it was.
export const leftAs = (words) => String(words).replace(/\bin (?:\d+d(?: \d+h)?|\d+h(?: \d+m)?|\d+m)(?=\.|$)/g, 'in {left}');
