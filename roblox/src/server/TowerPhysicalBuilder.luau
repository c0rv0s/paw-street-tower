--!strict
-- Paw Street Tower — Expanded Walkable 20-Floor Skyscraper, Windows, Amenity Wing & Rooftop Party Builder

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Catalog = require(Shared:WaitForChild("Catalog"))
local Layout = require(Shared:WaitForChild("Layout"))
local SimEngine = require(Shared:WaitForChild("SimEngine"))

local TowerPhysicalBuilder = {}

-- Preserves each plot's decorative empty-lot garden so it restores cleanly if a player leaves
local savedGardens: { [number]: Instance } = {}

local FLOOR_PALETTES = {
	{ wall = Color3.fromRGB(168, 224, 212), carpet = Color3.fromRGB(255, 248, 220), trim = Color3.fromRGB(252, 224, 152) },
	{ wall = Color3.fromRGB(178, 218, 248), carpet = Color3.fromRGB(240, 248, 255), trim = Color3.fromRGB(154, 206, 246) },
	{ wall = Color3.fromRGB(248, 198, 218), carpet = Color3.fromRGB(255, 242, 247), trim = Color3.fromRGB(246, 166, 198) },
	{ wall = Color3.fromRGB(208, 196, 248), carpet = Color3.fromRGB(245, 242, 255), trim = Color3.fromRGB(182, 166, 244) },
	{ wall = Color3.fromRGB(252, 214, 168), carpet = Color3.fromRGB(255, 247, 234), trim = Color3.fromRGB(248, 186, 118) },
}

local function makePart(
	parent: Instance,
	name: string,
	size: Vector3,
	cf: CFrame,
	color: Color3,
	mat: Enum.Material?,
	trans: number?,
	collide: boolean?,
	shape: Enum.PartType?
): Part
	local p = Instance.new("Part")
	p.Name = name
	p.Anchored = true
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = mat or Enum.Material.SmoothPlastic
	p.Transparency = trans or 0
	p.CanCollide = if collide ~= nil then collide else true
	if shape then
		p.Shape = shape
	end
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Parent = parent
	return p
end

local function makePottedPlant(parent: Instance, cf: CFrame)
	makePart(parent, "Pot", Vector3.new(2.2, 2.2, 2.2), cf * CFrame.new(0, 1.1, 0), Color3.fromRGB(224, 122, 95))
	makePart(parent, "PlantLeaf", Vector3.new(3.4, 3.2, 3.4), cf * CFrame.new(0, 3.2, 0), Color3.fromRGB(74, 222, 128), nil, 0, false, Enum.PartType.Ball)
end

local function makeRoomPlaque(parent: Instance, cf: CFrame, text: string, bgColor: Color3, textColor: Color3)
	local board = makePart(parent, "AmenitySign", Vector3.new(11.5, 2.4, 0.35), cf, bgColor, Enum.Material.SmoothPlastic, 0, false)
	for _, face in ipairs({ Enum.NormalId.Front, Enum.NormalId.Back }) do
		local sg = Instance.new("SurfaceGui")
		sg.Face = face
		sg.Parent = board
		local lbl = Instance.new("TextLabel")
		lbl.Size = UDim2.fromScale(1, 1)
		lbl.BackgroundTransparency = 1
		lbl.Font = Enum.Font.GothamBlack
		lbl.TextScaled = true
		lbl.TextColor3 = textColor
		lbl.Text = text
		lbl.Parent = sg
	end
end

local function createSlotBillboard(anchorPart: BasePart, slotId: string, ownerUserId: number): BillboardGui
	local bb = Instance.new("BillboardGui")
	bb.Name = "SlotTag"
	bb.Adornee = anchorPart
	bb.Size = UDim2.fromOffset(180, 52)
	bb.StudsOffset = Vector3.new(0, 8.2, 0)
	bb.AlwaysOnTop = true
	bb.MaxDistance = 280
	bb.Parent = anchorPart

	local card = Instance.new("Frame")
	card.Name = "Card"
	card.Size = UDim2.fromScale(1, 1)
	card.BackgroundColor3 = Color3.fromRGB(255, 253, 245)
	card.BackgroundTransparency = 0.06
	card.Parent = bb

	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(0, 8)
	corner.Parent = card

	local stroke = Instance.new("UIStroke")
	stroke.Name = "Stroke"
	stroke.Color = Color3.fromRGB(217, 119, 6)
	stroke.Thickness = 2
	stroke.Parent = card

	local title = Instance.new("TextLabel")
	title.Name = "Title"
	title.Size = UDim2.new(1, -12, 0, 22)
	title.Position = UDim2.fromOffset(6, 3)
	title.BackgroundTransparency = 1
	title.Font = Enum.Font.GothamBold
	title.TextSize = 13
	title.TextXAlignment = Enum.TextXAlignment.Left
	title.TextColor3 = Color3.fromRGB(45, 36, 27)
	title.TextTruncate = Enum.TextTruncate.AtEnd
	title.Text = slotId
	title.Parent = card

	local sub = Instance.new("TextLabel")
	sub.Name = "Sub"
	sub.Size = UDim2.new(1, -12, 0, 20)
	sub.Position = UDim2.fromOffset(6, 26)
	sub.BackgroundTransparency = 1
	sub.Font = Enum.Font.GothamMedium
	sub.TextSize = 12
	sub.TextXAlignment = Enum.TextXAlignment.Left
	sub.TextColor3 = Color3.fromRGB(100, 90, 78)
	sub.TextTruncate = Enum.TextTruncate.AtEnd
	sub.Text = ""
	sub.Parent = card

	local rateLbl = Instance.new("TextLabel")
	rateLbl.Name = "Rate"
	rateLbl.Size = UDim2.new(0.45, -6, 0, 20)
	rateLbl.Position = UDim2.new(0.55, 0, 0, 26)
	rateLbl.BackgroundTransparency = 1
	rateLbl.Font = Enum.Font.GothamBold
	rateLbl.TextSize = 12
	rateLbl.TextXAlignment = Enum.TextXAlignment.Right
	rateLbl.TextColor3 = Color3.fromRGB(5, 150, 105)
	rateLbl.Text = ""
	rateLbl.Parent = card

	bb:SetAttribute("OwnerUserId", ownerUserId)
	return bb
end

-- Build 3D furniture/machinery inside a yard pad or expanded indoor room!
local function buildNodeProps(parent: Instance, origin: CFrame, pos: any, node: any)
	local bp = Catalog.BLUEPRINTS[node.blueprintId]
	if not bp then
		return
	end
	local accent = Catalog.hexToColor3(bp.colorHex)
	local baseCF = origin * CFrame.new(pos.x, pos.y + 0.8, pos.z)

	if bp.kind == "IMPORTER" then
		local silo = makePart(parent, "Silo", Vector3.new(11.5, 8.8, 8.8), baseCF * CFrame.new(-2.4, 5.75, -1.8) * CFrame.Angles(0, 0, math.rad(90)), accent, nil, 0, true, Enum.PartType.Cylinder)
		local _ = silo
		makePart(parent, "SiloCap", Vector3.new(9.6, 1.4, 9.6), baseCF * CFrame.new(-2.4, 11.8, -1.8), Color3.fromRGB(248, 245, 236))
		makePart(parent, "LoadingCrate", Vector3.new(5.4, 3.8, 5.4), baseCF * CFrame.new(4.4, 1.9, 2.8), Color3.fromRGB(218, 175, 118), Enum.Material.Wood)
	elseif bp.kind == "GENERATOR" then
		makePart(parent, "ReactorBase", Vector3.new(10.5, 2.2, 10.5), baseCF * CFrame.new(0, 1.1, 0), Color3.fromRGB(80, 92, 110))
		makePart(parent, "ReactorCore", Vector3.new(9.8, 5.8, 5.8), baseCF * CFrame.new(0, 6.2, 0) * CFrame.Angles(0, 0, math.rad(90)), Color3.fromRGB(56, 224, 255), Enum.Material.Neon, 0, true, Enum.PartType.Cylinder)
		local ring = makePart(parent, "SpinRing", Vector3.new(10.2, 1.2, 10.2), baseCF * CFrame.new(0, 7.4, 0), Color3.fromRGB(250, 204, 21), Enum.Material.Neon, 0.15, false)
		ring:SetAttribute("AnimTag", "SpinRing")
	elseif bp.kind == "WAREHOUSE" then
		for rx = -5.5, 5.5, 5.5 do
			for ry = 0, 2 do
				local boxCol = if (ry + math.floor(rx)) % 2 == 0 then Color3.fromRGB(219, 176, 122) else accent
				makePart(parent, "CatBox", Vector3.new(4.0, 3.2, 4.0), baseCF * CFrame.new(rx, 1.6 + ry * 3.3, -4.0), boxCol)
			end
		end
	elseif bp.kind == "AI_HUB" then
		local isOracle = bp.aiTier == 2
		makePart(parent, "AiPedestal", Vector3.new(12, 2.0, 12), baseCF * CFrame.new(0, 1.0, 0), Color3.fromRGB(36, 46, 62))
		local pillar = makePart(
			parent,
			"AiCore",
			Vector3.new(if isOracle then 6.5 else 5.0, if isOracle then 12.2 else 9.6, if isOracle then 6.5 else 5.0),
			baseCF * CFrame.new(0, if isOracle then 7.6 else 6.2, 0),
			accent,
			Enum.Material.Neon,
			0.1
		)
		pillar:SetAttribute("AnimTag", "SpinRing")
		for _, angle in ipairs({ 0, 90, 180, 270 }) do
			local rad = math.rad(angle)
			makePart(parent, "AiDesk", Vector3.new(4.5, 2.6, 2.4), baseCF * CFrame.Angles(0, rad, 0) * CFrame.new(0, 1.3, 8.0), Color3.fromRGB(242, 246, 252))
		end
	else
		-- Spacious indoor PROCESSOR / SELLER desks (wider spacing inside 28x25 rooms!)
		local desks = Catalog.getVisibleCatCount(node)
		local deskCols = { -8.5, 0, 8.5 }
		local deskRows = { -5.2, 5.2 }
		local placed = 0
		for _, rz in ipairs(deskRows) do
			for _, rx in ipairs(deskCols) do
				placed += 1
				if placed <= desks then
					local dCF = baseCF * CFrame.new(rx, 0, rz)
					makePart(parent, "Desk", Vector3.new(5.2, 2.4, 3.0), dCF * CFrame.new(0, 1.2, 0), Color3.fromRGB(246, 236, 218))
					makePart(parent, "Monitor", Vector3.new(3.0, 2.1, 0.5), dCF * CFrame.new(0, 3.45, -0.65), Color3.fromRGB(38, 46, 60))
					makePart(parent, "Screen", Vector3.new(2.6, 1.6, 0.16), dCF * CFrame.new(0, 3.45, -0.35), accent, Enum.Material.Neon, 0.05, false)
					makePart(parent, "Trim", Vector3.new(5.2, 0.45, 0.2), dCF * CFrame.new(0, 2.1, 1.55), accent, nil, 0, false)
				end
			end
		end
		-- Corner plant & side-partition whiteboard (keeps North panoramic glass windows 100% unobstructed!)
		if node.level >= 2 then
			makePottedPlant(parent, baseCF * CFrame.new(11.2, 0.3, -9.5))
		end
		makePart(parent, "WallBoard", Vector3.new(0.4, 4.4, 9.8), baseCF * CFrame.new(-13.4, 7.6, 0), accent, Enum.Material.SmoothPlastic, 0, false)
		makePart(parent, "WallBoardInner", Vector3.new(0.46, 3.6, 9.0), baseCF * CFrame.new(-13.35, 7.6, 0), Color3.fromRGB(255, 253, 246), Enum.Material.SmoothPlastic, 0, false)
	end
end

-- Build real sunlit framed glass windows around a floor's exterior walls!
local function buildWindowedExterior(floorFolder: Instance, origin: CFrame, fy: number, f: number, wallH: number, pal: any)
	local cx = Layout.BUILDING_CENTER_X -- 15
	local bw = Layout.BUILDING_W -- 112 (x: -41 .. +71)
	local bd = Layout.BUILDING_D -- 72 (z: -36 .. +36)
	local zN = -bd * 0.5 + 0.6 -- -35.4
	local zS = bd * 0.5 - 0.6 -- +35.4
	local xW = Layout.BUILDING_MIN_X + 0.6 -- -40.4
	local xE = Layout.BUILDING_MAX_X - 0.6 -- +70.4

	local glassCol = Color3.fromRGB(186, 234, 255)
	local frameCol = Color3.fromRGB(255, 255, 255)

	-- 1. NORTH EXTERIOR WALL WITH 4 LARGE FRAMED PANORAMIC GLASS WINDOWS!
	local sillH = 5.0
	local topH = 3.6
	local winH = wallH - sillH - topH
	local winMidY = fy + 1.0 + sillH + winH * 0.5

	makePart(floorFolder, "NorthWainscot", Vector3.new(bw, sillH, Layout.WALL_THICK), origin * CFrame.new(cx, fy + 1.0 + sillH * 0.5, zN), pal.wall)
	makePart(floorFolder, "NorthLintel", Vector3.new(bw, topH, Layout.WALL_THICK), origin * CFrame.new(cx, fy + 1.0 + wallH - topH * 0.5, zN), pal.wall)
	makePart(floorFolder, "NorthTrim", Vector3.new(bw + 0.8, 0.7, 1.7), origin * CFrame.new(cx, fy + 1.0 + wallH + 0.2, zN), frameCol)

	-- Solid vertical piers flanking each room window
	for _, pierX in ipairs({ -39.5, -11, 19, 49, 69.5 }) do
		local pw = if math.abs(pierX) > 35 then 4.0 else 5.2
		makePart(floorFolder, "NorthPier", Vector3.new(pw, winH, Layout.WALL_THICK), origin * CFrame.new(pierX, winMidY, zN), pal.wall)
	end
	-- Sunlit framed glass window panes & white mullions behind all 3 production rooms + East Amenity Room!
	local northWindows = {
		{ x = -25.5, w = 23.8 },
		{ x = 4.0, w = 24.8 },
		{ x = 34.0, w = 24.8 },
		{ x = 59.5, w = 15.8 },
	}
	for _, nw in ipairs(northWindows) do
		makePart(floorFolder, "NorthWinGlass", Vector3.new(nw.w, winH, 0.45), origin * CFrame.new(nw.x, winMidY, zN), glassCol, Enum.Material.Glass, 0.52, true)
		makePart(floorFolder, "NorthWinSill", Vector3.new(nw.w + 1.2, 0.65, 1.85), origin * CFrame.new(nw.x, fy + 1.0 + sillH + 0.25, zN), frameCol)
		makePart(floorFolder, "NorthMullV", Vector3.new(0.55, winH, 0.7), origin * CFrame.new(nw.x, winMidY, zN), frameCol, nil, 0, false)
		makePart(floorFolder, "NorthMullH", Vector3.new(nw.w, 0.45, 0.7), origin * CFrame.new(nw.x, winMidY + winH * 0.18, zN), frameCol, nil, 0, false)
	end

	-- 2. SOUTH EXTERIOR WALL (LOW PARAPET + PANORAMIC GLASS FACADE WITH CRISP MULLIONS!)
	makePart(floorFolder, "WallSouthLow", Vector3.new(bw, 3.8, Layout.WALL_THICK), origin * CFrame.new(cx, fy + 2.9, zS), pal.trim)
	makePart(floorFolder, "SouthSill", Vector3.new(bw + 0.6, 0.55, 1.6), origin * CFrame.new(cx, fy + 4.95, zS), frameCol)
	makePart(floorFolder, "WallSouthGlass", Vector3.new(bw - 2, wallH - 4.2, 0.45), origin * CFrame.new(cx, fy + 5.1 + (wallH - 4.2) * 0.5, zS), glassCol, Enum.Material.Glass, 0.76, true)
	for _, mx in ipairs({ -40, -11, 19, 49, 70 }) do
		makePart(floorFolder, "SouthMullion", Vector3.new(0.7, wallH - 4.2, 0.85), origin * CFrame.new(mx, fy + 5.1 + (wallH - 4.2) * 0.5, zS), frameCol, nil, 0, false)
	end

	-- 3. WEST EXTERIOR WALL WITH FRAMED WINDOWS (OPEN LOBBY DOOR ON FLOOR 1!)
	for _, wz in ipairs({ -22, 22 }) do
		makePart(floorFolder, "WestWainscot", Vector3.new(Layout.WALL_THICK, sillH, 27), origin * CFrame.new(xW, fy + 1.0 + sillH * 0.5, wz), pal.wall)
		makePart(floorFolder, "WestLintel", Vector3.new(Layout.WALL_THICK, topH, 27), origin * CFrame.new(xW, fy + 1.0 + wallH - topH * 0.5, wz), pal.wall)
		makePart(floorFolder, "WestWinGlass", Vector3.new(0.45, winH, 18), origin * CFrame.new(xW, winMidY, wz), glassCol, Enum.Material.Glass, 0.54, true)
		makePart(floorFolder, "WestWinSill", Vector3.new(1.8, 0.6, 19), origin * CFrame.new(xW, fy + 1.0 + sillH + 0.25, wz), frameCol)
		makePart(floorFolder, "WestMullV", Vector3.new(0.7, winH, 0.5), origin * CFrame.new(xW, winMidY, wz), frameCol, nil, 0, false)
		makePart(floorFolder, "WestPierA", Vector3.new(Layout.WALL_THICK, winH, 4.5), origin * CFrame.new(xW, winMidY, wz - 11.2), pal.wall)
		makePart(floorFolder, "WestPierB", Vector3.new(Layout.WALL_THICK, winH, 4.5), origin * CFrame.new(xW, winMidY, wz + 11.2), pal.wall)
	end
	if f > 1 then
		-- Upper floors get a sunlit hallway overlook window on West wall!
		makePart(floorFolder, "WestHallWainscot", Vector3.new(Layout.WALL_THICK, sillH, 17), origin * CFrame.new(xW, fy + 1.0 + sillH * 0.5, 0), pal.wall)
		makePart(floorFolder, "WestHallGlass", Vector3.new(0.45, wallH - sillH, 17), origin * CFrame.new(xW, fy + 1.0 + sillH + (wallH - sillH) * 0.5, 0), glassCol, Enum.Material.Glass, 0.54, true)
	end

	-- 4. EAST EXTERIOR WALL (OPEN ELEVATOR HALLWAY + WINDOWS FOR BOTH AMENITY SUITES!)
	for _, ez in ipairs({ -22, 22 }) do
		makePart(floorFolder, "EastWainscot", Vector3.new(Layout.WALL_THICK, sillH, 27), origin * CFrame.new(xE, fy + 1.0 + sillH * 0.5, ez), pal.wall)
		makePart(floorFolder, "EastLintel", Vector3.new(Layout.WALL_THICK, topH, 27), origin * CFrame.new(xE, fy + 1.0 + wallH - topH * 0.5, ez), pal.wall)
		makePart(floorFolder, "EastWinGlass", Vector3.new(0.45, winH, 18), origin * CFrame.new(xE, winMidY, ez), glassCol, Enum.Material.Glass, 0.54, true)
		makePart(floorFolder, "EastWinSill", Vector3.new(1.8, 0.6, 19), origin * CFrame.new(xE, fy + 1.0 + sillH + 0.25, ez), frameCol)
		makePart(floorFolder, "EastMullV", Vector3.new(0.7, winH, 0.5), origin * CFrame.new(xE, winMidY, ez), frameCol, nil, 0, false)
		makePart(floorFolder, "EastPierA", Vector3.new(Layout.WALL_THICK, winH, 4.5), origin * CFrame.new(xE, winMidY, ez - 11.2), pal.wall)
		makePart(floorFolder, "EastPierB", Vector3.new(Layout.WALL_THICK, winH, 4.5), origin * CFrame.new(xE, winMidY, ez + 11.2), pal.wall)
	end
end

-- Build 2 themed walkable non-production Amenity Rooms on the East Wing of EVERY floor!
local function buildAmenitySuite(parent: Instance, origin: CFrame, fy: number, isNorth: boolean, theme: string)
	local ax = Layout.AMENITY_CENTER_X -- 60
	local az = if isNorth then -21 else 21
	local aw = Layout.AMENITY_W -- 20
	local ad = Layout.ROOM_D -- 25
	local dir = if isNorth then -1 else 1
	local baseCF = origin * CFrame.new(ax, fy + 1.1, az)

	-- Decorative low hallway framing wall with wide walkable entrance
	local hallZ = if isNorth then ad * 0.5 else -ad * 0.5
	makePart(parent, "AmenityDoorL", Vector3.new(4.5, 7.5, 0.8), baseCF * CFrame.new(-7.6, 3.75, hallZ), Color3.fromRGB(168, 224, 212))
	makePart(parent, "AmenityDoorR", Vector3.new(4.5, 7.5, 0.8), baseCF * CFrame.new(7.6, 3.75, hallZ), Color3.fromRGB(168, 224, 212))

	if theme == "LOBBY" then
		makePart(parent, "LobbyFloor", Vector3.new(aw, 0.22, ad), baseCF, Color3.fromRGB(255, 248, 231))
		makePart(parent, "ReceptionDesk", Vector3.new(11.5, 3.6, 3.2), baseCF * CFrame.new(0, 1.9, -2.5), Color3.fromRGB(245, 158, 11))
		makePart(parent, "DeskTop", Vector3.new(12.2, 0.5, 3.8), baseCF * CFrame.new(0, 3.9, -2.5), Color3.fromRGB(255, 255, 255))
		makePart(parent, "WaitingSofa", Vector3.new(10.5, 2.0, 3.6), baseCF * CFrame.new(0, 1.1, 6.2), Color3.fromRGB(56, 189, 248))
		makePart(parent, "SofaBack", Vector3.new(10.5, 2.2, 1.0), baseCF * CFrame.new(0, 2.6, 7.6), Color3.fromRGB(14, 165, 233))
		makePottedPlant(parent, baseCF * CFrame.new(-7.2, 0.1, -8.5))
		makePottedPlant(parent, baseCF * CFrame.new(7.2, 0.1, -8.5))
		makeRoomPlaque(parent, baseCF * CFrame.new(0, 9.2, hallZ), "🐾 LOBBY RECEPTION", Color3.fromRGB(254, 243, 199), Color3.fromRGB(146, 64, 14))
	elseif theme == "ESPRESSO" then
		makePart(parent, "CafeFloor", Vector3.new(aw, 0.22, ad), baseCF, Color3.fromRGB(254, 243, 220))
		-- Oak Espresso Bar Counter
		makePart(parent, "EspressoCounter", Vector3.new(12.8, 3.6, 3.4), baseCF * CFrame.new(0, 1.9, 5.2 * dir), Color3.fromRGB(184, 122, 75), Enum.Material.Wood)
		makePart(parent, "CounterTop", Vector3.new(13.4, 0.45, 4.0), baseCF * CFrame.new(0, 3.9, 5.2 * dir), Color3.fromRGB(255, 248, 235))
		-- Chrome Espresso Machine + Golden Trim
		makePart(parent, "EspressoMachine", Vector3.new(4.2, 2.4, 2.2), baseCF * CFrame.new(-3.0, 5.2, 5.2 * dir), Color3.fromRGB(148, 163, 184), Enum.Material.Metal)
		makePart(parent, "EspressoGlow", Vector3.new(3.6, 0.6, 2.3), baseCF * CFrame.new(-3.0, 6.0, 5.2 * dir), Color3.fromRGB(245, 158, 11), Enum.Material.Neon, 0, false)
		-- Glass Pastry Display Case + Pink & Gold Donuts!
		makePart(parent, "PastryCase", Vector3.new(3.8, 2.0, 2.2), baseCF * CFrame.new(3.0, 5.0, 5.2 * dir), Color3.fromRGB(224, 242, 254), Enum.Material.Glass, 0.48, false)
		makePart(parent, "DonutPink", Vector3.new(1.1, 0.5, 1.1), baseCF * CFrame.new(2.2, 4.35, 5.2 * dir), Color3.fromRGB(244, 114, 182), nil, 0, false, Enum.PartType.Ball)
		makePart(parent, "DonutGold", Vector3.new(1.1, 0.5, 1.1), baseCF * CFrame.new(3.7, 4.35, 5.2 * dir), Color3.fromRGB(251, 191, 36), nil, 0, false, Enum.PartType.Ball)
		-- 3 Coral Barstools + Bistro Table
		for _, sx in ipairs({ -4.2, 0, 4.2 }) do
			makePart(parent, "Stool", Vector3.new(2.0, 2.2, 2.0), baseCF * CFrame.new(sx, 1.2, 1.6 * dir), Color3.fromRGB(249, 115, 22))
		end
		makePart(parent, "BistroTop", Vector3.new(4.4, 0.35, 4.4), baseCF * CFrame.new(-3.2, 2.9, -5.2 * dir), Color3.fromRGB(255, 255, 255))
		makePart(parent, "BistroLeg", Vector3.new(0.7, 2.8, 0.7), baseCF * CFrame.new(-3.2, 1.4, -5.2 * dir), Color3.fromRGB(71, 85, 105))
		makePottedPlant(parent, baseCF * CFrame.new(6.8, 0.1, -7.8 * dir))
		makeRoomPlaque(parent, baseCF * CFrame.new(0, 9.2, hallZ), "☕ ESPRESSO BAR", Color3.fromRGB(255, 237, 213), Color3.fromRGB(154, 52, 18))
	elseif theme == "MEETING" then
		makePart(parent, "MeetingFloor", Vector3.new(aw, 0.22, ad), baseCF, Color3.fromRGB(232, 244, 252))
		makePart(parent, "MeetingRug", Vector3.new(14.5, 0.12, 18.0), baseCF * CFrame.new(0, 0.14, 0), Color3.fromRGB(186, 230, 253), nil, 0, false)
		-- Polished Walnut Conference Table
		makePart(parent, "ConfTable", Vector3.new(6.4, 0.55, 14.5), baseCF * CFrame.new(0, 3.0, 0), Color3.fromRGB(139, 94, 60), Enum.Material.Wood)
		makePart(parent, "ConfLegA", Vector3.new(3.0, 2.8, 1.2), baseCF * CFrame.new(0, 1.4, -4.8), Color3.fromRGB(71, 85, 105))
		makePart(parent, "ConfLegB", Vector3.new(3.0, 2.8, 1.2), baseCF * CFrame.new(0, 1.4, 4.8), Color3.fromRGB(71, 85, 105))
		-- 6 Executive Meeting Chairs
		for _, cx in ipairs({ -4.8, 4.8 }) do
			for _, cz in ipairs({ -4.6, 0, 4.6 }) do
				makePart(parent, "MeetingChair", Vector3.new(2.2, 2.3, 2.2), baseCF * CFrame.new(cx, 1.25, cz), Color3.fromRGB(14, 165, 233))
			end
		end
		-- Presentation Monitor on West Partition Wall showing rising green stonks!
		makePart(parent, "BoardTV", Vector3.new(0.5, 4.8, 9.2), baseCF * CFrame.new(-9.5, 7.2, 0), Color3.fromRGB(30, 41, 59), nil, 0, false)
		makePart(parent, "BoardScreen", Vector3.new(0.58, 3.8, 8.2), baseCF * CFrame.new(-9.42, 7.2, 0), Color3.fromRGB(34, 197, 94), Enum.Material.Neon, 0, false)
		makeRoomPlaque(parent, baseCF * CFrame.new(0, 9.2, hallZ), "📊 MEETING ROOM", Color3.fromRGB(224, 242, 254), Color3.fromRGB(12, 74, 110))
	elseif theme == "BREAK" then
		makePart(parent, "BreakFloor", Vector3.new(aw, 0.22, ad), baseCF, Color3.fromRGB(253, 242, 248))
		-- Mint Fridge + Snack Counter + Microwave
		makePart(parent, "MintFridge", Vector3.new(4.0, 7.2, 3.6), baseCF * CFrame.new(-5.4, 3.7, 8.2 * dir), Color3.fromRGB(110, 231, 183))
		makePart(parent, "SnackCounter", Vector3.new(7.4, 3.6, 3.4), baseCF * CFrame.new(2.2, 1.9, 8.2 * dir), Color3.fromRGB(255, 248, 235))
		makePart(parent, "Microwave", Vector3.new(3.0, 1.8, 2.0), baseCF * CFrame.new(2.2, 4.6, 8.2 * dir), Color3.fromRGB(71, 85, 105))
		-- Plush Pink Sofa + Coffee Table
		makePart(parent, "SofaSeat", Vector3.new(10.5, 1.9, 3.8), baseCF * CFrame.new(1.0, 1.1, -5.6 * dir), Color3.fromRGB(249, 168, 212))
		makePart(parent, "SofaBack", Vector3.new(10.5, 2.2, 1.1), baseCF * CFrame.new(1.0, 2.6, -7.2 * dir), Color3.fromRGB(244, 114, 182))
		makePart(parent, "CoffeeTable", Vector3.new(6.5, 1.5, 3.2), baseCF * CFrame.new(1.0, 0.85, -1.0 * dir), Color3.fromRGB(212, 163, 115), Enum.Material.Wood)
		-- Cat Scratching Tower!
		makePart(parent, "CatPost", Vector3.new(5.6, 1.2, 1.2), baseCF * CFrame.new(-6.2, 2.9, -2.0 * dir) * CFrame.Angles(0, 0, math.rad(90)), Color3.fromRGB(212, 163, 115), Enum.Material.Wood, 0, true, Enum.PartType.Cylinder)
		makePart(parent, "CatPerch", Vector3.new(3.8, 0.6, 3.8), baseCF * CFrame.new(-6.2, 5.9, -2.0 * dir), Color3.fromRGB(254, 240, 138))
		makeRoomPlaque(parent, baseCF * CFrame.new(0, 9.2, hallZ), "🛋️ BREAK ROOM", Color3.fromRGB(252, 231, 243), Color3.fromRGB(157, 23, 77))
	else
		-- ZEN TEA & BONSAI LOUNGE
		makePart(parent, "ZenFloor", Vector3.new(aw, 0.22, ad), baseCF, Color3.fromRGB(236, 253, 245))
		makePart(parent, "TatamiMat", Vector3.new(14.5, 0.2, 16.5), baseCF * CFrame.new(0, 0.16, 0), Color3.fromRGB(217, 249, 157), nil, 0, false)
		makePart(parent, "TeaTable", Vector3.new(6.2, 1.5, 6.2), baseCF * CFrame.new(0, 0.9, 0), Color3.fromRGB(146, 64, 14), Enum.Material.Wood)
		makePart(parent, "Teapot", Vector3.new(1.4, 1.2, 1.4), baseCF * CFrame.new(0, 2.2, 0), Color3.fromRGB(16, 185, 129), nil, 0, false, Enum.PartType.Ball)
		makePottedPlant(parent, baseCF * CFrame.new(-6.0, 0.1, -8.2))
		makePottedPlant(parent, baseCF * CFrame.new(6.0, 0.1, 8.2))
		makeRoomPlaque(parent, baseCF * CFrame.new(0, 9.2, hallZ), "🍵 ZEN TEA LOUNGE", Color3.fromRGB(209, 250, 229), Color3.fromRGB(6, 95, 70))
	end
end

-- Build the celebratory 20th-Floor WALKABLE ROOFTOP SKY-BAR & POOL PARTY DECK!
local function buildRooftopPartyDeck(dyn: Instance, origin: CFrame, roofY: number)
	local roof = Instance.new("Folder")
	roof.Name = "RooftopParty"
	roof.Parent = dyn

	local cx = Layout.BUILDING_CENTER_X -- 15
	local bw = Layout.BUILDING_W -- 112
	local bd = Layout.BUILDING_D -- 72
	local baseCF = origin * CFrame.new(0, roofY, 0)

	-- 1. Warm Teak Sun-Deck + Crisp White Parapet Border
	makePart(roof, "TeakDeck", Vector3.new(bw + 2, 1.2, bd + 2), baseCF * CFrame.new(cx, 0.6, 0), Color3.fromRGB(212, 163, 115), Enum.Material.WoodPlanks)
	makePart(roof, "DeckTrim", Vector3.new(bw + 3.4, 0.9, bd + 3.4), baseCF * CFrame.new(cx, -0.2, 0), Color3.fromRGB(255, 253, 245))

	-- Translucent Glass Rooftop Safety Railings (walkable, open on East Elevator landing!)
	local railCol = Color3.fromRGB(186, 240, 255)
	makePart(roof, "RailN", Vector3.new(bw, 4.4, 0.5), baseCF * CFrame.new(cx, 3.4, -bd * 0.5), railCol, Enum.Material.Glass, 0.58)
	makePart(roof, "RailS", Vector3.new(bw, 4.4, 0.5), baseCF * CFrame.new(cx, 3.4, bd * 0.5), railCol, Enum.Material.Glass, 0.58)
	makePart(roof, "RailW", Vector3.new(0.5, 4.4, bd), baseCF * CFrame.new(Layout.BUILDING_MIN_X, 3.4, 0), railCol, Enum.Material.Glass, 0.58)
	makePart(roof, "RailEN", Vector3.new(0.5, 4.4, 24), baseCF * CFrame.new(Layout.BUILDING_MAX_X, 3.4, -24), railCol, Enum.Material.Glass, 0.58)
	makePart(roof, "RailES", Vector3.new(0.5, 4.4, 24), baseCF * CFrame.new(Layout.BUILDING_MAX_X, 3.4, 24), railCol, Enum.Material.Glass, 0.58)

	-- 2. SPARKLING TURQUOISE INFINITY POOL (West/South-West Terrace!)
	local poolX, poolZ, poolW, poolD = -14, 6, 42, 28
	makePart(roof, "PoolRim", Vector3.new(poolW + 4, 1.6, poolD + 4), baseCF * CFrame.new(poolX, 1.5, poolZ), Color3.fromRGB(255, 253, 248))
	makePart(roof, "PoolBed", Vector3.new(poolW, 0.9, poolD), baseCF * CFrame.new(poolX, 1.25, poolZ), Color3.fromRGB(2, 132, 199))
	local water = makePart(roof, "PoolWater", Vector3.new(poolW - 0.6, 0.75, poolD - 0.6), baseCF * CFrame.new(poolX, 2.05, poolZ), Color3.fromRGB(56, 232, 255), Enum.Material.Neon, 0.28, false)
	water:SetAttribute("AnimTag", "PoolWater")

	-- Bobbing Pink Flamingo & Yellow Duck Floaties!
	local flam = makePart(roof, "FlamingoFloatie", Vector3.new(5.2, 2.0, 5.2), baseCF * CFrame.new(poolX - 8, 2.8, poolZ - 3), Color3.fromRGB(255, 107, 157), nil, 0, false, Enum.PartType.Ball)
	flam:SetAttribute("AnimTag", "PoolFloatie")
	flam:SetAttribute("FloatPhase", 0)
	local duck = makePart(roof, "DuckFloatie", Vector3.new(4.4, 1.8, 4.4), baseCF * CFrame.new(poolX + 9, 2.75, poolZ + 4), Color3.fromRGB(253, 224, 71), nil, 0, false, Enum.PartType.Ball)
	duck:SetAttribute("AnimTag", "PoolFloatie")
	duck:SetAttribute("FloatPhase", 2.2)

	-- Striped Sun Loungers & Colorful Beach Umbrellas!
	local umbCols = { Color3.fromRGB(251, 113, 133), Color3.fromRGB(56, 189, 248), Color3.fromRGB(251, 191, 36) }
	for i, lx in ipairs({ -28, -14, 0 }) do
		makePart(roof, "LoungerBase", Vector3.new(5.2, 1.0, 9.5), baseCF * CFrame.new(lx, 1.6, -21), Color3.fromRGB(255, 255, 255))
		makePart(roof, "LoungerCushion", Vector3.new(4.4, 0.55, 8.6), baseCF * CFrame.new(lx, 2.3, -21), umbCols[i])
		if i ~= 2 then
			makePart(roof, "UmbrellaPole", Vector3.new(0.45, 9.6, 0.45), baseCF * CFrame.new(lx + 4.4, 5.8, -22), Color3.fromRGB(254, 243, 199), nil, 0, false)
			makePart(roof, "UmbrellaTop", Vector3.new(10.5, 1.4, 10.5), baseCF * CFrame.new(lx + 4.4, 10.6, -22), umbCols[i], nil, 0, false)
		end
	end

	-- 3. VIBEY NEON SKY-BAR PERGOLA & FESTIVE STRING LIGHTS (North-East Terrace!)
	local barX, barZ = 38, -14
	for _, px in ipairs({ barX - 16, barX + 16 }) do
		for _, pz in ipairs({ barZ - 12, barZ + 12 }) do
			makePart(roof, "PergolaPost", Vector3.new(1.3, 13.5, 1.3), baseCF * CFrame.new(px, 7.8, pz), Color3.fromRGB(124, 74, 45), Enum.Material.Wood)
		end
	end
	for bz = barZ - 12, barZ + 12, 6 do
		makePart(roof, "PergolaBeam", Vector3.new(34, 0.9, 1.0), baseCF * CFrame.new(barX, 14.6, bz), Color3.fromRGB(146, 87, 54), Enum.Material.Wood)
	end
	makePart(roof, "BarCounter", Vector3.new(24, 4.2, 4.2), baseCF * CFrame.new(barX, 3.2, barZ - 3.5), Color3.fromRGB(51, 65, 85))
	makePart(roof, "BarTop", Vector3.new(25.2, 0.6, 5.0), baseCF * CFrame.new(barX, 5.5, barZ - 3.5), Color3.fromRGB(254, 243, 199))
	makePart(roof, "BarNeonStrip", Vector3.new(23.5, 0.6, 0.45), baseCF * CFrame.new(barX, 4.8, barZ - 1.25), Color3.fromRGB(244, 114, 182), Enum.Material.Neon, 0, false)

	-- Glowing Neon "PAW SKY BAR" Marquee Sign!
	makeRoomPlaque(roof, baseCF * CFrame.new(barX, 11.4, barZ - 12.2), "🌴 PAW SKY BAR 🍸", Color3.fromRGB(15, 23, 42), Color3.fromRGB(56, 232, 255))

	-- 5 Coral Barstools
	for sx = barX - 9, barX + 9, 4.5 do
		makePart(roof, "BarStool", Vector3.new(2.2, 3.0, 2.2), baseCF * CFrame.new(sx, 2.6, barZ + 1.5), Color3.fromRGB(251, 113, 133))
	end

	-- 10 Glowing Festoon String-Light Party Bulbs draped across the rooftop!
	local bulbCols = {
		Color3.fromRGB(254, 240, 138),
		Color3.fromRGB(249, 168, 212),
		Color3.fromRGB(103, 232, 249),
		Color3.fromRGB(167, 243, 208),
	}
	for i = 1, 10 do
		local t = (i - 1) / 9
		local bx = -8 + t * 62
		local bz = -27 + math.sin(t * math.pi) * 6.5
		local by = 13.6 - math.sin(t * math.pi) * 2.2
		local bulb = makePart(roof, "PartyBulb_" .. tostring(i), Vector3.new(1.4, 1.4, 1.4), baseCF * CFrame.new(bx, by, bz), bulbCols[((i - 1) % #bulbCols) + 1], Enum.Material.Neon, 0, false, Enum.PartType.Ball)
		bulb:SetAttribute("AnimTag", "PartyBulb")
		bulb:SetAttribute("BulbIndex", i)
	end

	-- 4. DJ BOOTH & PULSING NEON DANCE FLOOR (South-East Terrace!)
	local djX, djZ = 38, 18
	makePart(roof, "DanceBase", Vector3.new(28, 0.45, 20), baseCF * CFrame.new(djX, 1.35, djZ), Color3.fromRGB(49, 46, 129))
	local tileCols = {
		Color3.fromRGB(244, 114, 182),
		Color3.fromRGB(56, 189, 248),
		Color3.fromRGB(251, 191, 36),
		Color3.fromRGB(52, 211, 153),
	}
	local tileIdx = 0
	for tx = 0, 3 do
		for tz = 0, 2 do
			tileIdx += 1
			local tile = makePart(
				roof,
				"DanceTile_" .. tostring(tileIdx),
				Vector3.new(5.6, 0.25, 5.4),
				baseCF * CFrame.new(djX - 9.2 + tx * 6.1, 1.68, djZ - 5.8 + tz * 5.8),
				tileCols[((tx + tz) % #tileCols) + 1],
				Enum.Material.Neon,
				0.15,
				false
			)
			tile:SetAttribute("AnimTag", "PartyTile")
			tile:SetAttribute("TileIndex", tileIdx)
		end
	end
	makePart(roof, "DjBooth", Vector3.new(3.8, 4.2, 11.2), baseCF * CFrame.new(djX + 11.2, 3.2, djZ), Color3.fromRGB(30, 41, 59))
	makePart(roof, "SpeakerL", Vector3.new(3.8, 7.6, 3.8), baseCF * CFrame.new(djX + 12.2, 5.0, djZ - 7.8), Color3.fromRGB(15, 23, 42))
	makePart(roof, "SpeakerR", Vector3.new(3.8, 7.6, 3.8), baseCF * CFrame.new(djX + 12.2, 5.0, djZ + 7.8), Color3.fromRGB(15, 23, 42))

	-- 5. Four Tropical Rooftop Palm Trees in cream planters!
	for _, corner in ipairs({ { -35, -30 }, { -35, 30 }, { 64, -30 }, { 64, 30 } }) do
		local px, pz = corner[1], corner[2]
		makePart(roof, "PalmPot", Vector3.new(4.4, 3.0, 4.4), baseCF * CFrame.new(px, 2.6, pz), Color3.fromRGB(255, 248, 235))
		makePart(roof, "PalmTrunk", Vector3.new(11.5, 1.5, 1.5), baseCF * CFrame.new(px, 8.5, pz) * CFrame.Angles(0, 0, math.rad(90)), Color3.fromRGB(156, 110, 80), Enum.Material.Wood, 0, true, Enum.PartType.Cylinder)
		for f = 0, 5 do
			local ang = (f / 6) * math.pi * 2
			makePart(
				roof,
				"PalmFrond",
				Vector3.new(6.2, 0.45, 1.8),
				baseCF * CFrame.new(px + math.cos(ang) * 3.0, 14.0, pz + math.sin(ang) * 3.0) * CFrame.Angles(0, -ang, -0.35),
				Color3.fromRGB(34, 197, 94),
				nil,
				0,
				false
			)
		end
	end
end

-- Rebuild a player's entire physical 3D tower cleanly when structureRev changes!
function TowerPhysicalBuilder.rebuildPlot(plotFolder: Folder, state: any, ownerPlayer: Player?)
	local plotIndex = plotFolder:GetAttribute("PlotIndex") :: number
	local origin = Layout.getPlotOriginCFrame(plotIndex)
	local ownerUserId = if ownerPlayer then ownerPlayer.UserId else 0
	local ownerName = if ownerPlayer then ownerPlayer.DisplayName else ""

	plotFolder:SetAttribute("OwnerUserId", ownerUserId)
	plotFolder:SetAttribute("OwnerName", ownerName)

	local oldDyn = plotFolder:FindFirstChild("TowerDynamic")
	if oldDyn then
		oldDyn:Destroy()
	end

	-- Hide decorative empty-lot garden while plot is occupied; restore cleanly when player leaves!
	local garden = plotFolder:FindFirstChild("EmptyPlotGarden")
	if state then
		if garden then
			savedGardens[plotIndex] = garden
			garden.Parent = nil
		end
	else
		if not garden and savedGardens[plotIndex] then
			savedGardens[plotIndex].Parent = plotFolder
		end
		return
	end

	local dyn = Instance.new("Folder")
	dyn.Name = "TowerDynamic"
	dyn.Parent = plotFolder

	local unlockedSet: { [string]: boolean } = {}
	for _, s in ipairs(state.unlockedSlots) do
		unlockedSet[s] = true
	end
	local nodeBySlot: { [string]: any } = {}
	for _, n in ipairs(state.nodes) do
		nodeBySlot[n.slotId] = n
	end

	-- 1. OWNER SIGNBOARD ON FRONT SIDEWALK (Gleaming Golden VIP Plaque if VIP_CEO owned!)
	local isVip = type(state.ownedPasses) == "table" and state.ownedPasses.VIP_CEO == true
	local signPost = makePart(
		dyn,
		"OwnerSignPost",
		Vector3.new(1.2, 10, 1.2),
		origin * CFrame.new(-30, 5, 40),
		if isVip then Color3.fromRGB(245, 158, 11) else Color3.fromRGB(92, 104, 120),
		if isVip then Enum.Material.Metal else Enum.Material.SmoothPlastic
	)
	local signBoard = makePart(
		dyn,
		"OwnerSign",
		Vector3.new(24, 5.8, 0.9),
		origin * CFrame.new(-30, 10.5, 40),
		if isVip then Color3.fromRGB(253, 224, 71) else Color3.fromRGB(255, 253, 245),
		if isVip then Enum.Material.Neon else Enum.Material.SmoothPlastic
	)
	local sGui = Instance.new("SurfaceGui")
	sGui.Face = Enum.NormalId.Front
	sGui.Parent = signBoard
	local sTxt = Instance.new("TextLabel")
	sTxt.Size = UDim2.fromScale(1, 1)
	sTxt.BackgroundTransparency = 1
	sTxt.Font = Enum.Font.GothamBlack
	sTxt.TextScaled = true
	sTxt.TextColor3 = if isVip then Color3.fromRGB(120, 53, 15) else Color3.fromRGB(45, 36, 27)
	local prefix = if isVip then "👑 VIP · " else "🐾 "
	sTxt.Text = prefix .. (if ownerName ~= "" then ownerName .. "'s Tower" else "Paw Street Tower")
	sTxt.Parent = sGui
	local _ = signPost

	-- 2. OUTDOOR CONCRETE YARD (Wing 1 LOT 01-06 + West Annex LOT 07-12 + North Yard LOT 13-18!)
	local yardFolder = Instance.new("Folder")
	yardFolder.Name = "Yard"
	yardFolder.Parent = dyn

	local yardExp = state.yardExpansions or 1
	local yardW = if yardExp >= 2 then 94 else 46
	local yardCenterX = if yardExp >= 2 then -94 else -70
	makePart(yardFolder, "YardSlab", Vector3.new(yardW, 0.55, 70), origin * CFrame.new(yardCenterX, 0.35, 0), Color3.fromRGB(232, 228, 220))

	if yardExp >= 3 then
		-- Wing 3 North Yard (LOT 13..18) paved right into the meadow North of West Annex!
		makePart(yardFolder, "NorthYardSidewalk", Vector3.new(54, 0.5, 72), origin * CFrame.new(-118.5, 0.15, -69), Color3.fromRGB(255, 234, 204))
		makePart(yardFolder, "NorthYardSlab", Vector3.new(46, 0.55, 66), origin * CFrame.new(-118.5, 0.35, -69), Color3.fromRGB(232, 228, 220))
		makePart(yardFolder, "NorthYardConnector", Vector3.new(46, 0.52, 12), origin * CFrame.new(-118.5, 0.33, -35), Color3.fromRGB(224, 219, 210))
		makePart(yardFolder, "NorthYardAisle", Vector3.new(7, 0.52, 68), origin * CFrame.new(-95, 0.33, -66), Color3.fromRGB(224, 219, 210))
	end

	for _, slot in ipairs(Catalog.getYardSlots(yardExp)) do
		local pos = Layout.getSlotLocalPos(slot.slotId)
		local unlocked = unlockedSet[slot.slotId] == true
		local node = nodeBySlot[slot.slotId]

		local padCol = if node
			then Color3.fromRGB(246, 243, 236)
			elseif unlocked then Color3.fromRGB(224, 242, 254)
			else Color3.fromRGB(165, 162, 158)

		local pad = makePart(
			yardFolder,
			"Slot_" .. slot.slotId,
			Vector3.new(Layout.YARD_PAD_W, 0.45, Layout.YARD_PAD_D),
			origin * CFrame.new(pos.x, 0.72, pos.z),
			padCol
		)
		pad:SetAttribute("SlotId", slot.slotId)
		pad:SetAttribute("OwnerUserId", ownerUserId)
		pad:SetAttribute("NodeId", if node then node.id else "")

		local cd = Instance.new("ClickDetector")
		cd.MaxActivationDistance = 480
		cd.Parent = pad

		createSlotBillboard(pad, slot.slotId, ownerUserId)

		if node then
			buildNodeProps(yardFolder, origin, pos, node)
		elseif not unlocked then
			makePart(yardFolder, "Cone", Vector3.new(2.2, 3.2, 2.2), origin * CFrame.new(pos.x, 2.5, pos.z), Color3.fromRGB(249, 115, 22))
		end
	end

	-- 3. EXPANDED SKYSCRAPER FLOORS (1 .. state.floorsUnlocked, up to 20!)
	--    With larger 28x25 rooms, panoramic framed glass windows, AND 2 Amenity Rooms per floor!
	for f = 1, state.floorsUnlocked do
		local floorFolder = Instance.new("Folder")
		floorFolder.Name = "Floor_" .. tostring(f)
		floorFolder:SetAttribute("FloorNum", f)
		floorFolder.Parent = dyn

		local fy = (f - 1) * Layout.FLOOR_HEIGHT
		local pal = FLOOR_PALETTES[((f - 1) % #FLOOR_PALETTES) + 1]
		local wallH = Layout.FLOOR_HEIGHT - 1.2

		-- Spacious main floor slab & wide sunlit central hallway
		makePart(floorFolder, "FloorSlab", Vector3.new(Layout.BUILDING_W, 1.0, Layout.BUILDING_D), origin * CFrame.new(Layout.BUILDING_CENTER_X, fy + 0.5, 0), pal.carpet)
		makePart(floorFolder, "HallwayCarpet", Vector3.new(Layout.BUILDING_W - 2, 0.16, 15.0), origin * CFrame.new(Layout.BUILDING_CENTER_X, fy + 1.06, 0), Color3.fromRGB(252, 220, 172), nil, 0, false)
		makePottedPlant(floorFolder, origin * CFrame.new(-37.5, fy + 1.1, -6.0))

		-- Framed Glass Windows around all 4 Exterior Walls!
		buildWindowedExterior(floorFolder, origin, fy, f, wallH, pal)

		-- Interior room partition walls (separating the 3 production columns AND the East Amenity Wing!)
		for _, divX in ipairs({ -11, 19, 49 }) do
			makePart(floorFolder, "PartitionN", Vector3.new(0.85, wallH * 0.76, 26), origin * CFrame.new(divX, fy + 1 + wallH * 0.38, -21), pal.wall)
			makePart(floorFolder, "PartitionS", Vector3.new(0.85, wallH * 0.76, 26), origin * CFrame.new(divX, fy + 1 + wallH * 0.38, 21), pal.wall)
		end

		-- Non-production East Amenity Suites (2 themed walkable character rooms on every floor!)
		if f == 1 then
			buildAmenitySuite(floorFolder, origin, fy, true, "LOBBY")
			buildAmenitySuite(floorFolder, origin, fy, false, "ESPRESSO")
		elseif f % 3 == 2 then
			buildAmenitySuite(floorFolder, origin, fy, true, "MEETING")
			buildAmenitySuite(floorFolder, origin, fy, false, "BREAK")
		elseif f % 3 == 0 then
			buildAmenitySuite(floorFolder, origin, fy, true, "ESPRESSO")
			buildAmenitySuite(floorFolder, origin, fy, false, "ZEN")
		else
			buildAmenitySuite(floorFolder, origin, fy, true, "BREAK")
			buildAmenitySuite(floorFolder, origin, fy, false, "MEETING")
		end

		-- 6 Interactive Production Rooms on this floor
		for _, slot in ipairs(Catalog.getFloorSlots(f)) do
			local pos = Layout.getSlotLocalPos(slot.slotId)
			local unlocked = unlockedSet[slot.slotId] == true
			local node = nodeBySlot[slot.slotId]

			local tileCol = if node
				then Color3.fromRGB(255, 252, 238)
				elseif unlocked then Color3.fromRGB(230, 247, 255)
				else Color3.fromRGB(190, 186, 178)

			local roomFloor = makePart(
				floorFolder,
				"Slot_" .. slot.slotId,
				Vector3.new(Layout.ROOM_W, 0.25, Layout.ROOM_D),
				origin * CFrame.new(pos.x, fy + 1.08, pos.z),
				tileCol
			)
			roomFloor:SetAttribute("SlotId", slot.slotId)
			roomFloor:SetAttribute("OwnerUserId", ownerUserId)
			roomFloor:SetAttribute("NodeId", if node then node.id else "")

			local cd = Instance.new("ClickDetector")
			cd.MaxActivationDistance = 480
			cd.Parent = roomFloor

			createSlotBillboard(roomFloor, slot.slotId, ownerUserId)

			if node then
				buildNodeProps(floorFolder, origin, pos, node)
			elseif not unlocked then
				makePart(floorFolder, "LockedBox1", Vector3.new(4.4, 3.8, 4.4), origin * CFrame.new(pos.x - 3.5, fy + 3.1, pos.z), Color3.fromRGB(198, 152, 98), Enum.Material.Wood)
				makePart(floorFolder, "LockedBox2", Vector3.new(3.6, 3.0, 3.6), origin * CFrame.new(pos.x + 3.0, fy + 2.7, pos.z + 2.2), Color3.fromRGB(184, 138, 86), Enum.Material.Wood)
			end
		end
	end

	-- 4. 20TH-FLOOR ROOFTOP SKY-BAR & POOL PARTY DECK (Automatically unlocks at 20 floors!)
	local hasRooftop = state.floorsUnlocked >= Catalog.MAX_FLOORS
	if hasRooftop then
		buildRooftopPartyDeck(dyn, origin, state.floorsUnlocked * Layout.FLOOR_HEIGHT)
	end

	-- 5. TWIN GLASS ELEVATORS (Extends all the way up to the 20F Rooftop Party Deck!)
	local elevFolder = Instance.new("Folder")
	elevFolder.Name = "TwinElevators"
	elevFolder.Parent = dyn

	local totalH = math.max(1, state.floorsUnlocked) * Layout.FLOOR_HEIGHT + (if hasRooftop then 16 else 4)
	for idx, ez in ipairs({ Layout.ELEVATOR_Z_NORTH, Layout.ELEVATOR_Z_SOUTH }) do
		makePart(
			elevFolder,
			"Shaft_" .. tostring(idx),
			Vector3.new(9.0, totalH, 9.0),
			origin * CFrame.new(Layout.ELEVATOR_X, totalH * 0.5, ez),
			Color3.fromRGB(190, 232, 250),
			Enum.Material.Glass,
			0.74,
			false
		)
		local car = makePart(
			elevFolder,
			"ElevatorCar_" .. tostring(idx),
			Vector3.new(7.8, 1.0, 7.8),
			origin * CFrame.new(Layout.ELEVATOR_X, 1.4, ez),
			if idx == 1 then Color3.fromRGB(252, 211, 77) else Color3.fromRGB(167, 243, 208),
			Enum.Material.SmoothPlastic,
			0,
			true
		)
		car:SetAttribute("AnimTag", "ElevatorCar")
		car:SetAttribute("ElevatorIndex", idx)
		car:SetAttribute("MaxFloors", state.floorsUnlocked)
		car:SetAttribute("HasRooftop", hasRooftop)
	end

	TowerPhysicalBuilder.updateBillboards(plotFolder, state)
end

-- Fast lightweight billboard refresh (runs ~2 Hz without touching any 3D geometry!)
function TowerPhysicalBuilder.updateBillboards(plotFolder: Folder, state: any)
	local dyn = plotFolder:FindFirstChild("TowerDynamic")
	if not dyn then
		return
	end
	local unlockedSet: { [string]: boolean } = {}
	for _, s in ipairs(state.unlockedSlots) do
		unlockedSet[s] = true
	end
	local nodeBySlot: { [string]: any } = {}
	for _, n in ipairs(state.nodes) do
		nodeBySlot[n.slotId] = n
	end

	for _, desc in ipairs(dyn:GetDescendants()) do
		if desc:IsA("BasePart") then
			local slotId = desc:GetAttribute("SlotId")
			if type(slotId) == "string" then
				local bb = desc:FindFirstChild("SlotTag") :: BillboardGui?
				if bb then
					local card = bb:FindFirstChild("Card") :: Frame?
					if card then
						local title = card:FindFirstChild("Title") :: TextLabel
						local sub = card:FindFirstChild("Sub") :: TextLabel
						local rate = card:FindFirstChild("Rate") :: TextLabel
						local stroke = card:FindFirstChild("Stroke") :: UIStroke
						local meta = Catalog.getSlotMeta(slotId)
						local node = nodeBySlot[slotId]

						if node then
							local bp = Catalog.BLUEPRINTS[node.blueprintId]
							local cats = Catalog.getVisibleCatCount(node)
							title.Text = (if meta then meta.label .. " · " else "") .. node.label
							if bp and bp.kind == "WAREHOUSE" then
								local resShort = if node.storedResource then Catalog.RESOURCES[node.storedResource].short else "NONE"
								local stored = if node.storedResource then math.floor(node.inventory[node.storedResource] or 0) else 0
								local cap = Catalog.getNodeStorageCap(node)
								sub.Text = string.format("Storage [%s] %d/%du", resShort, stored, cap)
								rate.Text = string.format("Lv.%d", node.level)
								rate.TextColor3 = Color3.fromRGB(100, 116, 139)
							else
								sub.Text = string.format("🐱x%d · Lv.%d · %s", cats, node.level, node.statusDetail or "")
								local net = node.netCashPerSec or 0
								rate.Text = string.format("%s$%.1f/s", if net >= 0 then "+" else "", net)
								rate.TextColor3 = if net >= 0 then Color3.fromRGB(5, 150, 105) else Color3.fromRGB(220, 38, 38)
							end
							stroke.Color = if bp then Catalog.hexToColor3(bp.colorHex) else Color3.fromRGB(217, 119, 6)
							card.BackgroundColor3 = Color3.fromRGB(255, 253, 245)
						elseif unlockedSet[slotId] then
							title.Text = (if meta then meta.label else slotId) .. " · + BUILD"
							sub.Text = "Click to construct"
							rate.Text = ""
							stroke.Color = Color3.fromRGB(14, 165, 233)
							card.BackgroundColor3 = Color3.fromRGB(240, 249, 255)
						else
							local cost = SimEngine.getSlotUnlockCost(slotId, state)
							title.Text = "🔒 " .. (if meta then meta.label else slotId)
							sub.Text = "Click to renovate"
							rate.Text = Catalog.formatMoney(cost)
							rate.TextColor3 = Color3.fromRGB(180, 83, 9)
							stroke.Color = Color3.fromRGB(245, 158, 11)
							card.BackgroundColor3 = Color3.fromRGB(254, 243, 199)
						end
					end
				end
			end
		end
	end
end

return TowerPhysicalBuilder
