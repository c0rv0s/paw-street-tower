--!strict
-- Paw Street Tower — Shared Live Commodity Market & Shock Engine

local Catalog = require(script.Parent.Catalog)

local Market = {}

local function round2(n: number): number
	return math.floor(n * 100 + 0.5) / 100
end

function Market.createInitialMarket(): { [string]: any }
	local market = {}
	for _, resId in ipairs(Catalog.RESOURCE_LIST) do
		local def = Catalog.RESOURCES[resId]
		local history = {}
		local p = def.basePrice
		for _ = 1, 45 do
			p = math.clamp(p + (math.random() - 0.5) * def.volatility * 0.6, def.minPrice, def.maxPrice)
			table.insert(history, round2(p))
		end
		market[resId] = {
			id = resId,
			price = round2(def.basePrice),
			history = history,
			demandPressure = 0,
			trend = 0,
		}
	end
	return market
end

function Market.rollShock(unlockedTechs: { [string]: boolean }?): any
	local eligible = {}
	for _, tpl in ipairs(Catalog.SHOCK_TEMPLATES) do
		local resDef = Catalog.RESOURCES[tpl.resource]
		local ok = true
		if resDef and resDef.requiredTech and unlockedTechs then
			ok = unlockedTechs[resDef.requiredTech] == true
		end
		if ok then
			table.insert(eligible, tpl)
		end
	end
	if #eligible == 0 then
		eligible = { Catalog.SHOCK_TEMPLATES[1], Catalog.SHOCK_TEMPLATES[2], Catalog.SHOCK_TEMPLATES[3] }
	end
	local pick = eligible[math.random(1, #eligible)]
	return {
		title = pick.title,
		description = pick.description,
		resource = pick.resource,
		priceMultiplier = pick.priceMultiplier,
		remainingSec = pick.durationSec,
		totalSec = pick.durationSec,
	}
end

function Market.applyTradeImpact(market: { [string]: any }, resourceId: string, signedQty: number)
	local m = market[resourceId]
	local def = Catalog.RESOURCES[resourceId]
	if not m or not def then
		return
	end
	m.demandPressure += signedQty * def.elasticity
	m.demandPressure = math.clamp(m.demandPressure, -def.basePrice * 0.65, def.basePrice * 0.95)
end

function Market.step(
	market: { [string]: any },
	activeShock: any?,
	dtSec: number,
	recordHistory: boolean,
	bullMarketMult: number?
)
	local globalMult = if bullMarketMult and bullMarketMult > 1 then bullMarketMult else 1.0
	for _, resId in ipairs(Catalog.RESOURCE_LIST) do
		local def = Catalog.RESOURCES[resId]
		local m = market[resId]
		if m and def then
			local shockTarget = def.basePrice
			if activeShock and activeShock.resource == resId then
				shockTarget = def.basePrice * activeShock.priceMultiplier
			end
			shockTarget = shockTarget * globalMult

			local targetPrice = shockTarget + m.demandPressure
			local reversionRate = if globalMult > 1 then 0.55 else 0.22
			local drift = (targetPrice - m.price) * reversionRate * dtSec
			local noise = (math.random() - 0.5) * 2 * def.volatility * math.sqrt(dtSec)

			local prevPrice = m.price
			local nextPrice = math.clamp(m.price + drift + noise, def.minPrice, def.maxPrice * globalMult)
			m.price = round2(nextPrice)
			m.trend = round2(m.price - prevPrice)

			m.demandPressure = m.demandPressure * (0.88 ^ dtSec)
			if math.abs(m.demandPressure) < 0.005 then
				m.demandPressure = 0
			end

			if recordHistory then
				table.insert(m.history, m.price)
				if #m.history > 60 then
					table.remove(m.history, 1)
				end
			end
		end
	end
end

return Market
