// All site content lives here. Keep it short: a line or two per thing.
// Detail belongs in the repo READMEs, not on the map.

export const me = {
  name: 'Zak',
  tagline: 'I build things that move: simulations, visualisations and learning systems.',
  about:
    'Software engineer with a soft spot for maths you can see. Most of what I make ends up as something you can poke at. Open to collaborating on anything in the areas below.',
  links: [
    { label: 'GitHub', href: 'https://github.com/Zak3211' },
  ],
};

export interface Area {
  id: string;
  title: string;
  blurb: string;
  hue: number; // used to colour the area and its projects
}

export interface Project {
  id: string;
  title: string;
  blurb: string;
  areas: string[];
  repo?: string;
  /** id of a demo module in src/demos/registry.ts */
  demo?: string;
}

export const areas: Area[] = [
  { id: 'ml', title: 'Machine learning', blurb: 'Evolving and training things that learn.', hue: 145 },
  { id: 'maths', title: 'Maths you can see', blurb: 'Geometry, complex analysis and higher dimensions, made interactive.', hue: 275 },
  { id: 'sim', title: 'Simulation', blurb: 'Physical systems stepped forward in time.', hue: 200 },
  { id: 'games', title: 'Games & bots', blurb: 'Agents that play, and the infrastructure to pit them against each other.', hue: 20 },
  { id: 'numerics', title: 'Numerics & systems', blurb: 'How numbers are represented and computed, close to the metal.', hue: 50 },
];

const gh = (repo: string) => `https://github.com/Zak3211/${repo}`;

export const projects: Project[] = [
  {
    id: 'fractals',
    title: 'Fractals',
    blurb: 'Mandelbrot and Julia sets rendered on the GPU. Open the lab to zoom in as far as floating point allows.',
    areas: ['maths'],
    demo: 'fractals',
  },
  {
    id: 'neat',
    title: 'NEAT pendulum',
    blurb: 'Neuroevolution of augmenting topologies, evolving networks that balance a pendulum.',
    areas: ['ml', 'sim'],
    repo: gh('neuroevolution-of-augmented-topologies'),
  },
  {
    id: 'mobius',
    title: 'Möbius transforms',
    blurb: 'Watch the complex plane bend under Möbius transformations.',
    areas: ['maths'],
    repo: gh('mobius_transforms'),
  },
  {
    id: 'four-d',
    title: '4D visualiser',
    blurb: 'Rotating and projecting four-dimensional shapes, written in Rust.',
    areas: ['maths'],
    repo: gh('four-dimensional-visualizer'),
  },
  {
    id: 'mesh',
    title: 'Mesh generation',
    blurb: 'An algorithm for turning shapes into meshes, step by step.',
    areas: ['maths', 'numerics'],
    repo: gh('mesh_generation'),
  },
  {
    id: 'poker',
    title: 'Poker bot',
    blurb: 'A poker-playing agent and the infrastructure to run matches between bots.',
    areas: ['games', 'ml'],
    repo: gh('poker_bot_submission'),
  },
  {
    id: 'lorenz',
    title: 'Lorenz attractor',
    blurb: 'Chaos from three innocent-looking equations.',
    areas: ['sim', 'maths'],
    repo: gh('lorenz-attractor'),
  },
  {
    id: 'gravity',
    title: 'Gravity simulation',
    blurb: 'N-body gravity in C++.',
    areas: ['sim'],
    repo: gh('gravity-simulation'),
  },
  {
    id: 'floats',
    title: 'Custom floating point',
    blurb: 'Building floating-point numbers from scratch to see where the errors come from.',
    areas: ['numerics'],
    repo: gh('floating_point'),
  },
  {
    id: 'forecasting',
    title: 'Time-series forecasting',
    blurb: 'LSTM and XGBoost models for forecasting.',
    areas: ['ml'],
    repo: gh('lstm_xgboost_time_series_forecasting'),
  },
];
