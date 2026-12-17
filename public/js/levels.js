// Christmas Tree progression: 6 levels of rising difficulty.
export const LEVELS = [
  { n: 1, name: 'Snowy Porch',        goal: 800,  speed: 1.00, wind: 0.0, drops: 9.0, spawn: 1.00, santaBob: 0.0, trick: 'none' },
  { n: 2, name: 'Candy Cane Lane',    goal: 1500, speed: 1.18, wind: 1.2, drops: 8.5, spawn: 0.92, santaBob: 0.0, trick: 'reverse' },
  { n: 3, name: 'Reindeer Run',       goal: 2400, speed: 1.36, wind: 2.0, drops: 8.0, spawn: 0.85, santaBob: 0.3, trick: 'hop' },
  { n: 4, name: 'Elf Workshop',       goal: 3500, speed: 1.55, wind: 2.8, drops: 7.5, spawn: 0.78, santaBob: 0.5, trick: 'zigzag' },
  { n: 5, name: 'Sleigh Route',       goal: 4800, speed: 1.75, wind: 3.6, drops: 7.0, spawn: 0.72, santaBob: 0.8, trick: 'dash' },
  { n: 6, name: 'North Pole Summit',  goal: 6400, speed: 2.00, wind: 4.5, drops: 6.5, spawn: 0.66, santaBob: 1.0, trick: 'all' },
];
export const ROUND_TIME = 75;

export const BADGES = {
  1: { id: 'rookie', name: 'Porch Rookie' },
  2: { id: 'lane', name: 'Candy Lane Champ' },
  3: { id: 'rider', name: 'Reindeer Rider' },
  4: { id: 'tinker', name: 'Workshop Tinker' },
  5: { id: 'pilot', name: 'Sleigh Pilot' },
  6: { id: 'summit', name: 'Summit Legend' },
};
