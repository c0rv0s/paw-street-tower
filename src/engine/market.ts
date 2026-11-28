import { MarketCommodityState, MarketShock, ResourceDef, ResourceId } from './types';

export interface ShockTemplate {
  title: string;
  description: string;
  resource: ResourceId;
  priceMultiplier: number;
  durationSec: number;
}

export function createInitialMarket(
  resources: Record<ResourceId, ResourceDef>
): Record<ResourceId, MarketCommodityState> {
  const market = {} as Record<ResourceId, MarketCommodityState>;
  for (const def of Object.values(resources)) {
    const history: number[] = [];
    let p = def.basePrice;
    for (let i = 0; i < 45; i++) {
      p = Math.max(
        def.minPrice,
        Math.min(def.maxPrice, p + (Math.random() - 0.5) * def.volatility * 0.6)
      );
      history.push(Number(p.toFixed(2)));
    }
    market[def.id] = {
      id: def.id,
      price: Number(def.basePrice.toFixed(2)),
      history,
      demandPressure: 0,
      trend: 0,
    };
  }
  return market;
}

/**
 * Player buys/sells directly move the market price (elasticity),
 * preventing infinite brain-dead scaling of a single commodity.
 */
export function applyMarketTradeImpact(
  market: Record<ResourceId, MarketCommodityState>,
  resources: Record<ResourceId, ResourceDef>,
  resourceId: ResourceId,
  signedQty: number // +qty = player bought (price rises), -qty = player sold (price falls)
) {
  const m = market[resourceId];
  const def = resources[resourceId];
  if (!m || !def) return;
  m.demandPressure += signedQty * def.elasticity;
  // Clamp pressure so it stays playable
  m.demandPressure = Math.max(-def.basePrice * 0.65, Math.min(def.basePrice * 0.95, m.demandPressure));
}

export function stepMarket(
  market: Record<ResourceId, MarketCommodityState>,
  resources: Record<ResourceId, ResourceDef>,
  activeShock: MarketShock | null,
  dtSec: number,
  recordHistory: boolean
) {
  for (const def of Object.values(resources)) {
    const m = market[def.id];
    const shockTarget =
      activeShock && activeShock.resource === def.id
        ? def.basePrice * activeShock.priceMultiplier
        : def.basePrice;

    // Mean reversion toward (shockTarget + demandPressure)
    const targetPrice = shockTarget + m.demandPressure;
    const reversionRate = 0.22; // pulls toward target smoothly
    const drift = (targetPrice - m.price) * reversionRate * dtSec;

    // Cyclical wave + stochastic jitter
    const noise = (Math.random() - 0.5) * 2 * def.volatility * Math.sqrt(dtSec);

    const prevPrice = m.price;
    const nextPrice = Math.max(
      def.minPrice,
      Math.min(def.maxPrice, m.price + drift + noise)
    );

    m.price = Number(nextPrice.toFixed(2));
    m.trend = m.price - prevPrice;

    // Decay player demand pressure back toward 0 over time
    m.demandPressure *= Math.pow(0.88, dtSec);
    if (Math.abs(m.demandPressure) < 0.005) m.demandPressure = 0;

    if (recordHistory) {
      m.history.push(m.price);
      if (m.history.length > 60) {
        m.history.shift();
      }
    }
  }
}
