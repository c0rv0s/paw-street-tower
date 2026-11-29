--!strict
-- Paw Street Tower — Multiplayer Server Entrypoint (Shared Live Market + Per-Player 20-Floor Towers)

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Catalog = require(Shared:WaitForChild("Catalog"))
local Market = require(Shared:WaitForChild("Market"))
local Layout = require(Shared:WaitForChild("Layout"))
local SimEngine = require(Shared:WaitForChild("SimEngine"))
local MonetizationConfig = require(Shared:WaitForChild("MonetizationConfig"))

local WorldBuilder = require(script.Parent:WaitForChild("WorldBuilder"))
local TowerPhysicalBuilder = require(script.Parent:WaitForChild("TowerPhysicalBuilder"))
local DataService = require(script.Parent:WaitForChild("DataService"))
local MonetizationService = require(script.Parent:WaitForChild("MonetizationService"))

-- 1. Create Remotes folder for clean Client <-> Server RPC & live state sync
local remotes = Instance.new("Folder")
remotes.Name = "Remotes"
remotes.Parent = ReplicatedStorage

local actionRF = Instance.new("RemoteFunction")
actionRF.Name = "Action"
actionRF.Parent = remotes

local stateSyncRE = Instance.new("RemoteEvent")
stateSyncRE.Name = "StateSync"
stateSyncRE.Parent = remotes

local marketSyncRE = Instance.new("RemoteEvent")
marketSyncRE.Name = "MarketSync"
marketSyncRE.Parent = remotes

local toastRE = Instance.new("RemoteEvent")
toastRE.Name = "Toast"
toastRE.Parent = remotes

-- 2. Build sunlit Paw Park & 6 Multiplayer Skyscraper Plots
local world = WorldBuilder.buildWorld()
local towerPlotsFolder = world:WaitForChild("TowerPlots") :: Folder

-- 3. Shared Server-Wide Live Market, Shock Scheduler & Server Bull Market Boost!
local sharedMarket = Market.createInitialMarket()
local activeShock: any? = nil
local upcomingShock: any? = Market.rollShock(nil)
local nextShockInSec = 42.0
local bullMarketRemainingSec = 0.0
local bullMarketBuyerName = ""
local serverSimTick = 0

-- 4. Per-Player Tower Session Registry
type PlayerSession = {
	player: Player,
	plotIndex: number,
	plotFolder: Folder,
	state: any,
	lastBuiltRev: number,
	cashVal: NumberValue,
	profitVal: NumberValue,
	floorsVal: IntValue,
	catsVal: IntValue,
}

local sessions: { [Player]: PlayerSession } = {}
local plotOwner: { [number]: Player } = {}

local function claimFreePlot(player: Player): number
	for i = 1, #Layout.PLOTS do
		if not plotOwner[i] then
			plotOwner[i] = player
			return i
		end
	end
	return 1
end

local function teleportPlayerToPlot(player: Player, plotIndex: number)
	local char = player.Character
	if not char then
		return
	end
	local hrp = char:FindFirstChild("HumanoidRootPart") :: BasePart?
	if hrp then
		local origin = Layout.getPlotOriginCFrame(plotIndex)
		hrp.CFrame = origin * CFrame.new(-30, 4.5, 42)
	end
end

local function makeMarketPacket(): any
	local prices: { [string]: { price: number, trend: number } } = {}
	for _, resId in ipairs(Catalog.RESOURCE_LIST) do
		local m = sharedMarket[resId]
		if m then
			prices[resId] = { price = m.price, trend = m.trend }
		end
	end
	return {
		prices = prices,
		activeShock = activeShock,
		upcomingShock = upcomingShock,
		nextShockInSec = math.ceil(nextShockInSec),
		bullMarket = if bullMarketRemainingSec > 0
			then { remainingSec = math.ceil(bullMarketRemainingSec), buyerName = bullMarketBuyerName }
			else nil,
	}
end

local function pushPlayerState(sess: PlayerSession)
	if sess.state.structureRev ~= sess.lastBuiltRev then
		sess.lastBuiltRev = sess.state.structureRev
		TowerPhysicalBuilder.rebuildPlot(sess.plotFolder, sess.state, sess.player)
	end
	local snap = SimEngine.makeSnapshot(sess.state, sess.plotIndex)
	sess.cashVal.Value = math.floor(snap.cash)
	sess.profitVal.Value = math.floor(snap.netCashPerSec + 0.5)
	sess.floorsVal.Value = snap.floorsUnlocked
	sess.catsVal.Value = snap.totalCats
	stateSyncRE:FireClient(sess.player, snap)
end

-- Initialize Roblox MarketplaceService (Gamepasses + Idempotent Dev Products!)
MonetizationService.init({
	getSessionByUserId = function(userId: number): any?
		for plr, sess in pairs(sessions) do
			if plr.UserId == userId then
				return sess
			end
		end
		return nil
	end,
	onGrantPass = function(sess: any, passKey: string, _isLivePurchase: boolean)
		SimEngine.grantPass(sess.state, passKey)
		pushPlayerState(sess)
	end,
	onGrantProduct = function(sess: any, productKey: string): (boolean, string)
		local prod = MonetizationConfig.PRODUCT_BY_KEY[productKey]
		if not prod then
			return false, "Unknown product"
		end
		if prod.cashGrant and prod.cashGrant > 0 then
			sess.state.cash += prod.cashGrant
			sess.state.stats.totalRevenue += prod.cashGrant
			pushPlayerState(sess)
			return true, "Added +" .. Catalog.formatMoney(prod.cashGrant) .. " to your Treasury!"
		elseif prod.bullMarketSec and prod.bullMarketSec > 0 then
			bullMarketRemainingSec = math.max(bullMarketRemainingSec, 0) + prod.bullMarketSec
			bullMarketBuyerName = sess.player.DisplayName
			marketSyncRE:FireAllClients(makeMarketPacket())
			toastRE:FireAllClients(
				"🚀 " .. bullMarketBuyerName .. " launched a SERVER BULL MARKET! +50% ALL PRICES!",
				true
			)
			return true, "Server Bull Market active (+50% ALL PRICES)!"
		end
		return false, "Invalid product reward"
	end,
	onSaveSession = function(sess: any)
		task.spawn(function()
			DataService.savePlayer(sess.player.UserId, SimEngine.serializeForSave(sess.state))
		end)
	end,
	notifyPlayer = function(plr: Player, msg: string, isGood: boolean)
		toastRE:FireClient(plr, msg, isGood)
	end,
})

-- 5. Player Join & Leave Lifecycle
Players.PlayerAdded:Connect(function(player: Player)
	local plotIdx = claimFreePlot(player)
	local plotFolder = towerPlotsFolder:WaitForChild("Plot_" .. tostring(plotIdx)) :: Folder

	-- Setup Roblox built-in leaderboard (leaderstats)
	local ls = Instance.new("Folder")
	ls.Name = "leaderstats"
	ls.Parent = player

	local cashVal = Instance.new("NumberValue")
	cashVal.Name = "Cash"
	cashVal.Parent = ls

	local profitVal = Instance.new("NumberValue")
	profitVal.Name = "Profit/s"
	profitVal.Parent = ls

	local floorsVal = Instance.new("IntValue")
	floorsVal.Name = "Floors"
	floorsVal.Value = 1
	floorsVal.Parent = ls

	local catsVal = Instance.new("IntValue")
	catsVal.Name = "Cats"
	catsVal.Value = 0
	catsVal.Parent = ls

	-- Load cloud save (or create fresh starter tower)
	local savedRaw = DataService.loadPlayer(player.UserId)
	local state = if savedRaw then SimEngine.deserializeSave(savedRaw) else SimEngine.createInitialState()

	local sess: PlayerSession = {
		player = player,
		plotIndex = plotIdx,
		plotFolder = plotFolder,
		state = state,
		lastBuiltRev = -1,
		cashVal = cashVal,
		profitVal = profitVal,
		floorsVal = floorsVal,
		catsVal = catsVal,
	}
	sessions[player] = sess

	player:SetAttribute("PlotIndex", plotIdx)

	player.CharacterAdded:Connect(function()
		task.wait(0.15)
		teleportPlayerToPlot(player, plotIdx)
	end)
	if player.Character then
		teleportPlayerToPlot(player, plotIdx)
	end

	pushPlayerState(sess)
	marketSyncRE:FireClient(player, makeMarketPacket())

	-- Sync any Roblox Gamepasses owned by this player asynchronously!
	task.spawn(function()
		MonetizationService.syncPlayerPasses(player, sess)
		pushPlayerState(sess)
	end)
end)

Players.PlayerRemoving:Connect(function(player: Player)
	local sess = sessions[player]
	if sess then
		DataService.savePlayer(player.UserId, SimEngine.serializeForSave(sess.state))
		if plotOwner[sess.plotIndex] == player then
			plotOwner[sess.plotIndex] = nil
		end
		TowerPhysicalBuilder.rebuildPlot(sess.plotFolder, nil, nil)
		sessions[player] = nil
	end
end)

game:BindToClose(function()
	for player, sess in pairs(sessions) do
		DataService.savePlayer(player.UserId, SimEngine.serializeForSave(sess.state))
	end
end)

-- 6. Server-Validated Client Actions RPC
actionRF.OnServerInvoke = function(player: Player, actionName: string, arg1: any, arg2: any)
	local sess = sessions[player]
	if not sess or type(actionName) ~= "string" then
		return { ok = false, message = "Session not ready" }
	end

	local st = sess.state
	local ok = false
	local msg = "Unknown action"

	if actionName == "unlockSlot" and type(arg1) == "string" then
		ok, msg = SimEngine.unlockBuildingSlot(st, arg1)
	elseif actionName == "buildNode" and type(arg1) == "string" and type(arg2) == "string" then
		ok, msg = SimEngine.buildNodeInSlot(st, arg1, arg2)
	elseif actionName == "upgradeNode" and type(arg1) == "string" then
		ok, msg = SimEngine.upgradeNode(st, arg1)
	elseif actionName == "deleteNode" and type(arg1) == "string" then
		ok, msg = SimEngine.deleteNode(st, arg1)
	elseif actionName == "setWarehouseResource" and type(arg1) == "string" and type(arg2) == "string" then
		ok, msg = SimEngine.setWarehouseResource(st, arg1, arg2)
	elseif actionName == "updateRules" and type(arg1) == "string" and type(arg2) == "table" then
		ok, msg = SimEngine.updateNodeRules(st, arg1, arg2)
	elseif actionName == "setAllTradingAi" then
		ok, msg = SimEngine.setAllTradingDesksAi(st, arg1 == true)
	elseif actionName == "upgradeEdge" and type(arg1) == "string" then
		ok, msg = SimEngine.upgradeEdge(st, arg1)
	elseif actionName == "setEdgePriority" and type(arg1) == "string" and type(arg2) == "number" then
		ok, msg = SimEngine.setEdgePriority(st, arg1, arg2)
	elseif actionName == "buyFloor" then
		ok, msg = SimEngine.buyNewFloor(st)
	elseif actionName == "buyYard" then
		ok, msg = SimEngine.buyYardExpansion(st)
	elseif actionName == "unlockTech" and type(arg1) == "string" then
		ok, msg = SimEngine.unlockTechStage(st, arg1)
	elseif actionName == "buyUpgrade" and type(arg1) == "string" then
		ok, msg = SimEngine.buyUpgrade(st, arg1)
	elseif actionName == "acceptContract" and type(arg1) == "string" then
		ok, msg = SimEngine.acceptContract(st, arg1)
	elseif actionName == "takeLoan" then
		ok, msg = SimEngine.takeEmergencyLoan(st)
	elseif actionName == "repayDebt" then
		ok, msg = SimEngine.repayDebt(st)
	elseif actionName == "quickStart" then
		if #st.nodes == 0 then
			SimEngine.applyQuickStart(st)
			ok = true
			msg = "Starter Alloy Pipeline Built!"
		else
			ok = false
			msg = "Tower already started!"
		end
	elseif actionName == "teleportToFloor" and (type(arg1) == "number" or arg1 == "ROOFTOP") then
		local char = player.Character
		local hrp = if char then char:FindFirstChild("HumanoidRootPart") :: BasePart? else nil
		if hrp then
			local origin = Layout.getPlotOriginCFrame(sess.plotIndex)
			if arg1 == "ROOFTOP" then
				if st.floorsUnlocked >= Catalog.MAX_FLOORS then
					hrp.CFrame = origin * CFrame.new(15, st.floorsUnlocked * Layout.FLOOR_HEIGHT + 4.5, 0)
					ok = true
					msg = "🌴 Welcome to the 20F Rooftop Sky-Bar & Pool!"
				else
					ok = false
					msg = "Build all 20 floors to unlock the Rooftop Party Deck!"
				end
			else
				local fl = math.clamp(math.floor(arg1 :: number), 1, st.floorsUnlocked)
				hrp.CFrame = origin * CFrame.new(15, (fl - 1) * Layout.FLOOR_HEIGHT + 4.5, 0)
				ok = true
				msg = "Teleported to Floor " .. tostring(fl)
			end
		end
	elseif actionName == "buyPass" and type(arg1) == "string" then
		ok, msg = MonetizationService.promptPass(player, sess, arg1)
	elseif actionName == "buyProduct" and type(arg1) == "string" then
		ok, msg = MonetizationService.promptProduct(player, sess, arg1)
	elseif actionName == "claimDaily" then
		local claimedOk, claimMsg = SimEngine.claimDailyReward(st, os.time())
		ok = claimedOk
		msg = claimMsg
		if ok then
			task.spawn(function()
				DataService.savePlayer(player.UserId, SimEngine.serializeForSave(st))
			end)
		end
	elseif actionName == "resetTower" then
		sess.state = SimEngine.createInitialState()
		sess.lastBuiltRev = -1
		ok = true
		msg = "Tower reset!"
	end

	pushPlayerState(sess)
	if ok then
		toastRE:FireClient(player, msg, true)
	else
		toastRE:FireClient(player, msg, false)
	end
	return { ok = ok, message = msg }
end

-- 7. Main 5 Hz Server Simulation & Autosave Loop
local TICK_DT = 0.2
local autosaveTimer = 0

task.spawn(function()
	while true do
		task.wait(TICK_DT)
		serverSimTick += 1

		-- Collect union of unlocked techs across active players so shocks match server progression
		local unionTechs: { [string]: boolean } = {}
		for _, sess in pairs(sessions) do
			for _, tId in ipairs(sess.state.unlockedTechs) do
				unionTechs[tId] = true
			end
		end

		-- Step Shared Live Market & Shocks
		if activeShock then
			activeShock.remainingSec -= TICK_DT
			if activeShock.remainingSec <= 0 then
				activeShock = nil
			end
		else
			nextShockInSec -= TICK_DT
			if nextShockInSec <= 0 then
				activeShock = upcomingShock or Market.rollShock(unionTechs)
				upcomingShock = Market.rollShock(unionTechs)
				nextShockInSec = 52 + math.random() * 18
			end
		end

		-- Tick Server-Wide Bull Market Boost
		if bullMarketRemainingSec > 0 then
			bullMarketRemainingSec = math.max(0, bullMarketRemainingSec - TICK_DT)
		end

		local recordHist = (serverSimTick % 5 == 0)
		local bullMult = if bullMarketRemainingSec > 0 then 1.5 else 1.0
		Market.step(sharedMarket, activeShock, TICK_DT, recordHist, bullMult)

		-- Step each active player's skyscraper
		for _, sess in pairs(sessions) do
			SimEngine.stepTower(sess.state, sharedMarket, activeShock, upcomingShock, nextShockInSec, TICK_DT)
			if serverSimTick % 3 == 0 then
				pushPlayerState(sess)
			end
			if serverSimTick % 5 == 0 then
				TowerPhysicalBuilder.updateBillboards(sess.plotFolder, sess.state)
			end
		end

		-- Broadcast lightweight live market prices to all clients (~1.6 Hz)
		if serverSimTick % 3 == 0 then
			marketSyncRE:FireAllClients(makeMarketPacket())
		end

		-- Periodic cloud autosave every 60s
		autosaveTimer += TICK_DT
		if autosaveTimer >= 60 then
			autosaveTimer = 0
			for player, sess in pairs(sessions) do
				task.spawn(function()
					DataService.savePlayer(player.UserId, SimEngine.serializeForSave(sess.state))
				end)
			end
		end
	end
end)
