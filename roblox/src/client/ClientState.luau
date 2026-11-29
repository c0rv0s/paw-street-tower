--!strict
-- Paw Street Tower — Shared Client Reactive Store & Action Dispatcher

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Remotes = ReplicatedStorage:WaitForChild("Remotes")
local ActionRF = Remotes:WaitForChild("Action") :: RemoteFunction
local StateSyncRE = Remotes:WaitForChild("StateSync") :: RemoteEvent
local MarketSyncRE = Remotes:WaitForChild("MarketSync") :: RemoteEvent
local ToastRE = Remotes:WaitForChild("Toast") :: RemoteEvent

local ClientState = {}

ClientState.snapshot = nil :: any
ClientState.market = nil :: any
ClientState.viewedFloor = 1 :: any -- number (1..20) or "ALL"
ClientState.cameraMode = "ISO" :: "ISO" | "WALK"
ClientState.selectedSlotId = nil :: string?
ClientState.showTags = true

local stateListeners: { (any) -> () } = {}
local marketListeners: { (any) -> () } = {}
local viewListeners: { () -> () } = {}
local selectListeners: { (string?) -> () } = {}
local toastListeners: { (string, boolean) -> () } = {}

function ClientState.onState(fn: (any) -> ())
	table.insert(stateListeners, fn)
	if ClientState.snapshot then
		fn(ClientState.snapshot)
	end
end

function ClientState.onMarket(fn: (any) -> ())
	table.insert(marketListeners, fn)
	if ClientState.market then
		fn(ClientState.market)
	end
end

function ClientState.onView(fn: () -> ())
	table.insert(viewListeners, fn)
end

function ClientState.onSelect(fn: (string?) -> ())
	table.insert(selectListeners, fn)
end

function ClientState.onToast(fn: (string, boolean) -> ())
	table.insert(toastListeners, fn)
end

function ClientState.setViewedFloor(f: any)
	ClientState.viewedFloor = f
	for _, fn in ipairs(viewListeners) do
		fn()
	end
end

function ClientState.setCameraMode(mode: "ISO" | "WALK")
	ClientState.cameraMode = mode
	for _, fn in ipairs(viewListeners) do
		fn()
	end
end

function ClientState.setShowTags(show: boolean)
	ClientState.showTags = show
	for _, fn in ipairs(viewListeners) do
		fn()
	end
end

function ClientState.selectSlot(slotId: string?)
	ClientState.selectedSlotId = slotId
	for _, fn in ipairs(selectListeners) do
		fn(slotId)
	end
end

function ClientState.invoke(actionName: string, arg1: any?, arg2: any?): any
	local ok, res = pcall(function()
		return ActionRF:InvokeServer(actionName, arg1, arg2)
	end)
	if not ok then
		return { ok = false, message = tostring(res) }
	end
	return res
end

StateSyncRE.OnClientEvent:Connect(function(snap: any)
	ClientState.snapshot = snap
	for _, fn in ipairs(stateListeners) do
		fn(snap)
	end
end)

MarketSyncRE.OnClientEvent:Connect(function(mkt: any)
	ClientState.market = mkt
	for _, fn in ipairs(marketListeners) do
		fn(mkt)
	end
end)

ToastRE.OnClientEvent:Connect(function(msg: string, isGood: boolean)
	for _, fn in ipairs(toastListeners) do
		fn(msg, isGood)
	end
end)

return ClientState
