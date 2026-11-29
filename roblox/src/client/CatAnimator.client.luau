--!strict
-- Paw Street Tower — 60 FPS Client Cat Animator, Elevators, Cutaway & Pastel Traffic

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local Workspace = game:GetService("Workspace")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Catalog = require(Shared:WaitForChild("Catalog"))
local Layout = require(Shared:WaitForChild("Layout"))
local ClientState = require(script.Parent:WaitForChild("ClientState"))

local localPlayer = Players.LocalPlayer

-- Container for all purely client-animated models (zero server physics cost!)
local visualRoot = Instance.new("Folder")
visualRoot.Name = "PawClientVisuals"
visualRoot.Parent = Workspace

local catsFolder = Instance.new("Folder")
catsFolder.Name = "AnimatedCats"
catsFolder.Parent = visualRoot

local trafficFolder = Instance.new("Folder")
trafficFolder.Name = "PastelTraffic"
trafficFolder.Parent = visualRoot

local BREED_COLORS: { [string]: { body: Color3, accent: Color3, ear: Color3 } } = {
	TABBY = { body = Color3.fromRGB(238, 168, 92), accent = Color3.fromRGB(255, 240, 212), ear = Color3.fromRGB(255, 184, 198) },
	GINGER = { body = Color3.fromRGB(246, 146, 72), accent = Color3.fromRGB(255, 224, 184), ear = Color3.fromRGB(255, 178, 192) },
	TUXEDO = { body = Color3.fromRGB(54, 62, 76), accent = Color3.fromRGB(248, 250, 252), ear = Color3.fromRGB(244, 178, 194) },
	SIAMESE = { body = Color3.fromRGB(244, 232, 208), accent = Color3.fromRGB(118, 92, 74), ear = Color3.fromRGB(118, 92, 74) },
	CALICO = { body = Color3.fromRGB(252, 246, 236), accent = Color3.fromRGB(242, 142, 72), ear = Color3.fromRGB(255, 184, 198) },
	RAGDOLL = { body = Color3.fromRGB(235, 238, 246), accent = Color3.fromRGB(168, 180, 198), ear = Color3.fromRGB(255, 186, 202) },
	PERSIAN = { body = Color3.fromRGB(255, 238, 214), accent = Color3.fromRGB(255, 252, 246), ear = Color3.fromRGB(255, 184, 198) },
	VOID = { body = Color3.fromRGB(40, 42, 56), accent = Color3.fromRGB(110, 220, 255), ear = Color3.fromRGB(236, 148, 188) },
}

local function makeSmallPart(parent: Instance, name: string, size: Vector3, color: Color3, shape: Enum.PartType?, mat: Enum.Material?): Part
	local p = Instance.new("Part")
	p.Name = name
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.Size = size
	p.Color = color
	p.Material = mat or Enum.Material.SmoothPlastic
	if shape then
		p.Shape = shape
	end
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Parent = parent
	return p
end

type CatRig = {
	model: Model,
	rootOffset: CFrame,
	parts: { { part: Part, rel: CFrame } },
	cratePart: Part?,
}

-- Creates a cute chunky pastel 3D Roblox cat (shimmering Gold Executive coat if GOLDEN_CATS owned!)
local function createCatRig(breed: string, crateColor: Color3?, isGolden: boolean?): CatRig
	local pal = if isGolden
		then { body = Color3.fromRGB(252, 211, 77), accent = Color3.fromRGB(255, 251, 235), ear = Color3.fromRGB(251, 146, 60) }
		else (BREED_COLORS[breed] or BREED_COLORS.TABBY)
	local bodyMat: Enum.Material? = if isGolden then Enum.Material.Metal else nil
	local m = Instance.new("Model")
	m.Name = "Cat_" .. breed
	m.Parent = catsFolder

	local parts: { { part: Part, rel: CFrame } } = {}
	local function add(name: string, size: Vector3, rel: CFrame, col: Color3, shape: Enum.PartType?, mat: Enum.Material?): Part
		local p = makeSmallPart(m, name, size, col, shape, mat)
		table.insert(parts, { part = p, rel = rel })
		return p
	end

	-- Grounded soft contact shadow disc
	add("Shadow", Vector3.new(2.2, 0.08, 2.2), CFrame.new(0, 0.05, 0), Color3.fromRGB(115, 128, 118), Enum.PartType.Cylinder)
	-- Chubby body
	add("Body", Vector3.new(1.8, 1.5, 2.1), CFrame.new(0, 1.15, 0), pal.body, Enum.PartType.Ball, bodyMat)
	add("Belly", Vector3.new(1.3, 1.0, 1.3), CFrame.new(0, 1.0, 0.55), pal.accent, Enum.PartType.Ball)
	-- Cute round head
	add("Head", Vector3.new(1.9, 1.7, 1.8), CFrame.new(0, 2.35, 0.35), pal.body, Enum.PartType.Ball, bodyMat)
	-- Triangular-ish cat ears
	add("EarL", Vector3.new(0.55, 0.65, 0.45), CFrame.new(-0.58, 3.25, 0.3) * CFrame.Angles(0, 0, math.rad(14)), pal.body, nil, bodyMat)
	add("EarR", Vector3.new(0.55, 0.65, 0.45), CFrame.new(0.58, 3.25, 0.3) * CFrame.Angles(0, 0, math.rad(-14)), pal.body, nil, bodyMat)
	add("EarInL", Vector3.new(0.3, 0.4, 0.15), CFrame.new(-0.58, 3.23, 0.48) * CFrame.Angles(0, 0, math.rad(14)), pal.ear)
	add("EarInR", Vector3.new(0.3, 0.4, 0.15), CFrame.new(0.58, 3.23, 0.48) * CFrame.Angles(0, 0, math.rad(-14)), pal.ear)
	-- Eyes & little pink nose
	local eyeCol = if breed == "VOID" and not isGolden then Color3.fromRGB(250, 210, 70) else Color3.fromRGB(32, 28, 26)
	add("EyeL", Vector3.new(0.24, 0.28, 0.15), CFrame.new(-0.42, 2.45, 1.18), eyeCol, Enum.PartType.Ball)
	add("EyeR", Vector3.new(0.24, 0.28, 0.15), CFrame.new(0.42, 2.45, 1.18), eyeCol, Enum.PartType.Ball)
	add("Nose", Vector3.new(0.22, 0.16, 0.14), CFrame.new(0, 2.22, 1.24), Color3.fromRGB(255, 148, 168), Enum.PartType.Ball)
	-- Tail
	add("Tail", Vector3.new(0.38, 1.2, 0.38), CFrame.new(0, 1.65, -1.15) * CFrame.Angles(math.rad(-28), 0, 0), pal.body, nil, bodyMat)
	-- Cute tiny golden crown if GOLDEN_CATS pass is active!
	if isGolden then
		add("Crown", Vector3.new(0.85, 0.42, 0.85), CFrame.new(0, 3.45, 0.35), Color3.fromRGB(250, 204, 21), nil, Enum.Material.Neon)
	end

	local cratePart: Part? = nil
	if crateColor then
		cratePart = add("Crate", Vector3.new(1.5, 1.2, 1.5), CFrame.new(0, 2.95, 1.25), crateColor)
	end

	return {
		model = m,
		rootOffset = CFrame.new(),
		parts = parts,
		cratePart = cratePart,
	}
end

local function positionCatRig(rig: CatRig, worldCF: CFrame, hopY: number, tiltZ: number, showCrate: boolean?)
	local tilted = worldCF * CFrame.new(0, hopY, 0) * CFrame.Angles(0, 0, tiltZ)
	for _, entry in ipairs(rig.parts) do
		if entry.part.Name == "Shadow" then
			entry.part.CFrame = worldCF * CFrame.new(0, 0.08, 0) * CFrame.Angles(0, 0, math.rad(90))
		elseif entry.part == rig.cratePart then
			if showCrate then
				entry.part.Transparency = 0
				entry.part.CFrame = tilted * entry.rel
			else
				entry.part.Transparency = 1
			end
		else
			entry.part.CFrame = tilted * entry.rel
		end
	end
end

-- === BUILD 4 CUTE PASTEL STREET CARS CRUISING AROUND PAW PARK ===
type StreetCar = {
	parts: { { part: Part, rel: CFrame } },
	axis: "X" | "Z",
	fixedCoord: number,
	pos: number,
	minP: number,
	maxP: number,
	dir: number,
	speed: number,
}

local streetCars: { StreetCar } = {}

local function spawnStreetCar(color: Color3, axis: "X" | "Z", fixedCoord: number, startP: number, minP: number, maxP: number, dir: number, speed: number)
	local m = Instance.new("Model")
	m.Name = "PastelCar"
	m.Parent = trafficFolder

	local parts = {}
	local function add(name: string, size: Vector3, rel: CFrame, col: Color3)
		local p = makeSmallPart(m, name, size, col)
		table.insert(parts, { part = p, rel = rel })
	end
	add("Body", Vector3.new(5.6, 2.2, 10.2), CFrame.new(0, 1.6, 0), color)
	add("Cabin", Vector3.new(4.8, 2.0, 5.4), CFrame.new(0, 3.5, -0.4), Color3.fromRGB(255, 253, 246))
	add("Glass", Vector3.new(4.9, 1.4, 4.6), CFrame.new(0, 3.5, -0.4), Color3.fromRGB(165, 224, 250))
	for _, wx in ipairs({ -2.7, 2.7 }) do
		for _, wz in ipairs({ -3.1, 3.1 }) do
			add("Wheel", Vector3.new(0.8, 1.5, 1.5), CFrame.new(wx, 0.85, wz), Color3.fromRGB(52, 60, 72))
		end
	end
	table.insert(streetCars, {
		parts = parts,
		axis = axis,
		fixedCoord = fixedCoord,
		pos = startP,
		minP = minP,
		maxP = maxP,
		dir = dir,
		speed = speed,
	})
end

-- 8 Lively Pastel Street Cars cruising the Paw Park & Downtown Boulevards!
spawnStreetCar(Color3.fromRGB(239, 91, 91), "X", -87, -280, -480, 480, 1, 28)
spawnStreetCar(Color3.fromRGB(78, 168, 222), "X", -97, 260, -480, 480, -1, 25)
spawnStreetCar(Color3.fromRGB(251, 146, 60), "X", 87, -180, -480, 480, 1, 26)
spawnStreetCar(Color3.fromRGB(167, 139, 250), "X", 97, 220, -480, 480, -1, 24)
spawnStreetCar(Color3.fromRGB(250, 198, 72), "Z", -263, -240, -390, 390, 1, 24)
spawnStreetCar(Color3.fromRGB(116, 212, 152), "Z", 273, 210, -390, 390, -1, 26)
spawnStreetCar(Color3.fromRGB(244, 114, 182), "X", -271, -340, -540, 540, 1, 27)
spawnStreetCar(Color3.fromRGB(56, 189, 248), "X", 281, 310, -540, 540, -1, 25)

-- === WORKING CATS, COURIER CATS & AMENITY/ROOFTOP SOCIAL CATS ===
type WorkCat = {
	rig: CatRig,
	nodeId: string,
	floor: number,
	baseCF: CFrame,
	phase: number,
}

type SocialCat = {
	rig: CatRig,
	floor: number, -- 1..20 for Amenity Wing, 21 for 20F Rooftop Party Deck
	baseCF: CFrame,
	phase: number,
	mode: string, -- "BARISTA" | "CHAT" | "LOUNGE" | "PARTY"
}

type CourierCat = {
	rig: CatRig,
	edgeId: string,
	aFloor: number,
	bFloor: number,
	waypoints: { Vector3 },
	totalDist: number,
	progress: number,
	dir: number,
	carrying: boolean,
	speed: number,
}

local workCats: { WorkCat } = {}
local socialCats: { SocialCat } = {}
local couriers: { CourierCat } = {}
local lastBuiltRev = -1

local function clearCats()
	for _, child in ipairs(catsFolder:GetChildren()) do
		child:Destroy()
	end
	table.clear(workCats)
	table.clear(socialCats)
	table.clear(couriers)
end

local function rebuildCatsForSnapshot(snap: any)
	clearCats()
	if not snap or not snap.plotIndex then
		return
	end
	local origin = Layout.getPlotOriginCFrame(snap.plotIndex) :: CFrame
	local isGolden = type(snap.ownedPasses) == "table" and snap.ownedPasses.GOLDEN_CATS == true
	local isTurbo = type(snap.ownedPasses) == "table" and snap.ownedPasses.TURBO_COURIERS == true
	local nodeById: { [string]: any } = {}
	for _, n in ipairs(snap.nodes) do
		nodeById[n.id] = n
	end

	-- 1. Working Cats at every spacious desk / outdoor station
	local deskCols = { -8.5, 0, 8.5 }
	local deskRows = { -5.2, 5.2 }
	for _, n in ipairs(snap.nodes) do
		local bp = Catalog.BLUEPRINTS[n.blueprintId]
		if bp then
			local pos = Layout.getSlotLocalPos(n.slotId)
			local count = Catalog.getVisibleCatCount(n)
			local placed = 0
			if pos.isOutdoor then
				for i = 1, count do
					local ang = (i - 1) * (math.pi * 2 / math.max(1, count))
					local ox = math.cos(ang) * 4.5
					local oz = math.sin(ang) * 4.5
					local cf = origin * CFrame.new(pos.x + ox, 0.95, pos.z + oz) * CFrame.Angles(0, ang + math.pi, 0)
					table.insert(workCats, {
						rig = createCatRig(bp.catBreed or "TABBY", nil, isGolden),
						nodeId = n.id,
						floor = 1,
						baseCF = cf,
						phase = i * 1.1 + pos.x * 0.1,
					})
				end
			else
				for _, rz in ipairs(deskRows) do
					for _, rx in ipairs(deskCols) do
						placed += 1
						if placed <= count then
							-- Sit neatly in front of desk facing monitor!
							local cf = origin * CFrame.new(pos.x + rx, pos.y + 1.25, pos.z + rz + 2.2) * CFrame.Angles(0, math.pi, 0)
							table.insert(workCats, {
								rig = createCatRig(bp.catBreed or "TABBY", nil, isGolden),
								nodeId = n.id,
								floor = n.floor,
								baseCF = cf,
								phase = placed * 0.9 + pos.x * 0.07,
							})
						end
					end
				end
			end
		end
	end

	-- 2. Courier Cats walking Manhattan routes & riding Twin Glass Elevators!
	local courierBreeds = { "TABBY", "CALICO", "TUXEDO", "GINGER", "SIAMESE" }
	local maxCouriers = math.min(48, #snap.edges) -- Smooth 60 FPS even on 20-floor mega-towers!
	for i = 1, maxCouriers do
		local edge = snap.edges[i]
		local fromN = nodeById[edge.fromId]
		local toN = nodeById[edge.toId]
		if fromN and toN then
			local rawPts = Layout.buildCourierWaypoints(fromN.slotId, toN.slotId)
			if #rawPts >= 2 then
				local worldPts: { Vector3 } = {}
				local totalDist = 0
				for j, pt in ipairs(rawPts) do
					local wp = (origin * CFrame.new(pt.x, pt.y + 1.15, pt.z)).Position
					table.insert(worldPts, wp)
					if j > 1 then
						totalDist += (wp - worldPts[j - 1]).Magnitude
					end
				end
				local resDef = Catalog.RESOURCES[edge.resource]
				local crateCol = if resDef then Catalog.hexToColor3(resDef.colorHex) else Color3.fromRGB(234, 88, 12)
				local breed = courierBreeds[((i - 1) % #courierBreeds) + 1]
				table.insert(couriers, {
					rig = createCatRig(breed, crateCol, isGolden),
					edgeId = edge.id,
					aFloor = math.max(1, fromN.floor),
					bFloor = math.max(1, toN.floor),
					waypoints = worldPts,
					totalDist = math.max(1, totalDist),
					progress = (i * 0.23) % 1,
					dir = 1,
					carrying = true,
					speed = (24 + (i % 5) * 2.5) * (if isTurbo then 1.8 else 1.0),
				})
			end
		end
	end
	-- 3. Ambient Social Cats hanging out in every floor's East Amenity Suites (Baristas, Boardroom, Break Room!)
	local floorsUnlocked = snap.floorsUnlocked or 1
	local function addSocial(breed: string, floor: number, lx: number, ly: number, lz: number, yawRad: number, mode: string, phase: number)
		table.insert(socialCats, {
			rig = createCatRig(breed, nil, isGolden),
			floor = floor,
			baseCF = origin * CFrame.new(lx, ly, lz) * CFrame.Angles(0, yawRad, 0),
			phase = phase,
			mode = mode,
		})
	end

	local ax = Layout.AMENITY_CENTER_X
	for f = 1, floorsUnlocked do
		local fy = (f - 1) * Layout.FLOOR_HEIGHT + 1.25
		if f == 1 then
			addSocial("PERSIAN", 1, ax, fy, -27, 0, "BARISTA", 0.4) -- Lobby Concierge
			addSocial("CALICO", 1, ax, fy, 29, math.pi, "BARISTA", 1.1) -- Espresso Barista
			addSocial("TABBY", 1, ax - 3.2, fy, 19.5, 0, "CHAT", 2.0) -- Coffee Customer
		elseif f % 3 == 2 then
			addSocial("TUXEDO", f, ax - 4.8, fy, -24, math.rad(90), "CHAT", f * 1.2) -- Boardroom Exec
			addSocial("SIAMESE", f, ax + 4.8, fy, -18, math.rad(-90), "CHAT", f * 1.7) -- Boardroom Analyst
			addSocial("RAGDOLL", f, ax + 1.0, fy, 15.5, 0, "LOUNGE", f * 2.1) -- Break Room Sofa Cat
		elseif f % 3 == 0 then
			addSocial("CALICO", f, ax, fy, -29, 0, "BARISTA", f * 1.1) -- Upper Espresso Barista
			addSocial("GINGER", f, ax + 4.2, fy, 21, math.rad(-90), "LOUNGE", f * 1.5) -- Zen Tea Lounge Cat
		else
			addSocial("RAGDOLL", f, ax + 1.0, fy, -15.5, math.pi, "LOUNGE", f * 1.3) -- Break Room Cat
			addSocial("TUXEDO", f, ax - 4.8, fy, 21, math.rad(90), "CHAT", f * 1.9) -- Meeting Room Cat
		end
	end

	-- 4. 8 HAPPY PARTY CATS ON THE 20TH-FLOOR ROOFTOP SKY-BAR & POOL DECK!
	if floorsUnlocked >= Catalog.MAX_FLOORS then
		local ry = floorsUnlocked * Layout.FLOOR_HEIGHT + 1.35
		addSocial("TUXEDO", 21, 38, ry, -21, 0, "BARISTA", 0.3) -- Sky-Bar Bartender
		addSocial("CALICO", 21, 33, ry, -10, math.pi, "CHAT", 1.0) -- Cocktail Guest 1
		addSocial("GINGER", 21, 43, ry, -10, math.pi, "CHAT", 1.8) -- Cocktail Guest 2
		addSocial("VOID", 21, 52, ry, 18, math.rad(-90), "PARTY", 0.5) -- Rooftop DJ Cat!
		addSocial("TABBY", 21, 34, ry, 15, math.rad(45), "PARTY", 1.4) -- Dance Floor Cat 1
		addSocial("SIAMESE", 21, 42, ry, 21, math.rad(-45), "PARTY", 2.3) -- Dance Floor Cat 2
		addSocial("PERSIAN", 21, -28, ry, -18, 0, "LOUNGE", 0.8) -- Poolside Lounger 1
		addSocial("RAGDOLL", 21, 0, ry, -18, 0, "LOUNGE", 2.1) -- Poolside Lounger 2
	end
end

-- === FLOOR CUTAWAY VISIBILITY IN ISOMETRIC MODE ===
local function applyFloorVisibility()
	local snap = ClientState.snapshot
	local pawWorld = Workspace:FindFirstChild("PawWorld")
	if not snap or not pawWorld then
		return
	end
	local plots = pawWorld:FindFirstChild("TowerPlots")
	if not plots then
		return
	end
	local myPlot = plots:FindFirstChild("Plot_" .. tostring(snap.plotIndex))
	if not myPlot then
		return
	end
	local dyn = myPlot:FindFirstChild("TowerDynamic")
	if not dyn then
		return
	end

	local isSingleFloorIso = ClientState.cameraMode == "ISO" and type(ClientState.viewedFloor) == "number"
	local isRooftopIso = ClientState.cameraMode == "ISO" and ClientState.viewedFloor == "ROOFTOP"
	local viewF = if isSingleFloorIso then ClientState.viewedFloor :: number else 999

	for _, child in ipairs(dyn:GetChildren()) do
		local fNum = child:GetAttribute("FloorNum")
		if type(fNum) == "number" then
			local hideFloor = isSingleFloorIso and fNum > viewF
			local showTagHere = ClientState.showTags and (not isRooftopIso) and (not isSingleFloorIso or fNum == viewF)
			for _, d in ipairs(child:GetDescendants()) do
				if d:IsA("BasePart") then
					d.LocalTransparencyModifier = if hideFloor then 1 else 0
				elseif d:IsA("BillboardGui") then
					d.Enabled = showTagHere
				end
			end
		elseif child.Name == "RooftopParty" then
			local hideRoof = isSingleFloorIso
			for _, d in ipairs(child:GetDescendants()) do
				if d:IsA("BasePart") then
					d.LocalTransparencyModifier = if hideRoof then 1 else 0
				end
			end
		elseif child.Name == "Yard" then
			local showYardTags = ClientState.showTags and (not isRooftopIso) and (not isSingleFloorIso or viewF == 1)
			for _, d in ipairs(child:GetDescendants()) do
				if d:IsA("BillboardGui") then
					d.Enabled = showYardTags
				end
			end
		end
	end
end

ClientState.onState(function(snap: any)
	if snap.structureRev ~= lastBuiltRev then
		lastBuiltRev = snap.structureRev
		rebuildCatsForSnapshot(snap)
	end
	applyFloorVisibility()
end)

ClientState.onView(function()
	applyFloorVisibility()
end)

-- === 60 FPS RENDER-STEPPED ANIMATION LOOP ===
local elapsed = 0

RunService.RenderStepped:Connect(function(dt: number)
	local clampedDt = math.min(0.05, dt)
	elapsed += clampedDt

	-- 1. Animate pastel street cars around Paw Park!
	for _, car in ipairs(streetCars) do
		car.pos += clampedDt * car.speed * car.dir
		if car.dir > 0 and car.pos > car.maxP then
			car.pos = car.minP
		elseif car.dir < 0 and car.pos < car.minP then
			car.pos = car.maxP
		end
		local cf: CFrame
		if car.axis == "X" then
			local yaw = if car.dir > 0 then math.rad(90) else math.rad(-90)
			cf = CFrame.new(car.pos, 0.25, car.fixedCoord) * CFrame.Angles(0, yaw, 0)
		else
			local yaw = if car.dir > 0 then 0 else math.pi
			cf = CFrame.new(car.fixedCoord, 0.25, car.pos) * CFrame.Angles(0, yaw, 0)
		end
		for _, entry in ipairs(car.parts) do
			entry.part.CFrame = cf * entry.rel
		end
	end

	-- 2. Animate Twin Glass Elevators, Reactor Rings, AI Cores & Paw Park Fountain!
	local pawWorld = Workspace:FindFirstChild("PawWorld")
	if pawWorld then
		for _, desc in ipairs(pawWorld:GetDescendants()) do
			if desc:IsA("BasePart") then
				local tag = desc:GetAttribute("AnimTag")
				if tag == "SpinRing" then
					desc.CFrame = desc.CFrame * CFrame.Angles(0, clampedDt * 1.9, 0)
				elseif tag == "FountainSpout" then
					local bob = math.sin(elapsed * 5.0) * 0.65
					desc.Size = Vector3.new(3.0 + bob * 0.3, 5.2 + bob, 3.0 + bob * 0.3)
				elseif tag == "ElevatorCar" then
					local maxF = (desc:GetAttribute("MaxFloors") :: number?) or 1
					if maxF > 1 then
						local idx = (desc:GetAttribute("ElevatorIndex") :: number?) or 1
						local hasRoof = desc:GetAttribute("HasRooftop") == true
						local maxH = (maxF - 1) * Layout.FLOOR_HEIGHT + (if hasRoof then Layout.FLOOR_HEIGHT else 0)
						local phase = if idx == 1 then elapsed * 0.52 else elapsed * 0.52 + math.pi
						local prog = (math.sin(phase) + 1) * 0.5
						local curCF = desc.CFrame
						local targetY = 1.4 + prog * maxH
						desc.CFrame = CFrame.new(curCF.X, targetY, curCF.Z) * (curCF - curCF.Position)
					end
				elseif tag == "PoolFloatie" then
					local ph = (desc:GetAttribute("FloatPhase") :: number?) or 0
					local cur = desc.CFrame
					desc.CFrame = cur * CFrame.Angles(0, clampedDt * 0.45, 0) + Vector3.new(0, math.sin(elapsed * 2.4 + ph) * 0.015, 0)
				elseif tag == "PartyBulb" then
					local bi = (desc:GetAttribute("BulbIndex") :: number?) or 1
					local s = 1.2 + 0.35 * math.sin(elapsed * 4.5 + bi * 0.9)
					desc.Size = Vector3.new(s, s, s)
				elseif tag == "PartyTile" then
					local ti = (desc:GetAttribute("TileIndex") :: number?) or 1
					desc.Transparency = 0.08 + 0.28 * ((math.sin(elapsed * 5.2 + ti * 0.7) + 1) * 0.5)
				end
			end
		end
	end

	-- 3. Animate Working Cats & Courier Cats!
	local snap = ClientState.snapshot
	if not snap then
		return
	end
	local nodeMap: { [string]: any } = {}
	for _, n in ipairs(snap.nodes) do
		nodeMap[n.id] = n
	end
	local edgeMap: { [string]: any } = {}
	for _, e in ipairs(snap.edges) do
		edgeMap[e.id] = e
	end

	local isSingleIso = ClientState.cameraMode == "ISO" and type(ClientState.viewedFloor) == "number"
	local viewF = if isSingleIso then ClientState.viewedFloor :: number else 999

	for _, wc in ipairs(workCats) do
		local n = nodeMap[wc.nodeId]
		local hidden = isSingleIso and wc.floor > viewF
		if hidden or not n or not n.rules.enabled then
			for _, e in ipairs(wc.rig.parts) do
				e.part.Transparency = 1
			end
		else
			for _, e in ipairs(wc.rig.parts) do
				e.part.Transparency = if e.part.Name == "Shadow" then 0.55 else 0
			end
			local phase = elapsed * 6.5 + wc.phase
			local hopY = 0
			local tiltZ = 0
			if n.status == "OPTIMAL" then
				hopY = math.abs(math.sin(phase * 0.85)) * 0.35
				tiltZ = math.sin(phase * 0.6) * 0.08
			elseif n.status == "STARVED_INPUT" or n.status == "BLOCKED_OUTPUT" or n.status == "NO_CASH" then
				hopY = math.abs(math.sin(elapsed * 8.5 + wc.phase)) * 0.6
				tiltZ = math.sin(elapsed * 12 + wc.phase) * 0.14
			else
				hopY = math.sin(elapsed * 2 + wc.phase) * 0.08
				tiltZ = 0.14
			end
			positionCatRig(wc.rig, wc.baseCF, hopY, tiltZ, false)
		end
	end

	for _, c in ipairs(couriers) do
		local e = edgeMap[c.edgeId]
		local hidden = isSingleIso and c.aFloor > viewF and c.bFloor > viewF
		if hidden or not e then
			for _, p in ipairs(c.rig.parts) do
				p.part.Transparency = 1
			end
		else
			local hasFlow = (e.currentFlowPerSec or 0) > 0.015
			local step = (clampedDt * c.speed * (if hasFlow then 1.25 else 0.45)) / c.totalDist
			c.progress += step * c.dir
			if c.dir == 1 and c.progress >= 1 then
				c.progress = 1
				c.dir = -1
				c.carrying = false
			elseif c.dir == -1 and c.progress <= 0 then
				c.progress = 0
				c.dir = 1
				c.carrying = hasFlow
			end

			-- Interpolate along Manhattan waypoints
			local rem = c.progress * c.totalDist
			local pos = c.waypoints[1]
			local lookDir = Vector3.new(0, 0, 1)
			for i = 1, #c.waypoints - 1 do
				local p0 = c.waypoints[i]
				local p1 = c.waypoints[i + 1]
				local seg = (p1 - p0).Magnitude
				if rem <= seg or i == #c.waypoints - 1 then
					local alpha = if seg > 0.01 then math.clamp(rem / seg, 0, 1) else 0
					pos = p0:Lerp(p1, alpha)
					local dVec = (p1 - p0) * c.dir
					local horiz = Vector3.new(dVec.X, 0, dVec.Z)
					if horiz.Magnitude > 0.01 then
						lookDir = horiz.Unit
					end
					break
				end
				rem -= seg
			end

			-- Hide courier cleanly if currently riding above cutaway floor
			local curFloor = math.floor(pos.Y / Layout.FLOOR_HEIGHT) + 1
			if isSingleIso and curFloor > viewF then
				for _, p in ipairs(c.rig.parts) do
					p.part.Transparency = 1
				end
			else
				for _, p in ipairs(c.rig.parts) do
					if p.part ~= c.rig.cratePart then
						p.part.Transparency = if p.part.Name == "Shadow" then 0.55 else 0
					end
				end
				local yaw = math.atan2(lookDir.X, lookDir.Z)
				local stride = elapsed * 14 + c.progress * 30
				local hop = math.abs(math.sin(stride)) * 0.45
				local tilt = math.sin(stride) * 0.1
				positionCatRig(c.rig, CFrame.new(pos) * CFrame.Angles(0, yaw, 0), hop, tilt, c.carrying)
			end
		end
	end

	-- 4. Animate Amenity Wing & 20th-Floor Rooftop Party Cats!
	for _, sc in ipairs(socialCats) do
		local hidden = isSingleIso and sc.floor > viewF
		if hidden then
			for _, e in ipairs(sc.rig.parts) do
				e.part.Transparency = 1
			end
		else
			for _, e in ipairs(sc.rig.parts) do
				e.part.Transparency = if e.part.Name == "Shadow" then 0.55 else 0
			end
			local p = elapsed * 5.2 + sc.phase
			local hopY = 0
			local tiltZ = 0
			if sc.mode == "PARTY" then
				hopY = math.abs(math.sin(p * 1.45)) * 0.85
				tiltZ = math.sin(p * 1.1) * 0.2
			elseif sc.mode == "BARISTA" then
				hopY = math.abs(math.sin(p * 0.9)) * 0.25
				tiltZ = math.sin(p * 0.8) * 0.08
			elseif sc.mode == "CHAT" then
				hopY = math.abs(math.sin(p * 0.75)) * 0.2
				tiltZ = math.sin(p * 0.65) * 0.1
			else
				hopY = math.sin(p * 0.45) * 0.08
				tiltZ = 0.09
			end
			positionCatRig(sc.rig, sc.baseCF, hopY, tiltZ, false)
		end
	end
end)

local _ = localPlayer
