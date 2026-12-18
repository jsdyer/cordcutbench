// CAD prices in integer cents. Billing months are calendar months 1–12.
// For a price change set change to e.g. { after: 6, rate: 9500 }.
export const example = {
  start: 1,
  cable: { rate: 15000, change: null },
  internet: { rate: 8500, change: null },
  device: 8000,
  fees: 4000,
  streams: [
    { name: 'Movies & series', price: 3000, months: [1,2,3,4,5,6,7,8,9,10,11,12] },
    { name: 'Sports pass', price: 2000, months: [1,2,3,10,11,12] }
  ]
};
export const checklist = [
  'Local news and live channels',
  'My team’s games and regional blackouts',
  'Simultaneous screens and device support'
];
