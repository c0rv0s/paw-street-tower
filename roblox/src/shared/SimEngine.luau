--!strict
-- Paw Street Tower — Server-Authoritative Supply-Chain & Arbitrage Simulation Engine (Luau)

local Catalog = require(script.Parent.Catalog)
local Market = require(script.Parent.Market)
local MonetizationConfig = require(script.Parent.MonetizationConfig)

local SimEngine = {}

SimEngine.SIM_VERSION = 1

local function round2(n: number): number
	return math.floor(n * 100 + 0.5) / 100
end

local function listHas(list: { string }, item: string): boolean
	for _, v in ipairs(list) do
		if v == item then
			return true
		end
	end
	return false
end

function SimEngine.hasTech(state: any, techId: string?): boolean
	if not techId then
		return true
	end
	return listHas(state.unlockedTechs, techId)
end

function SimEngine.hasUpgrade(state: any, upgradeId: string): boolean
	return listHas(state.upgrades, upgradeId)
end

function SimEngine.hasPass(state: any, passKey: string): boolean
	return type(state.ownedPasses) == "table" and state.ownedPasses[passKey] == true
end

function SimEngine.isResourceUnlocked(state: any, resId: string): boolean
	local def = Catalog.RESOURCES[resId]
	return def ~= nil and SimEngine.hasTech(state, def.requiredTech)
end

function SimEngine.isBlueprintUnlocked(state: any, bpId: string): boolean
	local bp = Catalog.BLUEPRINTS[bpId]
	return bp ~= nil and SimEngine.hasTech(state, bp.requiredTech)
end

function SimEngine.getNextAvailableTech(state: any): any
	for _, tech in ipairs(Catalog.TECH_STAGES) do
		if not SimEngine.hasTech(state, tech.id) then
			if not tech.requires or SimEngine.hasTech(state, tech.requires) then
				return tech
			end
		end
	end
	return nil
end

function SimEngine.getSlotUnlockCost(slotId: string, state: any): number
	local meta = Catalog.getSlotMeta(slotId)
	if not meta then
		return 200
	end
	if meta.zone == "OUTDOOR" then
		local yardCount = 0
		for _, s in ipairs(state.unlockedSlots) do
			if string.sub(s, 1, 1) == "Y" then
				yardCount += 1
			end
		end
		return math.floor(140 * (1.42 ^ math.max(0, yardCount - 2)) + 0.5)
	end
	local prefix = "F" .. tostring(meta.floor) .. "_R"
	local roomCount = 0
	for _, s in ipairs(state.unlockedSlots) do
		if string.sub(s, 1, #prefix) == prefix then
			roomCount += 1
		end
	end
	local floorBase = if meta.floor == 1
		then 180
		else math.floor(300 * (1.22 ^ math.min(meta.floor - 1, 19)) + 0.5)
	return math.floor(floorBase * (1.38 ^ math.max(0, roomCount - 1)) + 0.5)
end

function SimEngine.defaultRules(): any
	return {
		enabled = true,
		maxBuyPrice = nil,
		minSellPrice = nil,
		minMargin = nil,
		contractPriority = true,
		overclock = 1.0,
		aiManaged = false,
	}
end

function SimEngine.getNodeOutputResource(node: any): string?
	local bp = Catalog.BLUEPRINTS[node.blueprintId]
	if not bp then
		return nil
	end
	if bp.kind == "WAREHOUSE" then
		return node.storedResource
	end
	if bp.kind == "IMPORTER" or bp.kind == "GENERATOR" then
		return bp.resource
	end
	if bp.kind == "PROCESSOR" and bp.recipe then
		return bp.recipe.output
	end
	return nil
end

function SimEngine.getNodeInputResources(node: any): { string }
	local bp = Catalog.BLUEPRINTS[node.blueprintId]
	if not bp then
		return {}
	end
	if bp.kind == "WAREHOUSE" then
		return if node.storedResource then { node.storedResource } else {}
	end
	if (bp.kind == "SELLER" or bp.kind == "AI_HUB") and bp.resource then
		return { bp.resource }
	end
	if bp.kind == "PROCESSOR" and bp.recipe then
		local out = {}
		for resId in pairs(bp.recipe.inputs) do
			table.insert(out, resId)
		end
		return out
	end
	return {}
end

function SimEngine.syncAutoRoutes(state: any)
	local hasBulk = SimEngine.hasUpgrade(state, "BULK_FREIGHT")
	local turboMult = if SimEngine.hasPass(state, "TURBO_COURIERS") then 2 else 1
	local existingByKey: { [string]: any } = {}
	for _, e in ipairs(state.edges) do
		local key = e.fromId .. "|" .. e.toId .. "|" .. e.resource
		existingByKey[key] = e
	end

	local nextEdges = {}
	local seen: { [string]: boolean } = {}
	local nextNum = state.nextEdgeNum or (#state.edges + 1)

	for _, fromNode in ipairs(state.nodes) do
		local fromBp = Catalog.BLUEPRINTS[fromNode.blueprintId]
		local outRes = SimEngine.getNodeOutputResource(fromNode)
		if fromBp and outRes then
			for _, toNode in ipairs(state.nodes) do
				if fromNode.id ~= toNode.id then
					local toBp = Catalog.BLUEPRINTS[toNode.blueprintId]
					if toBp then
						-- Never create warehouse-to-warehouse loops
						if not (fromBp.kind == "WAREHOUSE" and toBp.kind == "WAREHOUSE") then
							local inputs = SimEngine.getNodeInputResources(toNode)
							if listHas(inputs, outRes) then
								local key = fromNode.id .. "|" .. toNode.id .. "|" .. outRes
								if not seen[key] then
									seen[key] = true
									local prev = existingByKey[key]
									if prev then
										prev.capacityPerSec = Catalog.getEdgeCapacity(prev.level, hasBulk) * turboMult
										table.insert(nextEdges, prev)
									else
										local id = "E" .. tostring(nextNum)
										nextNum += 1
										local defaultPrio = 2
										if toBp.kind == "AI_HUB" then
											defaultPrio = 3
										end
										table.insert(nextEdges, {
											id = id,
											fromId = fromNode.id,
											toId = toNode.id,
											resource = outRes,
											capacityPerSec = Catalog.getEdgeCapacity(1, hasBulk) * turboMult,
											level = 1,
											priority = defaultPrio,
											currentFlowPerSec = 0,
											congested = false,
										})
									end
								end
							end
						end
					end
				end
			end
		end
	end

	state.edges = nextEdges
	state.nextEdgeNum = nextNum
	state.structureRev = (state.structureRev or 0) + 1
end

function SimEngine.computeProcessorUnitMargin(node: any, state: any, market: { [string]: any }): number
	local bp = Catalog.BLUEPRINTS[node.blueprintId]
	if not bp or not bp.recipe then
		return 0
	end
	local inputCost = 0
	for resId, qty in pairs(bp.recipe.inputs) do
		local m = market[resId]
		inputCost += (if m then m.price else 0) * qty
	end
	local outM = market[bp.recipe.output]
	local outVal = (if outM then outM.price else 0) * bp.recipe.outputQty
	local oc = math.clamp(node.rules.overclock or 1, 1, 2)
	local wingSpeed = if SimEngine.hasUpgrade(state, "OFFICE_WING_2") then 1.15 else 1.0
	local speedMult = (1 + (node.level - 1) * 0.45) * oc * wingSpeed
	local leanMult = (if SimEngine.hasUpgrade(state, "LEAN_OPS") then 0.72 else 1.0)
		* (if SimEngine.hasUpgrade(state, "OFFICE_WING_1") then 0.9 else 1.0)
	local overhead = bp.recipe.operatingCostPerSec
		* (1 + (node.level - 1) * 0.25)
		* oc
		* oc
		* leanMult
		* (bp.recipe.cycleSeconds / speedMult)
	return round2(outVal - inputCost - overhead)
end

local function spawnContract(state: any, market: { [string]: any }): any?
	-- Collect craftable / unlocked tradable resources
	local candidates = {}
	for _, resId in ipairs(Catalog.RESOURCE_LIST) do
		local def = Catalog.RESOURCES[resId]
		if def and def.tier >= 1 and SimEngine.isResourceUnlocked(state, resId) then
			table.insert(candidates, resId)
		end
	end
	if #candidates == 0 then
		candidates = { "ALLOY" }
	end

	-- Prefer resources the player already produces/sells (70% chance) so contracts stay engaging
	local playerOwned = {}
	for _, n in ipairs(state.nodes) do
		local outR = SimEngine.getNodeOutputResource(n)
		if outR and Catalog.RESOURCES[outR] and Catalog.RESOURCES[outR].tier >= 1 then
			table.insert(playerOwned, outR)
		end
	end
	local resId: string
	if #playerOwned > 0 and math.random() < 0.72 then
		resId = playerOwned[math.random(1, #playerOwned)]
	else
		resId = candidates[math.random(1, #candidates)]
	end

	local def = Catalog.RESOURCES[resId]
	local m = market[resId]
	local livePrice = if m then m.price else def.basePrice
	local hasBrokers = SimEngine.hasUpgrade(state, "CONTRACT_DESK")

	local qtyBase = if def.tier <= 1 then 16 elseif def.tier == 2 then 12 elseif def.tier == 3 then 8 else 5
	local qty = math.max(3, math.floor(qtyBase * (0.75 + math.random() * 0.65) + 0.5))
	local pricePerUnit = round2(livePrice * (1.16 + math.random() * 0.16))
	local bonusBase = qty * livePrice * 0.28
	local bonusCash = math.floor((if hasBrokers then bonusBase * 1.25 else bonusBase) + 0.5)
	local penaltyCash = math.floor(qty * livePrice * 0.24 + 0.5)
	local baseSec = 115 + def.tier * 20
	local totalSec = math.floor((if hasBrokers then baseSec * 1.2 else baseSec) + 0.5)

	local cNum = state.nextContractNum or 1
	state.nextContractNum = cNum + 1
	local clientName = Catalog.CONTRACT_CLIENTS[math.random(1, #Catalog.CONTRACT_CLIENTS)]

	return {
		id = "C" .. tostring(cNum),
		client = clientName,
		resource = resId,
		requiredQty = qty,
		deliveredQty = 0,
		pricePerUnit = pricePerUnit,
		bonusCash = bonusCash,
		penaltyCash = penaltyCash,
		remainingSec = totalSec,
		totalSec = totalSec,
		accepted = false,
	}
end

local function pushLog(state: any, msg: string)
	table.insert(state.logs, 1, msg)
	while #state.logs > 25 do
		table.remove(state.logs)
	end
end

-- Demand-, Storage-, and Contract-Aware Predictive AI Autopilot (Quant T1 + Oracle T2)
local function runPredictiveAiAutopilot(
	state: any,
	market: { [string]: any },
	activeShock: any?,
	upcomingShock: any?,
	nextShockInSec: number
)
	local aiTier = state.activeAiTier or 0
	if aiTier == 0 then
		return
	end

	-- 1. Trace accepted client contracts recursively through recipes!
	local recipeByOut: { [string]: any } = {}
	for _, bp in pairs(Catalog.BLUEPRINTS) do
		if bp.kind == "PROCESSOR" and bp.recipe then
			recipeByOut[bp.recipe.output] = bp.recipe
		end
	end

	local contractDemand: { [string]: number } = {}
	local contractUrgency: { [string]: number } = {}

	local function addContractNeed(resId: string, qty: number, urgency: number, depth: number)
		if qty <= 0 or depth > 6 then
			return
		end
		contractDemand[resId] = (contractDemand[resId] or 0) + qty
		contractUrgency[resId] = math.max(contractUrgency[resId] or 0, urgency)
		local rec = recipeByOut[resId]
		if rec then
			local batches = qty / math.max(1, rec.outputQty)
			for inRes, reqQty in pairs(rec.inputs) do
				addContractNeed(inRes, batches * reqQty, urgency, depth + 1)
			end
		end
	end

	for _, c in ipairs(state.contracts) do
		if c.accepted then
			local rem = math.max(0, c.requiredQty - c.deliveredQty)
			if rem > 0 then
				local urg = math.clamp(1.3 - (c.remainingSec / math.max(1, c.totalSec)), 0.15, 1.0)
				addContractNeed(c.resource, rem, urg, 0)
			end
		end
	end

	-- 2. Scan tower supply, demand, storage fill, and starved downstream consumers
	local wingSpeed = if SimEngine.hasUpgrade(state, "OFFICE_WING_2") then 1.15 else 1.0
	local whStock: { [string]: number } = {}
	local whCap: { [string]: number } = {}
	local demandRate: { [string]: number } = {}
	local supplyRate: { [string]: number } = {}
	local starvedDownstream: { [string]: boolean } = {}
	local aiFuelDemand: { [string]: boolean } = {}

	for _, n in ipairs(state.nodes) do
		local bp = Catalog.BLUEPRINTS[n.blueprintId]
		if bp and n.rules.enabled then
			if bp.kind == "WAREHOUSE" and n.storedResource then
				local r = n.storedResource
				whStock[r] = (whStock[r] or 0) + (n.inventory[r] or 0)
				whCap[r] = (whCap[r] or 0) + Catalog.getNodeStorageCap(n)
			elseif (bp.kind == "IMPORTER" or bp.kind == "GENERATOR") and bp.resource and bp.baseRate then
				local mult = if bp.kind == "GENERATOR" then 0.5 else 0.45
				supplyRate[bp.resource] = (supplyRate[bp.resource] or 0) + bp.baseRate * (1 + (n.level - 1) * mult)
			elseif bp.kind == "PROCESSOR" and bp.recipe then
				local oc = math.clamp(n.rules.overclock or 1, 1, 2)
				local speedMult = (1 + (n.level - 1) * 0.45) * oc * wingSpeed
				local effCycle = bp.recipe.cycleSeconds / speedMult
				supplyRate[bp.recipe.output] = (supplyRate[bp.recipe.output] or 0) + bp.recipe.outputQty / effCycle
				for inRes, req in pairs(bp.recipe.inputs) do
					demandRate[inRes] = (demandRate[inRes] or 0) + req / effCycle
					if (n.inventory[inRes] or 0) < req * 1.25 then
						starvedDownstream[inRes] = true
					end
				end
			elseif bp.kind == "AI_HUB" and bp.resource then
				aiFuelDemand[bp.resource] = true
				demandRate[bp.resource] = (demandRate[bp.resource] or 0) + 1 / math.max(10, bp.aiFuelDurationSec or 22)
				if (n.inventory[bp.resource] or 0) < 1.5 then
					starvedDownstream[bp.resource] = true
				end
			end
		end
	end

	-- 3. Update every AI-managed Importer & Seller
	for _, node in ipairs(state.nodes) do
		if node.rules.aiManaged then
			local bp = Catalog.BLUEPRINTS[node.blueprintId]
			if bp and bp.resource and (bp.kind == "IMPORTER" or bp.kind == "SELLER") then
				local res = bp.resource
				local def = Catalog.RESOURCES[res]
				local m = market[res]
				if def and m then
					local hist = m.history
					local sum = 0
					local cnt = math.min(28, #hist)
					for i = #hist - cnt + 1, #hist do
						sum += hist[i] or def.basePrice
					end
					local avg = if cnt > 0 then sum / cnt else def.basePrice
					local refPrice = avg * 0.65 + def.basePrice * 0.35

					local localStock = node.inventory[res] or 0
					local localCap = Catalog.getNodeStorageCap(node)
					local totalStock = localStock + (whStock[res] or 0)
					local totalCap = math.max(1, localCap + (whCap[res] or 0))
					local fillRatio = math.clamp(totalStock / totalCap, 0, 1)

					local dem = demandRate[res] or 0
					local sup = supplyRate[res] or 0
					local pressure = if dem > 0 then math.clamp(dem / math.max(0.15, sup), 0.25, 2.5) else 0
					local cNeed = contractDemand[res] or 0
					local cUrg = contractUrgency[res] or 0
					local isStarved = starvedDownstream[res] == true
					local isAiFuel = aiFuelDemand[res] == true

					local shockIncoming = aiTier >= 2
						and upcomingShock ~= nil
						and upcomingShock.resource == res
						and nextShockInSec <= 28
					local shockActive = activeShock ~= nil and activeShock.resource == res

					if bp.kind == "IMPORTER" then
						local mult = 1.04
						if fillRatio < 0.2 then
							mult += 0.14
						elseif fillRatio < 0.4 then
							mult += 0.06
						elseif fillRatio > 0.78 then
							mult -= 0.10
						end
						if isStarved then
							mult += 0.14
						end
						if pressure > 1.05 then
							mult += math.min(0.16, (pressure - 1.0) * 0.18)
						end
						if cNeed > 0 then
							mult += 0.12 + cUrg * 0.24
						end
						if shockActive and activeShock then
							if activeShock.priceMultiplier < 1 then
								mult = math.max(mult, 1.38)
							elseif cNeed == 0 and not isStarved then
								mult = math.min(mult, 0.90)
							end
						elseif shockIncoming and upcomingShock then
							if upcomingShock.priceMultiplier > 1 then
								mult = math.max(mult, 1.36)
							elseif cNeed == 0 and not isStarved and fillRatio > 0.25 then
								mult = math.min(mult, 0.86)
							end
						end
						node.rules.maxBuyPrice = round2(math.clamp(refPrice * mult, def.minPrice, def.maxPrice))
					elseif bp.kind == "SELLER" then
						local mult = 0.97
						if fillRatio > 0.82 then
							mult -= 0.12
						elseif fillRatio > 0.65 then
							mult -= 0.05
						elseif fillRatio < 0.25 then
							mult += 0.05
						end
						if isStarved or isAiFuel then
							mult += 0.18
						end
						if shockActive and activeShock then
							if activeShock.priceMultiplier > 1 then
								mult = math.min(mult, 0.85)
							elseif fillRatio < 0.75 then
								mult = math.max(mult, 1.08)
							end
						elseif shockIncoming and upcomingShock then
							if upcomingShock.priceMultiplier > 1 and fillRatio < 0.82 then
								mult = math.max(mult, 1.24)
							elseif upcomingShock.priceMultiplier < 1 then
								mult = math.min(mult, 0.82)
							end
						end
						node.rules.minSellPrice = round2(math.clamp(refPrice * mult, def.minPrice, def.maxPrice))
					end
				end
			end
		end
	end
end

function SimEngine.createInitialState(options: { quickStart: boolean? }?): any
	local quickStart = options and options.quickStart == true
	local state: any = {
		version = SimEngine.SIM_VERSION,
		tick = 0,
		simTimeSec = 0,
		cash = if quickStart then 520 else 960,
		debt = 0,
		netCashPerSec = 0,
		activeAiTier = 0,
		floorsUnlocked = 1,
		yardExpansions = 1,
		unlockedSlots = { "Y1", "Y2", "Y3", "F1_R1", "F1_R2", "F1_R3" },
		unlockedTechs = {},
		upgrades = {},
		nodes = {},
		edges = {},
		contracts = {},
		nextContractInSec = 10,
		nextNodeNum = 1,
		nextEdgeNum = 1,
		nextContractNum = 1,
		structureRev = 1,
		stats = {
			contractsCompleted = 0,
			contractsFailed = 0,
			peakCashPerSec = 0,
			totalRevenue = 0,
			totalExpenses = 0,
		},
		ownedPasses = {},
		daily = {
			lastClaimUnix = 0,
			streak = 0,
		},
		processedReceipts = {},
		logs = {
			"Welcome to Paw Street Tower! Click LOT 01 (+ BUILD) to place an Ore Loading Dock, or press Quick Start!",
		},
	}

	if quickStart then
		SimEngine.applyQuickStart(state)
	end

	return state
end

function SimEngine.applyQuickStart(state: any)
	if #state.nodes > 0 then
		return
	end
	state.cash = 960
	SimEngine.buildNodeInSlot(state, "IMP_ORE", "Y1")
	SimEngine.buildNodeInSlot(state, "IMP_ENERGY", "Y2")
	SimEngine.buildNodeInSlot(state, "PROC_SMELTER", "F1_R1")
	SimEngine.buildNodeInSlot(state, "SELL_ALLOY", "F1_R2")
	-- Seed small starter inventory so cats immediately bustle!
	for _, n in ipairs(state.nodes) do
		if n.blueprintId == "IMP_ORE" then
			n.inventory.ORE = 6
		elseif n.blueprintId == "IMP_ENERGY" then
			n.inventory.ENERGY = 6
		elseif n.blueprintId == "PROC_SMELTER" then
			n.inventory.ORE = 4
			n.inventory.ENERGY = 2
			n.inventory.ALLOY = 1
		elseif n.blueprintId == "SELL_ALLOY" then
			n.inventory.ALLOY = 1
		end
	end
	pushLog(state, "Quick Start Alloy Pipeline built! Watch your cats get to work!")
end

-- === STEP ONE PLAYER'S TOWER AGAINST THE SHARED LIVE MARKET ===
function SimEngine.stepTower(
	state: any,
	market: { [string]: any },
	activeShock: any?,
	upcomingShock: any?,
	nextShockInSec: number,
	dtSec: number
)
	state.tick += 1
	state.simTimeSec += dtSec

	local cashBefore = state.cash
	local wingSpeed = if SimEngine.hasUpgrade(state, "OFFICE_WING_2") then 1.15 else 1.0
	local leanMult = (if SimEngine.hasUpgrade(state, "LEAN_OPS") then 0.72 else 1.0)
		* (if SimEngine.hasUpgrade(state, "OFFICE_WING_1") then 0.9 else 1.0)
	local tradeImpactMult = if SimEngine.hasUpgrade(state, "ALGO_TRADING") then 0.6 else 1.0
	local profitMult = if SimEngine.hasPass(state, "DOUBLE_PROFIT") then 2.0 else 1.0
	local vipContractMult = if SimEngine.hasPass(state, "VIP_CEO") then 1.25 else 1.0

	-- 0. Run Predictive AI Autopilot every 4 ticks
	if state.activeAiTier > 0 and state.tick % 4 == 0 then
		runPredictiveAiAutopilot(state, market, activeShock, upcomingShock, nextShockInSec)
	end

	-- Lookup map for nodes
	local nodeById: { [string]: any } = {}
	for _, n in ipairs(state.nodes) do
		nodeById[n.id] = n
	end

	-- 1. PROPORTIONAL WATER-FILLING COURIER TRANSFERS (priority 3 -> 2 -> 1)
	local grouped: { [string]: { any } } = {}
	for _, e in ipairs(state.edges) do
		e.currentFlowPerSec = 0
		e.congested = false
		local gKey = e.fromId .. "|" .. e.resource
		if not grouped[gKey] then
			grouped[gKey] = {}
		end
		table.insert(grouped[gKey], e)
	end

	local function getDemandWeight(edge: any, toNode: any): number
		local bp = Catalog.BLUEPRINTS[toNode.blueprintId]
		if not bp or not toNode.rules.enabled then
			return 0
		end
		if bp.kind == "PROCESSOR" and bp.recipe then
			local reqQty = bp.recipe.inputs[edge.resource] or 1
			local oc = math.clamp(toNode.rules.overclock or 1, 1, 2)
			local speedMult = (1 + (toNode.level - 1) * 0.45) * oc * wingSpeed
			local effCycle = bp.recipe.cycleSeconds / speedMult
			return math.max(0.05, reqQty / math.max(0.1, effCycle))
		elseif bp.kind == "SELLER" then
			local rate = (bp.baseRate or 1.2) * (1 + (toNode.level - 1) * 0.45) * wingSpeed
			return math.max(0.05, rate)
		elseif bp.kind == "AI_HUB" then
			return 0.6
		elseif bp.kind == "WAREHOUSE" then
			return 0.5
		end
		return 0.5
	end

	for _, group in pairs(grouped) do
		local first = group[1]
		local fromNode = nodeById[first.fromId]
		if fromNode then
			local res = first.resource
			local available = fromNode.inventory[res] or 0
			if available > 0.0001 then
				for prio = 3, 1, -1 do
					if available <= 0.0001 then
						break
					end
					local candidates = {}
					for _, edge in ipairs(group) do
						if (edge.priority or 2) == prio then
							local toNode = nodeById[edge.toId]
							if toNode then
								local toCap = Catalog.getNodeStorageCap(toNode)
								local toCur = toNode.inventory[res] or 0
								local space = math.max(0, toCap - toCur)
								local laneCap = edge.capacityPerSec * dtSec
								local maxRecv = math.min(space, laneCap)
								if maxRecv > 0.0001 then
									table.insert(candidates, {
										edge = edge,
										toNode = toNode,
										maxRecv = maxRecv,
										laneCap = laneCap,
										weight = math.max(0.05, getDemandWeight(edge, toNode)),
										allocated = 0,
									})
								end
							end
						end
					end

					if #candidates > 0 then
						local rem = available
						for _ = 1, 6 do
							if rem <= 0.0001 then
								break
							end
							local wSum = 0
							for _, c in ipairs(candidates) do
								if c.allocated + 0.0001 < c.maxRecv then
									wSum += c.weight
								end
							end
							if wSum <= 0 then
								break
							end
							local distributed = 0
							for _, c in ipairs(candidates) do
								local room = c.maxRecv - c.allocated
								if room > 0.0001 then
									local share = rem * (c.weight / wSum)
									local grant = math.min(room, share)
									c.allocated += grant
									distributed += grant
								end
							end
							rem -= distributed
							if distributed <= 0.00001 then
								break
							end
						end

						for _, c in ipairs(candidates) do
							if c.allocated > 0.0001 then
								available -= c.allocated
								fromNode.inventory[res] = math.max(0, (fromNode.inventory[res] or 0) - c.allocated)
								c.toNode.inventory[res] = (c.toNode.inventory[res] or 0) + c.allocated
								c.edge.currentFlowPerSec = c.allocated / dtSec
								if c.allocated >= c.laneCap * 0.96 and available > 0.5 then
									c.edge.congested = true
								end
							end
						end
					end
				end
			end
		end
	end

	-- 2. AI HUBS (Quant T1 & Oracle T2)
	local highestAiTier = 0
	for _, node in ipairs(state.nodes) do
		local bp = Catalog.BLUEPRINTS[node.blueprintId]
		if bp and bp.kind == "AI_HUB" and bp.resource and bp.aiTier then
			local nodeDelta = 0
			if not node.rules.enabled then
				node.status = "PAUSED"
				node.statusDetail = "Offline"
				node.utilization = 0
			else
				local dur = bp.aiFuelDurationSec or 22
				local fuelLeft = node.aiFuelSec or 0
				local fuelRes = bp.resource
				if fuelLeft <= 0.05 and (node.inventory[fuelRes] or 0) >= 1 then
					node.inventory[fuelRes] = math.max(0, (node.inventory[fuelRes] or 0) - 1)
					fuelLeft += dur
				end
				if fuelLeft > 0 then
					fuelLeft = math.max(0, fuelLeft - dtSec)
					local cost = (bp.operatingCostPerSec or 2) * leanMult * dtSec
					state.cash -= cost
					state.stats.totalExpenses += cost
					nodeDelta -= cost
					if bp.aiTier > highestAiTier then
						highestAiTier = bp.aiTier
					end
					node.status = "OPTIMAL"
					node.statusDetail = string.format(
						"%s (%ds)",
						if bp.aiTier == 2 then "Oracle T2" else "Quant T1",
						math.ceil(fuelLeft)
					)
					node.utilization = 1
				else
					node.status = "STARVED_INPUT"
					node.statusDetail = "Need " .. Catalog.RESOURCES[fuelRes].short
					node.utilization = 0
				end
				node.aiFuelSec = fuelLeft
			end
			node.netCashPerSec = node.netCashPerSec * 0.8 + (nodeDelta / dtSec) * 0.2
		end
	end
	state.activeAiTier = highestAiTier

	-- 3. PROCESS ALL OTHER NODES (IMPORTERS, GENERATORS, PROCESSORS, WAREHOUSES, SELLERS)
	for _, node in ipairs(state.nodes) do
		local bp = Catalog.BLUEPRINTS[node.blueprintId]
		if bp and bp.kind ~= "AI_HUB" then
			local cap = Catalog.getNodeStorageCap(node)
			local nodeDelta = 0
			local instantUtil = 0
			node.lastFlowRate = 0

			if not node.rules.enabled then
				node.status = "PAUSED"
				node.statusDetail = "Paused"
			elseif bp.kind == "IMPORTER" and bp.resource and bp.baseRate then
				local res = bp.resource
				local m = market[res]
				local price = if m then m.price else Catalog.RESOURCES[res].basePrice
				local cur = node.inventory[res] or 0
				local rate = bp.baseRate * (1 + (node.level - 1) * 0.45) * wingSpeed

				if node.rules.maxBuyPrice ~= nil and price > node.rules.maxBuyPrice then
					node.status = "RULE_PAUSED"
					node.statusDetail = string.format("Price $%.2f > $%.2f", price, node.rules.maxBuyPrice)
				elseif cur >= cap - 0.01 then
					node.status = "BLOCKED_OUTPUT"
					node.statusDetail = "Silo Full"
				else
					local want = math.min(rate * dtSec, cap - cur)
					local cost = want * price
					if state.cash <= 0 or state.cash < cost then
						if state.cash > 0.05 then
							local affordable = state.cash / price
							node.inventory[res] = cur + affordable
							state.cash -= affordable * price
							state.stats.totalExpenses += affordable * price
							nodeDelta -= affordable * price
							Market.applyTradeImpact(market, res, affordable * tradeImpactMult)
							instantUtil = affordable / math.max(0.001, rate * dtSec)
							node.lastFlowRate = affordable / dtSec
						end
						node.status = "NO_CASH"
						node.statusDetail = "Low Cash"
					else
						node.inventory[res] = cur + want
						state.cash -= cost
						state.stats.totalExpenses += cost
						nodeDelta -= cost
						Market.applyTradeImpact(market, res, want * tradeImpactMult)
						instantUtil = want / math.max(0.001, rate * dtSec)
						node.lastFlowRate = want / dtSec
						node.status = "OPTIMAL"
						node.statusDetail = string.format("Buying @ $%.2f", price)
					end
				end
			elseif bp.kind == "GENERATOR" and bp.resource and bp.baseRate then
				local res = bp.resource
				local cur = node.inventory[res] or 0
				local rate = bp.baseRate * (1 + (node.level - 1) * 0.5) * wingSpeed
				if cur >= cap - 0.01 then
					node.status = "BLOCKED_OUTPUT"
					node.statusDetail = "Power Full"
				else
					local genQty = math.min(rate * dtSec, cap - cur)
					local opCost = (bp.operatingCostPerSec or 1.6) * (1 + (node.level - 1) * 0.28) * leanMult * dtSec
					state.cash -= opCost
					state.stats.totalExpenses += opCost
					nodeDelta -= opCost
					node.inventory[res] = cur + genQty
					instantUtil = genQty / math.max(0.001, rate * dtSec)
					node.lastFlowRate = genQty / dtSec
					node.status = "OPTIMAL"
					node.statusDetail = string.format("Power %.1f/s", rate)
				end
			elseif bp.kind == "PROCESSOR" and bp.recipe then
				local rec = bp.recipe
				local oc = math.clamp(node.rules.overclock or 1, 1, 2)
				local speedMult = (1 + (node.level - 1) * 0.45) * oc * wingSpeed
				local effCycle = rec.cycleSeconds / speedMult
				local margin = SimEngine.computeProcessorUnitMargin(node, state, market)

				if node.rules.minMargin ~= nil and margin < node.rules.minMargin then
					node.status = "RULE_PAUSED"
					node.statusDetail = string.format("Margin $%.1f < $%.1f", margin, node.rules.minMargin)
				else
					local outCur = node.inventory[rec.output] or 0
					if outCur + rec.outputQty > cap + 0.001 then
						node.status = "BLOCKED_OUTPUT"
						node.statusDetail = Catalog.RESOURCES[rec.output].short .. " Full"
					else
						local missing: string? = nil
						for inRes, reqQty in pairs(rec.inputs) do
							if (node.inventory[inRes] or 0) < reqQty then
								missing = inRes
								break
							end
						end
						if missing then
							node.status = "STARVED_INPUT"
							node.statusDetail = "Need " .. Catalog.RESOURCES[missing].short
						else
							local overhead = rec.operatingCostPerSec
								* (1 + (node.level - 1) * 0.25)
								* oc
								* oc
								* leanMult
								* dtSec
							state.cash -= overhead
							state.stats.totalExpenses += overhead
							nodeDelta -= overhead

							node.progress = (node.progress or 0) + dtSec / effCycle
							instantUtil = 1
							while node.progress >= 1 do
								local canCraft = true
								for inRes, reqQty in pairs(rec.inputs) do
									if (node.inventory[inRes] or 0) < reqQty then
										canCraft = false
										break
									end
								end
								if not canCraft or (node.inventory[rec.output] or 0) + rec.outputQty > cap + 0.001 then
									node.progress = 1
									break
								end
								node.progress -= 1
								for inRes, reqQty in pairs(rec.inputs) do
									node.inventory[inRes] = math.max(0, (node.inventory[inRes] or 0) - reqQty)
								end
								node.inventory[rec.output] = (node.inventory[rec.output] or 0) + rec.outputQty
							end
							node.lastFlowRate = rec.outputQty / effCycle
							node.status = "OPTIMAL"
							node.statusDetail = string.format("Margin %s$%.1f/u", if margin >= 0 then "+" else "", margin)
						end
					end
				end
			elseif bp.kind == "WAREHOUSE" then
				local totalStored = 0
				for _, q in pairs(node.inventory) do
					totalStored += q
				end
				local fee = totalStored * (bp.holdingFeePerUnitSec or 0.014) * leanMult * dtSec
				if fee > 0 then
					state.cash -= fee
					state.stats.totalExpenses += fee
					nodeDelta -= fee
				end
				instantUtil = math.clamp(totalStored / math.max(1, cap), 0, 1)
				if not node.storedResource then
					node.status = "IDLE"
					node.statusDetail = "Pick Resource"
				elseif totalStored > 0.1 then
					node.status = "OPTIMAL"
					node.statusDetail = string.format("%d/%du %s", math.floor(totalStored), cap, Catalog.RESOURCES[node.storedResource].short)
				else
					node.status = "IDLE"
					node.statusDetail = "Empty (" .. Catalog.RESOURCES[node.storedResource].short .. ")"
				end
			elseif bp.kind == "SELLER" and bp.resource and bp.baseRate then
				local res = bp.resource
				local m = market[res]
				local price = if m then m.price else Catalog.RESOURCES[res].basePrice
				local avail = node.inventory[res] or 0
				local rate = bp.baseRate * (1 + (node.level - 1) * 0.45) * wingSpeed
				local capQty = math.min(avail, rate * dtSec)

				if avail < 0.01 then
					node.status = "STARVED_INPUT"
					node.statusDetail = "Need " .. Catalog.RESOURCES[res].short
				else
					local soldQty = 0
					-- Fulfill accepted contracts first!
					if node.rules.contractPriority then
						for _, c in ipairs(state.contracts) do
							if c.accepted and c.resource == res and capQty > 0.001 then
								local rem = c.requiredQty - c.deliveredQty
								if rem > 0 then
									local deliver = math.min(capQty, rem)
									c.deliveredQty += deliver
									node.inventory[res] = math.max(0, (node.inventory[res] or 0) - deliver)
									local rev = deliver * c.pricePerUnit * profitMult
									state.cash += rev
									state.stats.totalRevenue += rev
									nodeDelta += rev
									capQty -= deliver
									soldQty += deliver
								end
							end
						end
					end

					-- Sell remainder on open live market if above minSellPrice
					if capQty > 0.001 then
						if node.rules.minSellPrice ~= nil and price < node.rules.minSellPrice then
							if soldQty <= 0.001 then
								node.status = "RULE_PAUSED"
								node.statusDetail = string.format("Hold $%.2f < $%.2f", price, node.rules.minSellPrice)
							end
						else
							node.inventory[res] = math.max(0, (node.inventory[res] or 0) - capQty)
							local rev = capQty * price * profitMult
							state.cash += rev
							state.stats.totalRevenue += rev
							nodeDelta += rev
							Market.applyTradeImpact(market, res, -capQty * tradeImpactMult)
							soldQty += capQty
						end
					end

					if soldQty > 0.001 then
						instantUtil = soldQty / math.max(0.001, rate * dtSec)
						node.lastFlowRate = soldQty / dtSec
						node.status = "OPTIMAL"
						node.statusDetail = string.format("Selling @ $%.2f", price)
					end
				end
			end

			node.utilization = (node.utilization or 0) * 0.78 + instantUtil * 0.22
			node.netCashPerSec = (node.netCashPerSec or 0) * 0.8 + (nodeDelta / dtSec) * 0.2
		end
	end

	-- 4. DEBT INTEREST
	if state.debt > 0 then
		local interestRate = if SimEngine.hasUpgrade(state, "CREDIT_PRIME") then 0.0015 else 0.003
		local interest = state.debt * interestRate * dtSec
		state.cash -= interest
		state.stats.totalExpenses += interest
	end

	-- 5. CONTRACTS TICK & SPAWN
	local nextContracts = {}
	for _, c in ipairs(state.contracts) do
		c.remainingSec -= dtSec
		if c.accepted and c.deliveredQty >= c.requiredQty - 0.01 then
			local payout = math.floor(c.bonusCash * profitMult * vipContractMult + 0.5)
			state.cash += payout
			state.stats.totalRevenue += payout
			state.stats.contractsCompleted += 1
			pushLog(state, string.format("CONTRACT DONE (%s): +%s!", c.client, Catalog.formatMoney(payout)))
		elseif c.remainingSec <= 0 then
			if c.accepted then
				state.cash -= c.penaltyCash
				state.stats.totalExpenses += c.penaltyCash
				state.stats.contractsFailed += 1
				pushLog(state, string.format("CONTRACT MISSED (%s): -%s", c.client, Catalog.formatMoney(c.penaltyCash)))
			end
		else
			table.insert(nextContracts, c)
		end
	end
	state.contracts = nextContracts

	state.nextContractInSec -= dtSec
	if state.nextContractInSec <= 0 then
		if #state.contracts < 4 then
			local nc = spawnContract(state, market)
			if nc then
				table.insert(state.contracts, nc)
			end
		end
		state.nextContractInSec = 18 + math.random() * 10
	end

	-- 6. SMOOTHED NET CASH/SEC
	local instantNet = (state.cash - cashBefore) / dtSec
	state.netCashPerSec = round2(state.netCashPerSec * 0.84 + instantNet * 0.16)
	if state.netCashPerSec > state.stats.peakCashPerSec then
		state.stats.peakCashPerSec = state.netCashPerSec
	end
end

-- === PLAYER ACTIONS (SERVER-VALIDATED) ===

function SimEngine.unlockBuildingSlot(state: any, slotId: string): (boolean, string)
	local meta = Catalog.getSlotMeta(slotId)
	if not meta then
		return false, "Invalid slot"
	end
	if listHas(state.unlockedSlots, slotId) then
		return false, "Already unlocked"
	end
	if meta.zone == "OUTDOOR" then
		local maxLots = (state.yardExpansions or 1) * Catalog.YARD_LOTS_PER_WING
		if meta.index >= maxLots then
			return false, "Expand West Yard first!"
		end
	elseif meta.floor > state.floorsUnlocked then
		return false, "Build this floor first!"
	end
	local cost = SimEngine.getSlotUnlockCost(slotId, state)
	if state.cash < cost then
		return false, "Need " .. Catalog.formatMoney(cost)
	end
	state.cash -= cost
	table.insert(state.unlockedSlots, slotId)
	state.structureRev = (state.structureRev or 0) + 1
	pushLog(state, "Renovated " .. meta.label .. " — ready for cats!")
	return true, "Unlocked " .. meta.label
end

function SimEngine.buyYardExpansion(state: any): (boolean, string)
	local cur = state.yardExpansions or 1
	if cur >= Catalog.MAX_YARD_EXPANSIONS then
		return false, "Yard already maxed"
	end
	local cost = Catalog.getNextYardExpansionCost(cur)
	if state.cash < cost then
		return false, "Need " .. Catalog.formatMoney(cost)
	end
	state.cash -= cost
	local nextExp = cur + 1
	state.yardExpansions = nextExp
	local openA = if nextExp == 2 then "Y7" else "Y13"
	local openB = if nextExp == 2 then "Y8" else "Y14"
	if not listHas(state.unlockedSlots, openA) then
		table.insert(state.unlockedSlots, openA)
	end
	if not listHas(state.unlockedSlots, openB) then
		table.insert(state.unlockedSlots, openB)
	end
	state.structureRev = (state.structureRev or 0) + 1
	if nextExp == 2 then
		pushLog(state, "WEST YARD EXPANDED! LOT 07 & LOT 08 open!")
		return true, "West Yard Expanded (+6 Lots)!"
	else
		pushLog(state, "NORTH YARD EXPANDED! LOT 13 & LOT 14 open!")
		return true, "North Yard Expanded (+6 Lots)!"
	end
end

function SimEngine.buyNewFloor(state: any): (boolean, string)
	if state.floorsUnlocked >= Catalog.MAX_FLOORS then
		return false, "Max 20 floors reached!"
	end
	local cost = Catalog.getNextFloorCost(state.floorsUnlocked)
	if state.cash < cost then
		return false, "Need " .. Catalog.formatMoney(cost)
	end
	state.cash -= cost
	state.floorsUnlocked += 1
	local nf = state.floorsUnlocked
	table.insert(state.unlockedSlots, "F" .. tostring(nf) .. "_R1")
	table.insert(state.unlockedSlots, "F" .. tostring(nf) .. "_R2")
	state.structureRev = (state.structureRev or 0) + 1
	pushLog(state, string.format("CONSTRUCTED FLOOR %d! Rooms %d01 & %d02 open + Elevator extended!", nf, nf, nf))
	return true, "Built Floor " .. tostring(nf) .. "!"
end

function SimEngine.buildNodeInSlot(state: any, blueprintId: string, slotId: string): (boolean, string)
	local bp = Catalog.BLUEPRINTS[blueprintId]
	local meta = Catalog.getSlotMeta(slotId)
	if not bp or not meta then
		return false, "Invalid blueprint or slot"
	end
	if not SimEngine.isBlueprintUnlocked(state, blueprintId) then
		return false, "Research required"
	end
	if bp.zone ~= "BOTH" and bp.zone ~= meta.zone then
		return false, "Wrong zone (" .. bp.zone .. " only)"
	end
	if not listHas(state.unlockedSlots, slotId) then
		return false, "Unlock this room first"
	end
	for _, n in ipairs(state.nodes) do
		if n.slotId == slotId then
			return false, "Slot already occupied"
		end
	end
	if state.cash < bp.buildCost then
		return false, "Need " .. Catalog.formatMoney(bp.buildCost)
	end

	state.cash -= bp.buildCost
	local num = state.nextNodeNum or (#state.nodes + 1)
	state.nextNodeNum = num + 1
	local rules = SimEngine.defaultRules()
	if (bp.kind == "IMPORTER" or bp.kind == "SELLER") and state.activeAiTier > 0 then
		rules.aiManaged = true
	end

	local newNode = {
		id = "N" .. tostring(num),
		blueprintId = blueprintId,
		label = bp.name,
		slotId = slotId,
		floor = meta.floor,
		level = 1,
		inventory = {},
		storedResource = if bp.kind == "WAREHOUSE" then "ALLOY" else nil,
		progress = 0,
		aiFuelSec = 0,
		rules = rules,
		status = "IDLE",
		statusDetail = "Ready",
		utilization = 0,
		netCashPerSec = 0,
		lastFlowRate = 0,
	}
	table.insert(state.nodes, newNode)
	SimEngine.syncAutoRoutes(state)
	pushLog(state, "Built " .. bp.name .. " in " .. meta.label .. "!")
	return true, "Built " .. bp.name
end

function SimEngine.upgradeNode(state: any, nodeId: string): (boolean, string)
	for _, n in ipairs(state.nodes) do
		if n.id == nodeId then
			local cost = Catalog.getNodeUpgradeCost(n)
			if state.cash < cost then
				return false, "Need " .. Catalog.formatMoney(cost)
			end
			state.cash -= cost
			n.level += 1
			state.structureRev = (state.structureRev or 0) + 1
			return true, n.label .. " upgraded to Lv." .. tostring(n.level)
		end
	end
	return false, "Room not found"
end

function SimEngine.deleteNode(state: any, nodeId: string): (boolean, string)
	for i, n in ipairs(state.nodes) do
		if n.id == nodeId then
			local bp = Catalog.BLUEPRINTS[n.blueprintId]
			local refund = if bp then math.floor(bp.buildCost * 0.5) else 0
			state.cash += refund
			table.remove(state.nodes, i)
			SimEngine.syncAutoRoutes(state)
			pushLog(state, "Vacated " .. n.label .. " (+" .. Catalog.formatMoney(refund) .. " refund)")
			return true, "Vacated " .. n.label
		end
	end
	return false, "Room not found"
end

function SimEngine.setWarehouseResource(state: any, nodeId: string, resourceId: string): (boolean, string)
	if not Catalog.RESOURCES[resourceId] then
		return false, "Invalid resource"
	end
	for _, n in ipairs(state.nodes) do
		if n.id == nodeId and n.blueprintId == "WAREHOUSE" then
			n.storedResource = resourceId
			SimEngine.syncAutoRoutes(state)
			return true, "Storing " .. Catalog.RESOURCES[resourceId].short
		end
	end
	return false, "Warehouse not found"
end

function SimEngine.updateNodeRules(state: any, nodeId: string, patch: any): (boolean, string)
	if type(patch) ~= "table" then
		return false, "Invalid rules"
	end
	for _, n in ipairs(state.nodes) do
		if n.id == nodeId then
			if patch.enabled ~= nil then
				n.rules.enabled = patch.enabled == true
			end
			if patch.aiManaged ~= nil then
				n.rules.aiManaged = patch.aiManaged == true
			end
			if patch.contractPriority ~= nil then
				n.rules.contractPriority = patch.contractPriority == true
			end
			if patch.overclock ~= nil then
				n.rules.overclock = math.clamp(tonumber(patch.overclock) or 1, 1, 2)
			end
			if patch.clearMaxBuy then
				n.rules.maxBuyPrice = nil
			elseif patch.maxBuyPrice ~= nil then
				n.rules.maxBuyPrice = tonumber(patch.maxBuyPrice)
			end
			if patch.clearMinSell then
				n.rules.minSellPrice = nil
			elseif patch.minSellPrice ~= nil then
				n.rules.minSellPrice = tonumber(patch.minSellPrice)
			end
			return true, "Rules updated"
		end
	end
	return false, "Node not found"
end

function SimEngine.setAllTradingDesksAi(state: any, enabled: boolean): (boolean, string)
	for _, n in ipairs(state.nodes) do
		local bp = Catalog.BLUEPRINTS[n.blueprintId]
		if bp and (bp.kind == "IMPORTER" or bp.kind == "SELLER") then
			n.rules.aiManaged = enabled
		end
	end
	return true, if enabled then "All trading desks set to AI" else "Manual trading mode"
end

function SimEngine.upgradeEdge(state: any, edgeId: string): (boolean, string)
	local hasBulk = SimEngine.hasUpgrade(state, "BULK_FREIGHT")
	local turboMult = if SimEngine.hasPass(state, "TURBO_COURIERS") then 2 else 1
	for _, e in ipairs(state.edges) do
		if e.id == edgeId then
			local cost = Catalog.getEdgeUpgradeCost(e)
			if state.cash < cost then
				return false, "Need " .. Catalog.formatMoney(cost)
			end
			state.cash -= cost
			e.level += 1
			e.capacityPerSec = Catalog.getEdgeCapacity(e.level, hasBulk) * turboMult
			return true, "Courier route Lv." .. tostring(e.level)
		end
	end
	return false, "Route not found"
end

function SimEngine.setEdgePriority(state: any, edgeId: string, prio: number): (boolean, string)
	local p = math.clamp(math.floor(prio), 1, 3)
	for _, e in ipairs(state.edges) do
		if e.id == edgeId then
			e.priority = p
			return true, "Priority updated"
		end
	end
	return false, "Route not found"
end

function SimEngine.unlockTechStage(state: any, techId: string): (boolean, string)
	local tech = Catalog.TECH_BY_ID[techId]
	if not tech then
		return false, "Unknown tech"
	end
	if SimEngine.hasTech(state, techId) then
		return false, "Already researched"
	end
	if tech.requires and not SimEngine.hasTech(state, tech.requires) then
		return false, "Unlock previous stage first"
	end
	if state.cash < tech.cost then
		return false, "Need " .. Catalog.formatMoney(tech.cost)
	end
	state.cash -= tech.cost
	table.insert(state.unlockedTechs, techId)
	pushLog(state, "RESEARCHED " .. tech.name .. "!")
	return true, "Unlocked " .. tech.name
end

function SimEngine.buyUpgrade(state: any, upgradeId: string): (boolean, string)
	local up = Catalog.UPGRADE_BY_ID[upgradeId]
	if not up then
		return false, "Unknown upgrade"
	end
	if SimEngine.hasUpgrade(state, upgradeId) then
		return false, "Already owned"
	end
	if up.requiredTech and not SimEngine.hasTech(state, up.requiredTech) then
		return false, "Research required"
	end
	if state.cash < up.cost then
		return false, "Need " .. Catalog.formatMoney(up.cost)
	end
	state.cash -= up.cost
	table.insert(state.upgrades, upgradeId)
	if upgradeId == "BULK_FREIGHT" then
		SimEngine.syncAutoRoutes(state)
	end
	pushLog(state, "UPGRADE UNLOCKED: " .. up.name .. "!")
	return true, "Bought " .. up.name
end

function SimEngine.acceptContract(state: any, contractId: string): (boolean, string)
	for _, c in ipairs(state.contracts) do
		if c.id == contractId and not c.accepted then
			c.accepted = true
			pushLog(state, "Accepted order from " .. c.client .. "!")
			return true, "Order accepted!"
		end
	end
	return false, "Contract unavailable"
end

function SimEngine.takeEmergencyLoan(state: any): (boolean, string)
	local amt = if SimEngine.hasUpgrade(state, "CREDIT_PRIME") then 1500 else 500
	state.cash += amt
	state.debt += amt
	pushLog(state, "Credit draw +" .. Catalog.formatMoney(amt) .. " (Debt: " .. Catalog.formatMoney(state.debt) .. ")")
	return true, "+" .. Catalog.formatMoney(amt) .. " credit added"
end

function SimEngine.repayDebt(state: any): (boolean, string)
	if state.debt <= 0 then
		return false, "No debt"
	end
	local pay = math.min(state.cash, state.debt)
	if pay <= 1 then
		return false, "Not enough cash"
	end
	state.cash -= pay
	state.debt = math.max(0, state.debt - pay)
	return true, "Repaid " .. Catalog.formatMoney(pay)
end

function SimEngine.grantPass(state: any, passKey: string)
	if type(state.ownedPasses) ~= "table" then
		state.ownedPasses = {}
	end
	if state.ownedPasses[passKey] then
		return
	end
	state.ownedPasses[passKey] = true
	if passKey == "TURBO_COURIERS" then
		SimEngine.syncAutoRoutes(state)
	elseif passKey == "VIP_CEO" then
		if not SimEngine.hasTech(state, "TECH_QUANT_AI") then
			table.insert(state.unlockedTechs, "TECH_QUANT_AI")
		end
		state.structureRev = (state.structureRev or 0) + 1
	elseif passKey == "GOLDEN_CATS" then
		state.structureRev = (state.structureRev or 0) + 1
	end
	local gp = MonetizationConfig.GAMEPASS_BY_KEY[passKey]
	if gp then
		pushLog(state, gp.icon .. " GAMEPASS ACTIVE: " .. gp.name .. "!")
	end
end

function SimEngine.claimDailyReward(state: any, nowUnix: number): (boolean, string, number)
	if type(state.daily) ~= "table" then
		state.daily = { lastClaimUnix = 0, streak = 0 }
	end
	local status = MonetizationConfig.getDailyStatus(state.daily, nowUnix)
	if not status.canClaim then
		local hrs = math.floor(status.cooldownSec / 3600)
		local mins = math.floor((status.cooldownSec % 3600) / 60)
		return false, string.format("Next daily reward in %dh %dm!", hrs, mins), 0
	end
	state.daily.lastClaimUnix = nowUnix
	state.daily.streak = status.nextDay
	state.cash += status.rewardCash
	state.stats.totalRevenue += status.rewardCash
	local msg = string.format("🎁 Day %d Daily Reward: +%s!", status.nextDay, Catalog.formatMoney(status.rewardCash))
	pushLog(state, msg)
	return true, msg, status.rewardCash
end

-- Compact state snapshot for client HUD & 60 FPS Cat Animator
function SimEngine.makeSnapshot(state: any, plotIndex: number): any
	local totalCats = 0
	local nodesOut = {}
	for _, n in ipairs(state.nodes) do
		totalCats += Catalog.getVisibleCatCount(n)
		table.insert(nodesOut, {
			id = n.id,
			blueprintId = n.blueprintId,
			label = n.label,
			slotId = n.slotId,
			floor = n.floor,
			level = n.level,
			inventory = n.inventory,
			storedResource = n.storedResource,
			rules = n.rules,
			status = n.status,
			statusDetail = n.statusDetail,
			utilization = round2(n.utilization or 0),
			netCashPerSec = round2(n.netCashPerSec or 0),
			lastFlowRate = round2(n.lastFlowRate or 0),
		})
	end

	local edgesOut = {}
	local jamCount = 0
	for _, e in ipairs(state.edges) do
		if e.congested then
			jamCount += 1
		end
		table.insert(edgesOut, {
			id = e.id,
			fromId = e.fromId,
			toId = e.toId,
			resource = e.resource,
			level = e.level,
			priority = e.priority,
			capacityPerSec = e.capacityPerSec,
			currentFlowPerSec = round2(e.currentFlowPerSec or 0),
			congested = e.congested == true,
		})
	end

	return {
		plotIndex = plotIndex,
		structureRev = state.structureRev or 1,
		simTimeSec = math.floor(state.simTimeSec),
		cash = round2(state.cash),
		debt = round2(state.debt),
		netCashPerSec = round2(state.netCashPerSec),
		activeAiTier = state.activeAiTier,
		floorsUnlocked = state.floorsUnlocked,
		yardExpansions = state.yardExpansions or 1,
		unlockedSlots = state.unlockedSlots,
		unlockedTechs = state.unlockedTechs,
		upgrades = state.upgrades,
		nodes = nodesOut,
		edges = edgesOut,
		contracts = state.contracts,
		totalCats = totalCats,
		jamCount = jamCount,
		ownedPasses = state.ownedPasses or {},
		dailyStatus = MonetizationConfig.getDailyStatus(state.daily, os.time()),
		stats = state.stats,
		logs = state.logs,
	}
end

function SimEngine.serializeForSave(state: any): any
	return {
		version = SimEngine.SIM_VERSION,
		simTimeSec = math.floor(state.simTimeSec),
		cash = round2(state.cash),
		debt = round2(state.debt),
		floorsUnlocked = state.floorsUnlocked,
		yardExpansions = state.yardExpansions or 1,
		unlockedSlots = state.unlockedSlots,
		unlockedTechs = state.unlockedTechs,
		upgrades = state.upgrades,
		nodes = state.nodes,
		edges = state.edges,
		nextNodeNum = state.nextNodeNum,
		nextEdgeNum = state.nextEdgeNum,
		stats = state.stats,
		ownedPasses = state.ownedPasses or {},
		daily = state.daily or { lastClaimUnix = 0, streak = 0 },
		processedReceipts = state.processedReceipts or {},
	}
end

function SimEngine.deserializeSave(raw: any): any
	if type(raw) ~= "table" then
		return SimEngine.createInitialState()
	end
	local base = SimEngine.createInitialState()
	base.simTimeSec = tonumber(raw.simTimeSec) or 0
	base.cash = tonumber(raw.cash) or 960
	base.debt = tonumber(raw.debt) or 0
	base.floorsUnlocked = math.clamp(tonumber(raw.floorsUnlocked) or 1, 1, Catalog.MAX_FLOORS)
	base.yardExpansions = math.clamp(tonumber(raw.yardExpansions) or 1, 1, Catalog.MAX_YARD_EXPANSIONS)
	if type(raw.unlockedSlots) == "table" and #raw.unlockedSlots > 0 then
		base.unlockedSlots = raw.unlockedSlots
	end
	if type(raw.unlockedTechs) == "table" then
		base.unlockedTechs = raw.unlockedTechs
	end
	if type(raw.upgrades) == "table" then
		base.upgrades = raw.upgrades
	end
	if type(raw.nodes) == "table" then
		base.nodes = raw.nodes
		for _, n in ipairs(base.nodes) do
			n.inventory = n.inventory or {}
			n.rules = n.rules or SimEngine.defaultRules()
			n.status = n.status or "IDLE"
			n.statusDetail = n.statusDetail or "Ready"
			n.utilization = n.utilization or 0
			n.netCashPerSec = n.netCashPerSec or 0
		end
	end
	if type(raw.edges) == "table" then
		base.edges = raw.edges
	end
	base.nextNodeNum = tonumber(raw.nextNodeNum) or (#base.nodes + 1)
	base.nextEdgeNum = tonumber(raw.nextEdgeNum) or (#base.edges + 1)
	if type(raw.stats) == "table" then
		base.stats.contractsCompleted = tonumber(raw.stats.contractsCompleted) or 0
		base.stats.contractsFailed = tonumber(raw.stats.contractsFailed) or 0
		base.stats.peakCashPerSec = tonumber(raw.stats.peakCashPerSec) or 0
	end
	if type(raw.ownedPasses) == "table" then
		base.ownedPasses = raw.ownedPasses
	end
	if type(raw.daily) == "table" then
		base.daily = {
			lastClaimUnix = tonumber(raw.daily.lastClaimUnix) or 0,
			streak = tonumber(raw.daily.streak) or 0,
		}
	end
	if type(raw.processedReceipts) == "table" then
		base.processedReceipts = raw.processedReceipts
	end
	SimEngine.syncAutoRoutes(base)
	return base
end

return SimEngine
