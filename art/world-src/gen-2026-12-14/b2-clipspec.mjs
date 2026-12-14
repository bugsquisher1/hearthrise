// b2-clipspec.mjs <id> <object> <noun> <attack words> <dead words> > spec (0 gens): idle, walk, attack, hit (8 facings) and the dead pose.
const [id, obj, noun, att, dead] = process.argv.slice(2);
const ALL = ['south', 'south-west', 'west', 'north-west', 'north', 'north-east', 'east', 'south-east'];
const K = 'it keeps facing the same way the whole time, the same colours throughout';
const A = (d, n) => ({ path: `/objects/${obj}/animations`, max: 16, out: `${id}/${d.split(' ')[0]}`, body: { mode: 'v3', animation_description: d.slice(d.indexOf(' ') + 1) + ', ' + K, directions: ALL, frame_count: n, keep_first_frame: true } });
const jobs = {
  [`${id}-idle`]: A(`idle the ${noun} stands in place, alert, feet planted, only breathing`, 8),
  [`${id}-walk`]: A(`walk the ${noun} walks forward at a steady pace, the legs step in turn`, 8),
  [`${id}-attack`]: A(`attack the ${noun} ${att}, then returns to its stance`, 8),
  [`${id}-hit`]: A(`hit the ${noun} leans back by one pixel as if pushed from the side it faces, then returns, feet planted`, 6),
  [`${id}-dead`]: { path: '/edit-image-pro-flash', max: 10, out: `${id}/dead`, body: { image: { $file: `b2-bodies/${id}/rot/south.png` }, method: 'text', no_background: true, description: `the same ${noun} ${dead}, the same colours and size, nothing else appears in the frame` } },
};
console.log(JSON.stringify({ conc: 5, jobs }, null, 1));
