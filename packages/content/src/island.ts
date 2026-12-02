import { z } from 'zod';

/**
 * Island layout schema.
 *
 * M0 only needs enough to describe a grid for the map renderer spike. Blocker
 * families, nodes, costs and the Beacon are added in M1 (docs/03-content-era-1.md).
 */

export const TileKindSchema = z.enum(['open', 'blocked']);
export type TileKind = z.infer<typeof TileKindSchema>;

export const PlacementSchema = z.object({
  x: z.number().int().nonnegative(),
  y: z.number().int().nonnegative(),
  /** Building type id. Free text until the building table exists in M1. */
  type: z.string().min(1),
  level: z.number().int().min(1).max(4),
});
export type Placement = z.infer<typeof PlacementSchema>;

export const IslandLayoutSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    gridSize: z.number().int().min(3).max(9),
    /** Row-major, gridSize * gridSize entries. */
    tiles: z.array(TileKindSchema),
    placements: z.array(PlacementSchema),
  })
  .superRefine((island, ctx) => {
    const { gridSize, tiles, placements } = island;
    if (tiles.length !== gridSize * gridSize) {
      ctx.addIssue({
        code: 'custom',
        path: ['tiles'],
        message: `expected ${gridSize * gridSize} tiles, got ${tiles.length}`,
      });
      return;
    }
    const seen = new Set<string>();
    placements.forEach((p, i) => {
      const key = `${p.x},${p.y}`;
      if (p.x >= gridSize || p.y >= gridSize) {
        ctx.addIssue({ code: 'custom', path: ['placements', i], message: `(${key}) is outside the grid` });
      } else if (tiles[p.y * gridSize + p.x] !== 'open') {
        ctx.addIssue({ code: 'custom', path: ['placements', i], message: `(${key}) is not an open tile` });
      }
      if (seen.has(key)) {
        ctx.addIssue({ code: 'custom', path: ['placements', i], message: `(${key}) is used twice` });
      }
      seen.add(key);
    });
  });
export type IslandLayout = z.infer<typeof IslandLayoutSchema>;

export function parseIslandLayout(data: unknown): IslandLayout {
  return IslandLayoutSchema.parse(data);
}
