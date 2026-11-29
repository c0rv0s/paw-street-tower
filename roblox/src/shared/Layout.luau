--!strict
-- Paw Street Tower — Expanded 3D Walkable Stud Layout & 6-Plot Downtown Paw Park Grid

local Catalog = require(script.Parent.Catalog)

local Layout = {}

-- Generous walkable scale (larger rooms, wider hallways, East Amenity Wing & 20F Rooftop Deck!)
Layout.SCALE = 4
Layout.FLOOR_HEIGHT = 20 -- 20 studs/floor -> airy walkable rooms & 400-stud 20-story skyscraper!
Layout.ROOM_W = 28
Layout.ROOM_D = 25
Layout.WALL_THICK = 1.2
Layout.YARD_PAD_W = 18
Layout.YARD_PAD_D = 17

-- Building local footprint:
--   Production Cols at x = -26, +4, +34 (span -40 .. +48)
--   East Amenity Wing (Meeting Room / Espresso Bar / Break Room / Lobby / Zen Tea) at x = +60 (span +50 .. +70)
--   Twin Glass Elevators at x = +76 (clear of East Amenity Wing)
Layout.BUILDING_MIN_X = -41
Layout.BUILDING_MAX_X = 71
Layout.BUILDING_CENTER_X = 15
Layout.BUILDING_W = 112
Layout.BUILDING_D = 72 -- z ∈ [-36, +36]
Layout.AMENITY_CENTER_X = 60
Layout.AMENITY_W = 20

Layout.HALLWAY_Z = 0
Layout.ELEVATOR_X = 76
Layout.ELEVATOR_Z_NORTH = -5.5
Layout.ELEVATOR_Z_SOUTH = 5.5
Layout.LOBBY_DOOR_X = -41
Layout.YARD_LANE_X = -48

-- 6 Multiplayer Skyscraper Plots arranged cleanly around Central Paw Park & Downtown Boulevards
-- Plot local footprint spans x ∈ [-142, +82] (width 224, center -30), z ∈ [-42, +42] (depth 84)
Layout.PLOTS = {
	{ id = 1, x = -100, z = -152, yawDeg = 0, name = "Plot 1 · North-West Park" },
	{ id = 2, x = 160, z = -152, yawDeg = 0, name = "Plot 2 · North-East Park" },
	{ id = 3, x = -160, z = 152, yawDeg = 180, name = "Plot 3 · South-West Park" },
	{ id = 4, x = 100, z = 152, yawDeg = 180, name = "Plot 4 · South-East Park" },
	{ id = 5, x = -335, z = -30, yawDeg = 90, name = "Plot 5 · West Boulevard" },
	{ id = 6, x = 335, z = 30, yawDeg = -90, name = "Plot 6 · East Boulevard" },
}

function Layout.getPlotOriginCFrame(plotIndex: number): any
	local p = Layout.PLOTS[plotIndex] or Layout.PLOTS[1]
	if CFrame then
		return CFrame.new(p.x, 0, p.z) * CFrame.Angles(0, math.rad(p.yawDeg), 0)
	end
	return { x = p.x, y = 0, z = p.z, yawDeg = p.yawDeg }
end

-- Local plot coordinates for any yard lot ('Y1'..'Y12') or indoor room ('F1_R1'..'F20_R6')
function Layout.getSlotLocalPos(slotId: string): any
	local meta = Catalog.getSlotMeta(slotId)
	if not meta then
		return { x = 0, y = 0, z = 0, doorX = 0, doorZ = 0, isNorthRow = true, isOutdoor = false, floor = 1 }
	end

	if meta.zone == "OUTDOOR" then
		-- Wing 3 (North Yard, LOT 13..18): directly North of West Annex!
		if meta.index >= 12 then
			local sub = meta.index - 12 -- 0..5
			local col = math.floor(sub / 3) -- 0, 1
			local row = sub % 3 -- 0, 1, 2
			local x = -108 - col * 21
			local z = -48 - row * 21
			return {
				x = x,
				y = 0,
				z = z,
				doorX = x + 9.5,
				doorZ = z,
				isNorthRow = false,
				isOutdoor = true,
				floor = 0,
			}
		end

		-- Wing 1: cols 0 & 1 (LOT 01..06); Wing 2 West Annex: cols 2 & 3 (LOT 07..12)
		local col = math.floor(meta.index / 3)
		local row = meta.index % 3
		local annexGap = if col >= 2 then 6 else 0
		local x = -60 - col * 21 - annexGap
		local z = -21 + row * 21
		return {
			x = x,
			y = 0,
			z = z,
			doorX = x + 9.5,
			doorZ = z,
			isNorthRow = false,
			isOutdoor = true,
			floor = 0,
		}
	end

	-- Indoor floor: 6 spacious rooms (index 0..2 = North row, index 3..5 = South row)
	local isNorth = meta.index < 3
	local col = meta.index % 3
	local x = -26 + col * 30
	local z = if isNorth then -21 else 21
	local y = (meta.floor - 1) * Layout.FLOOR_HEIGHT
	return {
		x = x,
		y = y,
		z = z,
		doorX = x,
		doorZ = if isNorth then -8 else 8,
		isNorthRow = isNorth,
		isOutdoor = false,
		floor = meta.floor,
	}
end

-- Manhattan waypoints (in local plot Vector3/table coords) for a Courier Cat traveling slot A -> slot B
function Layout.buildCourierWaypoints(fromSlotId: string, toSlotId: string): { { x: number, y: number, z: number } }
	local a = Layout.getSlotLocalPos(fromSlotId)
	local b = Layout.getSlotLocalPos(toSlotId)
	local aFloor = if a.isOutdoor then 1 else a.floor
	local bFloor = if b.isOutdoor then 1 else b.floor
	local pts = {}

	local function push(x: number, y: number, z: number)
		table.insert(pts, { x = x, y = y, z = z })
	end

	local NORTH_AISLE_X = -95
	local function pushOutdoorExit(p: any)
		if p.z < -36 then
			push(NORTH_AISLE_X, 0, p.doorZ)
			push(NORTH_AISLE_X, 0, Layout.HALLWAY_Z)
			push(Layout.YARD_LANE_X, 0, Layout.HALLWAY_Z)
		else
			push(Layout.YARD_LANE_X, 0, p.doorZ)
			push(Layout.YARD_LANE_X, 0, Layout.HALLWAY_Z)
		end
	end
	local function pushOutdoorEntry(p: any)
		if p.z < -36 then
			push(Layout.YARD_LANE_X, 0, Layout.HALLWAY_Z)
			push(NORTH_AISLE_X, 0, Layout.HALLWAY_Z)
			push(NORTH_AISLE_X, 0, p.doorZ)
		else
			push(Layout.YARD_LANE_X, 0, Layout.HALLWAY_Z)
			push(Layout.YARD_LANE_X, 0, p.doorZ)
		end
	end

	if aFloor == bFloor then
		local fy = (aFloor - 1) * Layout.FLOOR_HEIGHT
		push(a.x, fy, a.z)
		push(a.doorX, fy, a.doorZ)
		if a.isOutdoor and not b.isOutdoor then
			pushOutdoorExit(a)
			push(Layout.LOBBY_DOOR_X, 0, Layout.HALLWAY_Z)
			push(b.doorX, 0, Layout.HALLWAY_Z)
		elseif not a.isOutdoor and b.isOutdoor then
			push(a.doorX, fy, Layout.HALLWAY_Z)
			push(Layout.LOBBY_DOOR_X, 0, Layout.HALLWAY_Z)
			pushOutdoorEntry(b)
		elseif a.isOutdoor and b.isOutdoor then
			if a.z < -36 and b.z < -36 then
				push(NORTH_AISLE_X, 0, a.doorZ)
				push(NORTH_AISLE_X, 0, b.doorZ)
			else
				pushOutdoorExit(a)
				pushOutdoorEntry(b)
			end
		else
			push(a.doorX, fy, Layout.HALLWAY_Z)
			push(b.doorX, fy, Layout.HALLWAY_Z)
		end
		push(b.doorX, fy, b.doorZ)
		push(b.x, fy, b.z)
		return pts
	end

	-- Cross-floor delivery via Twin Glass Elevators!
	local yA = (aFloor - 1) * Layout.FLOOR_HEIGHT
	local yB = (bFloor - 1) * Layout.FLOOR_HEIGHT
	local elevZ = if a.isNorthRow or (not a.isOutdoor and b.isNorthRow)
		then Layout.ELEVATOR_Z_NORTH
		else Layout.ELEVATOR_Z_SOUTH

	push(a.x, yA, a.z)
	push(a.doorX, yA, a.doorZ)
	if a.isOutdoor then
		pushOutdoorExit(a)
	end
	push(a.doorX, yA, Layout.HALLWAY_Z)
	push(Layout.ELEVATOR_X - 4, yA, Layout.HALLWAY_Z)
	push(Layout.ELEVATOR_X, yA, elevZ)
	push(Layout.ELEVATOR_X, yB, elevZ)
	push(Layout.ELEVATOR_X - 4, yB, Layout.HALLWAY_Z)
	if b.isOutdoor then
		pushOutdoorEntry(b)
	else
		push(b.doorX, yB, Layout.HALLWAY_Z)
	end
	push(b.doorX, yB, b.doorZ)
	push(b.x, yB, b.z)
	return pts
end

return Layout
