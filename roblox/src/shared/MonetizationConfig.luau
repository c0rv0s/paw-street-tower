--!strict
-- Paw Street Tower — Roblox Monetization & Retention Config (Gamepasses, Dev Products & 7-Day Daily Streak)
--
-- HOW TO GO LIVE (2 minutes on https://create.roblox.com/):
--   1. Open your published experience -> Monetization -> Passes -> Create the 4 Passes below
--      and paste each Pass ID into `id = ...` below!
--   2. Open Monetization -> Developer Products -> Create the 4 Products below
--      and paste each Product ID into `id = ...` below!
--   3. Rebuild PawStreetTower.rbxlx (`node roblox/build-rbxlx.mjs`) and Publish to Roblox!
--
-- TIP: While `id = 0` inside Roblox Studio, clicking Buy in the Shop lets you preview every
--      perk & Server Bull Market instantly in Studio Test Mode!

local MonetizationConfig = {}

export type GamepassDef = {
	key: string,
	id: number,
	name: string,
	robux: number,
	icon: string,
	colorHex: string,
	description: string,
}

export type DevProductDef = {
	key: string,
	id: number,
	name: string,
	robux: number,
	icon: string,
	colorHex: string,
	description: string,
	cashGrant: number?,
	bullMarketSec: number?,
}

-- =========================================================================
-- 1. PERMANENT GAMEPASSES (One-time purchases — highest tycoon conversion!)
-- =========================================================================
MonetizationConfig.GAMEPASSES = {
	{
		key = "DOUBLE_PROFIT",
		id = 0, -- Paste your Creator Hub Pass ID here!
		name = "2x Profit Boost",
		robux = 299,
		icon = "💰",
		colorHex = "#10b981",
		description = "Permanently 2x ALL Trading Desk sales & Client Contract payouts!",
	},
	{
		key = "TURBO_COURIERS",
		id = 0, -- Paste your Creator Hub Pass ID here!
		name = "Turbo Couriers",
		robux = 199,
		icon = "⚡",
		colorHex = "#0ea5e9",
		description = "Permanently 2x Courier Route capacity & 1.8x faster cat sprint speed!",
	},
	{
		key = "VIP_CEO",
		id = 0, -- Paste your Creator Hub Pass ID here!
		name = "VIP CEO Club",
		robux = 399,
		icon = "👑",
		colorHex = "#f59e0b",
		description = "Golden VIP tower sign, +25% contract bonuses & instant Quant AI T1 research!",
	},
	{
		key = "GOLDEN_CATS",
		id = 0, -- Paste your Creator Hub Pass ID here!
		name = "Golden Cat Staff",
		robux = 149,
		icon = "✨",
		colorHex = "#eab308",
		description = "Dress your entire skyscraper's cat staff in shimmering Golden Executive coats!",
	},
} :: { GamepassDef }

-- =========================================================================
-- 2. REPEATABLE DEVELOPER PRODUCTS (Cash packs + Server-Wide Bull Market!)
-- =========================================================================
MonetizationConfig.DEV_PRODUCTS = {
	{
		key = "SERVER_BULL_MARKET",
		id = 0, -- Paste your Creator Hub Developer Product ID here!
		name = "Server Bull Market (2m)",
		robux = 99,
		icon = "🚀",
		colorHex = "#ec4899",
		description = "Launch +50% ALL SELL PRICES for EVERY player in the server for 2 minutes!",
		bullMarketSec = 120,
	},
	{
		key = "CASH_STARTER",
		id = 0, -- Paste your Creator Hub Developer Product ID here!
		name = "+$2,500 Cash Pack",
		robux = 49,
		icon = "💵",
		colorHex = "#22c55e",
		description = "Instant $2,500 treasury boost to expand rooms & unlock Floor 2 fast!",
		cashGrant = 2500,
	},
	{
		key = "CASH_TYCOON",
		id = 0, -- Paste your Creator Hub Developer Product ID here!
		name = "+$15,000 Tycoon Vault",
		robux = 149,
		icon = "🏦",
		colorHex = "#06b6d4",
		description = "Instant $15,000 treasury injection for mid-game research & new floors!",
		cashGrant = 15000,
	},
	{
		key = "CASH_MEGA",
		id = 0, -- Paste your Creator Hub Developer Product ID here!
		name = "+$75,000 Megacorp Grant",
		robux = 399,
		icon = "💎",
		colorHex = "#8b5cf6",
		description = "Massive $75,000 capital surge toward 20 floors & the Rooftop Pool Deck!",
		cashGrant = 75000,
	},
} :: { DevProductDef }

-- =========================================================================
-- 3. 7-DAY DAILY LOGIN STREAK REWARDS (Boosts Roblox algorithm retention!)
-- =========================================================================
MonetizationConfig.DAILY_REWARDS = {
	{ day = 1, cash = 400, label = "$400" },
	{ day = 2, cash = 900, label = "$900" },
	{ day = 3, cash = 1800, label = "$1.8K" },
	{ day = 4, cash = 3500, label = "$3.5K" },
	{ day = 5, cash = 7500, label = "$7.5K" },
	{ day = 6, cash = 15000, label = "$15K" },
	{ day = 7, cash = 35000, label = "$35K!" },
}

-- 20h cooldown so daily returning players never get blocked by clock drift; 48h grace before streak resets
MonetizationConfig.DAILY_COOLDOWN_SEC = 20 * 3600
MonetizationConfig.DAILY_STREAK_RESET_SEC = 48 * 3600

MonetizationConfig.GAMEPASS_BY_KEY = {} :: { [string]: GamepassDef }
MonetizationConfig.GAMEPASS_BY_ID = {} :: { [number]: GamepassDef }
for _, gp in ipairs(MonetizationConfig.GAMEPASSES) do
	MonetizationConfig.GAMEPASS_BY_KEY[gp.key] = gp
	if gp.id > 0 then
		MonetizationConfig.GAMEPASS_BY_ID[gp.id] = gp
	end
end

MonetizationConfig.PRODUCT_BY_KEY = {} :: { [string]: DevProductDef }
MonetizationConfig.PRODUCT_BY_ID = {} :: { [number]: DevProductDef }
for _, prod in ipairs(MonetizationConfig.DEV_PRODUCTS) do
	MonetizationConfig.PRODUCT_BY_KEY[prod.key] = prod
	if prod.id > 0 then
		MonetizationConfig.PRODUCT_BY_ID[prod.id] = prod
	end
end

-- Computes whether a player can claim their Daily Reward right now, which day (1..7), and remaining cooldown
function MonetizationConfig.getDailyStatus(dailyState: any, nowUnix: number): {
	canClaim: boolean,
	nextDay: number,
	rewardCash: number,
	cooldownSec: number,
	streak: number,
}
	local lastClaim = if type(dailyState) == "table" then (tonumber(dailyState.lastClaimUnix) or 0) else 0
	local streak = if type(dailyState) == "table" then (tonumber(dailyState.streak) or 0) else 0

	if lastClaim <= 0 then
		local r1 = MonetizationConfig.DAILY_REWARDS[1]
		return {
			canClaim = true,
			nextDay = 1,
			rewardCash = r1.cash,
			cooldownSec = 0,
			streak = 0,
		}
	end

	local elapsed = math.max(0, nowUnix - lastClaim)
	if elapsed < MonetizationConfig.DAILY_COOLDOWN_SEC then
		local curDay = math.clamp(streak, 1, 7)
		local nextD = (curDay % 7) + 1
		return {
			canClaim = false,
			nextDay = nextD,
			rewardCash = MonetizationConfig.DAILY_REWARDS[nextD].cash,
			cooldownSec = math.ceil(MonetizationConfig.DAILY_COOLDOWN_SEC - elapsed),
			streak = curDay,
		}
	end

	local nextDay = if elapsed > MonetizationConfig.DAILY_STREAK_RESET_SEC then 1 else (streak % 7) + 1
	return {
		canClaim = true,
		nextDay = nextDay,
		rewardCash = MonetizationConfig.DAILY_REWARDS[nextDay].cash,
		cooldownSec = 0,
		streak = if elapsed > MonetizationConfig.DAILY_STREAK_RESET_SEC then 0 else streak,
	}
end

return MonetizationConfig
