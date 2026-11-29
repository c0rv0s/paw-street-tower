--!strict
-- Paw Street Tower — Production-Safe Roblox MarketplaceService (Gamepasses + Idempotent Dev Product Receipts)

local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local MonetizationConfig = require(Shared:WaitForChild("MonetizationConfig"))

local MonetizationService = {}

export type Callbacks = {
	getSessionByUserId: (userId: number) -> any?,
	onGrantPass: (sess: any, passKey: string, isLivePurchase: boolean) -> (),
	onGrantProduct: (sess: any, productKey: string) -> (boolean, string),
	onSaveSession: (sess: any) -> (),
	notifyPlayer: (player: Player, msg: string, isGood: boolean) -> (),
}

local activeCallbacks: Callbacks? = nil

local function hasProcessedReceipt(state: any, purchaseId: string): boolean
	if type(state.processedReceipts) ~= "table" then
		state.processedReceipts = {}
		return false
	end
	for _, id in ipairs(state.processedReceipts) do
		if id == purchaseId then
			return true
		end
	end
	return false
end

local function recordProcessedReceipt(state: any, purchaseId: string)
	if type(state.processedReceipts) ~= "table" then
		state.processedReceipts = {}
	end
	table.insert(state.processedReceipts, 1, purchaseId)
	while #state.processedReceipts > 100 do
		table.remove(state.processedReceipts)
	end
end

function MonetizationService.init(callbacks: Callbacks)
	activeCallbacks = callbacks

	-- 1. Live Gamepass Purchase Handler (grants perk immediately without rejoin!)
	MarketplaceService.PromptGamePassPurchaseFinished:Connect(function(player: Player, passId: number, wasPurchased: boolean)
		if not wasPurchased or not activeCallbacks then
			return
		end
		local gp = MonetizationConfig.GAMEPASS_BY_ID[passId]
		if not gp then
			return
		end
		local sess = activeCallbacks.getSessionByUserId(player.UserId)
		if sess then
			activeCallbacks.onGrantPass(sess, gp.key, true)
			activeCallbacks.onSaveSession(sess)
			activeCallbacks.notifyPlayer(player, "🎉 Unlocked " .. gp.name .. "!", true)
		end
	end)

	-- 2. Idempotent Developer Product Receipt Processor (Roblox-compliant ProcessReceipt!)
	MarketplaceService.ProcessReceipt = function(receiptInfo: {
		PurchaseId: string,
		PlayerId: number,
		ProductId: number,
		PlaceIdWherePurchased: number,
		CurrencySpent: number,
		CurrencyType: Enum.CurrencyType,
	}): Enum.ProductPurchaseDecision
		if not activeCallbacks then
			return Enum.ProductPurchaseDecision.NotProcessedYet
		end

		local sess = activeCallbacks.getSessionByUserId(receiptInfo.PlayerId)
		if not sess then
			-- Player not loaded yet; Roblox will automatically retry ProcessReceipt
			return Enum.ProductPurchaseDecision.NotProcessedYet
		end

		-- Already fulfilled? Acknowledge cleanly without double-granting!
		if hasProcessedReceipt(sess.state, receiptInfo.PurchaseId) then
			return Enum.ProductPurchaseDecision.PurchaseGranted
		end

		local prod = MonetizationConfig.PRODUCT_BY_ID[receiptInfo.ProductId]
		if not prod then
			warn("[MonetizationService] Unknown ProductId in ProcessReceipt:", receiptInfo.ProductId)
			return Enum.ProductPurchaseDecision.NotProcessedYet
		end

		local ok, msg = activeCallbacks.onGrantProduct(sess, prod.key)
		if not ok then
			return Enum.ProductPurchaseDecision.NotProcessedYet
		end

		recordProcessedReceipt(sess.state, receiptInfo.PurchaseId)
		activeCallbacks.onSaveSession(sess)

		local plr = Players:GetPlayerByUserId(receiptInfo.PlayerId)
		if plr then
			activeCallbacks.notifyPlayer(plr, "🎉 " .. msg, true)
		end

		return Enum.ProductPurchaseDecision.PurchaseGranted
	end
end

-- Check all configured Gamepasses when a player joins!
function MonetizationService.syncPlayerPasses(player: Player, sess: any)
	if not activeCallbacks then
		return
	end
	for _, gp in ipairs(MonetizationConfig.GAMEPASSES) do
		if gp.id > 0 then
			local ok, owns = pcall(function()
				return MarketplaceService:UserOwnsGamePassAsync(player.UserId, gp.id)
			end)
			if ok and owns then
				activeCallbacks.onGrantPass(sess, gp.key, false)
			end
		end
	end
end

-- Prompt a Gamepass purchase (or grant immediately in Studio Test Mode when id == 0!)
function MonetizationService.promptPass(player: Player, sess: any, passKey: string): (boolean, string)
	local gp = MonetizationConfig.GAMEPASS_BY_KEY[passKey]
	if not gp then
		return false, "Unknown Gamepass"
	end
	if sess.state.ownedPasses and sess.state.ownedPasses[passKey] then
		return false, gp.name .. " already owned!"
	end

	if gp.id > 0 then
		local ok, err = pcall(function()
			MarketplaceService:PromptGamePassPurchase(player, gp.id)
		end)
		if ok then
			return true, "Opening Roblox store for " .. gp.name .. "..."
		end
		return false, "Store unavailable: " .. tostring(err)
	end

	if RunService:IsStudio() and activeCallbacks then
		activeCallbacks.onGrantPass(sess, passKey, true)
		return true, "[STUDIO TEST] Unlocked " .. gp.name .. "! (Paste Pass ID before publishing)"
	end

	return false, gp.name .. " Pass ID not configured yet!"
end

-- Prompt a Developer Product purchase (or trigger in Studio Test Mode when id == 0!)
function MonetizationService.promptProduct(player: Player, sess: any, productKey: string): (boolean, string)
	local prod = MonetizationConfig.PRODUCT_BY_KEY[productKey]
	if not prod then
		return false, "Unknown Product"
	end

	if prod.id > 0 then
		local ok, err = pcall(function()
			MarketplaceService:PromptProductPurchase(player, prod.id)
		end)
		if ok then
			return true, "Opening Roblox store for " .. prod.name .. "..."
		end
		return false, "Store unavailable: " .. tostring(err)
	end

	if RunService:IsStudio() and activeCallbacks then
		local ok, msg = activeCallbacks.onGrantProduct(sess, productKey)
		if ok then
			return true, "[STUDIO TEST] " .. msg
		end
		return false, msg
	end

	return false, prod.name .. " Product ID not configured yet!"
end

return MonetizationService
