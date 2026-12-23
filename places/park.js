// The park: green hard court, trees on three sides.
export default K => {
  const { rnd } = K;
  K.sky(); K.surface(); K.grass(); K.net(); K.fence(); K.benches(); K.bag(); K.chair(); K.lamps();
  K.trees(() => { const spots = []; for (let i = 0; i < 13; i++)spots.push([-23 + i * 3.8 + rnd() * 1.6, -23.2 - rnd() * 3.5]); for (let i = 0; i < 12; i++)spots.push([-28 + i * 5 + rnd() * 2, -31 - rnd() * 5]); for (let i = 0; i < 8; i++) { const lz = -18 + i * 5 + rnd() * 2, lx = -14.6 - rnd() * 3; if (i < 3 || i > 6) spots.push([lx, lz]); spots.push([13.8 + rnd() * 3, -18 + i * 5 + rnd() * 2]) } return spots }); K.hills([[210, 24, 9, '#7d95a8', 1], [150, 13, 5, '#5b7568', 4]]);
};
