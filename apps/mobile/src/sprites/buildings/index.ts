export { WispCollectorSprite } from './WispCollectorSprite';
export { CondenserSprite } from './CondenserSprite';
export { DwellingSprite } from './DwellingSprite';
export { StorageSprite } from './StorageSprite';
export { WorkshopSprite } from './WorkshopSprite';
export { OreCollectorSprite } from './OreCollectorSprite';
export { SmelterSprite } from './SmelterSprite';
export { CottonFieldSprite } from './CottonFieldSprite';
export { LoomSprite } from './LoomSprite';
export { AirshipDockSprite } from './AirshipDockSprite';
export { FarmSprite } from './FarmSprite';
export { ObservatorySprite } from './ObservatorySprite';
export { TradingPostSprite } from './TradingPostSprite';
export { EmptyTileSprite } from './EmptyTileSprite';

import { BuildingType } from '../../types';
import { WispCollectorSprite } from './WispCollectorSprite';
import { CondenserSprite } from './CondenserSprite';
import { DwellingSprite } from './DwellingSprite';
import { StorageSprite } from './StorageSprite';
import { WorkshopSprite } from './WorkshopSprite';
import { OreCollectorSprite } from './OreCollectorSprite';
import { SmelterSprite } from './SmelterSprite';
import { CottonFieldSprite } from './CottonFieldSprite';
import { LoomSprite } from './LoomSprite';
import { AirshipDockSprite } from './AirshipDockSprite';
import { FarmSprite } from './FarmSprite';
import { ObservatorySprite } from './ObservatorySprite';
import { TradingPostSprite } from './TradingPostSprite';

export const BUILDING_SPRITES: Record<BuildingType, React.FC<any>> = {
  wispCollector: WispCollectorSprite,
  condenser: CondenserSprite,
  dwelling: DwellingSprite,
  storage: StorageSprite,
  workshop: WorkshopSprite,
  oreCollector: OreCollectorSprite,
  smelter: SmelterSprite,
  cottonField: CottonFieldSprite,
  loom: LoomSprite,
  airshipDock: AirshipDockSprite,
  farm: FarmSprite,
  observatory: ObservatorySprite,
  tradingPost: TradingPostSprite,
};
