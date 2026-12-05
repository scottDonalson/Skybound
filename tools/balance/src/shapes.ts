/** Print the outline of every island, to look at. `npx tsx tools/balance/src/shapes.ts` */
import { endlessId, endlessSky } from '@skybound/sim';
import { world } from '@skybound/content';

const show = (name: string, island: { gridSize: number; tiles: { gap?: true; blocker?: string }[]; keel: { x: number; y: number } }) => {
  const land = island.tiles.filter(t => !t.gap).length;
  console.log(`
${name}: ${land} of ${island.tiles.length} tiles`);
  for (let y = 0; y < island.gridSize; y++) {
    let row = '  ';
    for (let x = 0; x < island.gridSize; x++) {
      const t = island.tiles[y * island.gridSize + x]!;
      row += t.gap ? '  ' : x === island.keel.x && y === island.keel.y ? 'K ' : t.blocker ? '# ' : '. ';
    }
    console.log(row);
  }
};
show(world.home.name, world.home);
for (const s of world.sky) show(s.island.name, s.island);
for (let i = 0; i < 3; i++) {
  const sky = endlessSky(world, endlessId(12345, i, world.sectors[0]!));
  if (sky) show(`Endless ${i}: ${sky.island.name}`, sky.island);
}
