// Config: arena size, fixed step, and every part the player can bolt on.
// One file, one job: numbers and definitions only, no behaviour.
export const FIELD = { width: 1280, height: 720, groundY: 660 };
export const STEP = 1000 / 120;
export const GRID = 20;
export const BEST_KEY = 'mesin-liar-best';

// Part catalogue: id, label, cost, hit points, density, draw size, key.
// Costs are the budget the toolbar spends; hp is what breaks a part loose.
export const PARTS = {
  wood:   { id: 'wood',   label: 'KAYU',   cost: 1, hp: 2, density: 0.0012, w: 40, h: 40, key: '1', shape: 'box' },
  steel:  { id: 'steel',  label: 'BAJA',   cost: 3, hp: 6, density: 0.0030, w: 40, h: 40, key: '2', shape: 'box' },
  plank:  { id: 'plank',  label: 'PAPAN',  cost: 2, hp: 3, density: 0.0010, w: 80, h: 16, key: '3', shape: 'box' },
  wheel:  { id: 'wheel',  label: 'RODA',   cost: 4, hp: 4, density: 0.0015, w: 56, h: 56, key: '4', shape: 'circle', powered: true },
  balloon:{ id: 'balloon',label: 'BALON',  cost: 3, hp: 1, density: 0.0002, w: 52, h: 64, key: '5', shape: 'balloon', lift: 0.004 },
  rocket: { id: 'rocket', label: 'ROKET',  cost: 5, hp: 2, density: 0.0010, w: 28, h: 48, key: '6', shape: 'rocket', thrust: 0.008, fuel: 240 },
  bomb:   { id: 'bomb',   label: 'BOM',    cost: 4, hp: 1, density: 0.0015, w: 36, h: 36, key: '7', shape: 'circle', boom: true },
  anchor: { id: 'anchor', label: 'PASAK',  cost: 1, hp: 99, density: 0, w: 24, h: 24, key: '8', shape: 'anchor', static: true },
};
export const PART_ORDER = ['wood', 'steel', 'plank', 'wheel', 'balloon', 'rocket', 'bomb', 'anchor'];

// The three courses. Each is a goal beyond free play; the same machine
// builder serves all three, so one build can be re-tested three ways.
export const COURSES = [
  {
    id: 'jurang', name: 'JURANG', sub: 'Seberangi jurang, kibarkan bendera',
    budget: 24, goal: 'reach', goalX: 1150, gap: { x0: 620, x1: 940 },
    hint: 'Roda + roket. Balon membantu, tapi angin kencang.',
  },
  {
    id: 'menara', name: 'MENARA', sub: 'Robohkan menara bata sampai rata',
    budget: 26, goal: 'demolish', tower: { x: 980, floors: 6 },
    hint: 'Bom dan bola penghancur. Sambungan yang rapuh = runtuh total.',
  },
  {
    id: 'bukit', name: 'BUKIT', sub: 'Daki bukit curam sampai puncak',
    budget: 26, goal: 'reach', goalX: 1160, hill: true,
    hint: 'Roda besar + roket pendorong. Jangan sampai terguling.',
  },
];
export const COURSE_COUNT = COURSES.length;
