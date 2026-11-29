-- End-to-end Luau runtime verification for Paw Street Tower (Shared Engine)
-- Shim Roblox-style `script.Parent` module loading for standalone `luau` CLI execution!

local modules: { [string]: any } = {}
local baseDir = "roblox/src/shared/"

local function makeShim(name: string)
	local env = setmetatable({}, { __index = _G })
	env.script = {
		Parent = setmetatable({}, {
			__index = function(_, key: string)
				return key
			end,
		}),
	}
	env.require = function(modName: string)
		return modules[modName]
	end
	return env
end

-- Helper to load a .luau file via stdin/loadstring in Luau CLI (using bundled loader in test runner)
local function loadModule(name: string, src: string)
	local fn, err = loadstring(src, name .. ".luau")
	assert(fn, "Compile error in " .. name .. ": " .. tostring(err))
	setfenv(fn, makeShim(name))
	modules[name] = fn()
end

-- Expect runner to prepend `local _SOURCES = { ... }` before running tests!
loadModule("Catalog", _SOURCES.Catalog)
loadModule("Market", _SOURCES.Market)
loadModule("Layout", _SOURCES.Layout)
loadModule("SimEngine", _SOURCES.SimEngine)

local Catalog = modules.Catalog
local Market = modules.Market
local Layout = modules.Layout
local SimEngine = modules.SimEngine

-- 1. Catalog integrity checks
assert(Catalog.MAX_FLOORS == 20, "MAX_FLOORS should be 20")
assert(#Catalog.RESOURCE_LIST == 16, "Expected 16 resources")
assert(#Catalog.TECH_STAGES == 5, "Expected 5 tech stages")
assert(#Catalog.UPGRADES == 8, "Expected 8 upgrades")
assert(Catalog.getNextFloorCost(1) == 1400, "Floor 2 cost mismatch")
assert(Catalog.getNextFloorCost(19) == 475000, "Floor 20 cost mismatch")
assert(Catalog.getSlotMeta("F20_R6").label == "2006", "Room 2006 label mismatch")
assert(Catalog.getSlotMeta("Y12").label == "LOT 12", "LOT 12 label mismatch")

-- 2. Layout & cross-floor Elevator waypoints
local wp = Layout.buildCourierWaypoints("Y1", "F20_R6")
assert(#wp >= 8, "Expected multi-floor elevator courier waypoints")
assert(wp[#wp].y == 19 * Layout.FLOOR_HEIGHT, "Expected Floor 20 height on final waypoint")

-- 3. Market & Quick Start simulation test
local mkt = Market.createInitialMarket()
assert(mkt.ORE.price > 0 and #mkt.ORE.history == 45, "Market init failed")

local state = SimEngine.createInitialState({ quickStart = true })
assert(#state.nodes == 4, "Quick start should build 4 starter nodes")
assert(#state.edges == 3, "Quick start should wire 3 starter courier routes")

-- Run 200 seconds of live simulation (1000 ticks @ 0.2s)
local shock = Market.rollShock(nil)
for i = 1, 1000 do
	Market.step(mkt, nil, 0.2, i % 5 == 0)
	SimEngine.stepTower(state, mkt, nil, shock, 25, 0.2)
	-- Accept any offered Alloy contracts!
	for _, c in ipairs(state.contracts) do
		if not c.accepted and c.resource == "ALLOY" then
			SimEngine.acceptContract(state, c.id)
		end
	end
end

assert(state.cash > 1200, "Expected starter pipeline to profit! Cash=" .. tostring(state.cash))
assert(state.stats.contractsCompleted >= 1, "Expected at least 1 completed contract")

-- 4. Test full progression: all 5 Tech Stages, West Yard, Catbox Storage, Floor 2..20, Quant T1 & Oracle T2!
state.cash = 5000000
for _, tech in ipairs(Catalog.TECH_STAGES) do
	local ok, msg = SimEngine.unlockTechStage(state, tech.id)
	assert(ok, "Failed tech unlock " .. tech.id .. ": " .. msg)
end
local okY, msgY = SimEngine.buyYardExpansion(state)
assert(okY and state.yardExpansions == 2, "West Yard failed: " .. msgY)

for f = 2, 20 do
	local okF, msgF = SimEngine.buyNewFloor(state)
	assert(okF and state.floorsUnlocked == f, "Floor " .. tostring(f) .. " failed: " .. msgF)
end
assert(state.floorsUnlocked == 20, "Should reach 20 floors!")

-- Test Catbox Storage + Warehouse Resource picker
local okW = SimEngine.buildNodeInSlot(state, "WAREHOUSE", "F2_R1")
assert(okW, "Warehouse build failed")
local whNode = state.nodes[#state.nodes]
local okSet = SimEngine.setWarehouseResource(state, whNode.id, "COMPUTER")
assert(okSet and whNode.storedResource == "COMPUTER", "Warehouse resource switch failed")

-- Test Quant AI (T1) -> Oracle AI Core (T2)
local okQ = SimEngine.buildNodeInSlot(state, "AI_QUANT_DESK", "F3_R1")
assert(okQ, "Quant AI build failed")
local qNode = state.nodes[#state.nodes]
qNode.inventory.COMPUTER = 5
SimEngine.setAllTradingDesksAi(state, true)
for i = 1, 10 do
	SimEngine.stepTower(state, mkt, nil, shock, 20, 0.2)
end
assert(state.activeAiTier == 1, "Expected activeAiTier == 1, got " .. tostring(state.activeAiTier))

local okO = SimEngine.buildNodeInSlot(state, "AI_ORACLE_CORE", "F4_R1")
assert(okO, "Oracle AI build failed")
local oNode = state.nodes[#state.nodes]
oNode.inventory.AI_CORE = 5
for i = 1, 10 do
	SimEngine.stepTower(state, mkt, nil, shock, 15, 0.2)
end
assert(state.activeAiTier == 2, "Expected activeAiTier == 2, got " .. tostring(state.activeAiTier))

-- Check AI dynamically set maxBuyPrice / minSellPrice
local oreNode = state.nodes[1]
assert(oreNode.rules.aiManaged == true and oreNode.rules.maxBuyPrice ~= nil, "AI should manage maxBuyPrice")

-- 5. Test Cloud Save Serialize -> Deserialize & Snapshot
local saved = SimEngine.serializeForSave(state)
local restored = SimEngine.deserializeSave(saved)
assert(restored.floorsUnlocked == 20, "Restored floors mismatch")
assert(#restored.nodes == #state.nodes, "Restored nodes count mismatch")
local snap = SimEngine.makeSnapshot(restored, 1)
assert(snap.floorsUnlocked == 20 and snap.totalCats >= 7, "Snapshot invalid")

print(string.format(
	"ALL LUAU TESTS PASSED! Floors=%d/20 | Yard=%dx | Nodes=%d | Edges=%d | AI=T%d | Orders=%d | Cash=%s",
	state.floorsUnlocked,
	state.yardExpansions,
	#state.nodes,
	#state.edges,
	state.activeAiTier,
	state.stats.contractsCompleted,
	Catalog.formatMoney(state.cash)
))
