--!strict
-- Paw Street Tower — Studio-Safe Cloud DataStore Persistence

local DataStoreService = game:GetService("DataStoreService")
local RunService = game:GetService("RunService")

local DataService = {}

local STORE_NAME = "PawStreetTower_v1"
local store: DataStore? = nil

local okStore, resultStore = pcall(function()
	return DataStoreService:GetDataStore(STORE_NAME)
end)
if okStore then
	store = resultStore
end

function DataService.loadPlayer(userId: number): any?
	if not store then
		return nil
	end
	local key = "player_" .. tostring(userId)
	for attempt = 1, 3 do
		local ok, data = pcall(function()
			return (store :: DataStore):GetAsync(key)
		end)
		if ok then
			return data
		end
		if RunService:IsStudio() then
			-- Studio API Services disabled: gracefully fall back to fresh tower without errors!
			return nil
		end
		task.wait(0.6 * attempt)
	end
	return nil
end

function DataService.savePlayer(userId: number, payload: any): boolean
	if not store then
		return false
	end
	local key = "player_" .. tostring(userId)
	for attempt = 1, 3 do
		local ok = pcall(function()
			(store :: DataStore):SetAsync(key, payload)
		end)
		if ok then
			return true
		end
		if RunService:IsStudio() then
			return false
		end
		task.wait(0.6 * attempt)
	end
	return false
end

return DataService
