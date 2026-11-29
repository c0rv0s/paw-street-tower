--!strict
-- Paw Street Tower — Lush Pastel Downtown City, Central Paw Park & 6-Plot Neighborhood Builder

local Lighting = game:GetService("Lighting")
local Workspace = game:GetService("Workspace")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Layout = require(Shared:WaitForChild("Layout"))

local WorldBuilder = {}

local function makePart(props: {
	name: string?,
	size: Vector3,
	cframe: CFrame,
	color: Color3,
	material: Enum.Material?,
	transparency: number?,
	canCollide: boolean?,
	shape: Enum.PartType?,
	parent: Instance,
}): Part
	local p = Instance.new("Part")
	p.Name = props.name or "Part"
	p.Anchored = true
	p.Size = props.size
	p.CFrame = props.cframe
	p.Color = props.color
	p.Material = props.material or Enum.Material.SmoothPlastic
	p.Transparency = props.transparency or 0
	p.CanCollide = if props.canCollide ~= nil then props.canCollide else true
	if props.shape then
		p.Shape = props.shape
	end
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Parent = props.parent
	return p
end

local function makePuffyTree(parent: Instance, pos: Vector3, scale: number, isSakura: boolean)
	local m = Instance.new("Model")
	m.Name = if isSakura then "CherryTree" else "PuffyTree"
	m.Parent = parent

	makePart({
		name = "Trunk",
		size = Vector3.new(7.5 * scale, 2.0 * scale, 2.0 * scale),
		cframe = CFrame.new(pos + Vector3.new(0, 3.75 * scale, 0)) * CFrame.Angles(0, 0, math.rad(90)),
		color = Color3.fromRGB(162, 118, 86),
		material = Enum.Material.Wood,
		shape = Enum.PartType.Cylinder,
		parent = m,
	})

	local leafColor = if isSakura then Color3.fromRGB(255, 183, 206) else Color3.fromRGB(119, 214, 129)
	local leafAccent = if isSakura then Color3.fromRGB(255, 206, 223) else Color3.fromRGB(145, 228, 137)

	makePart({
		name = "CanopyMain",
		size = Vector3.new(8.8 * scale, 8.0 * scale, 8.8 * scale),
		cframe = CFrame.new(pos + Vector3.new(0, 9.2 * scale, 0)),
		color = leafColor,
		shape = Enum.PartType.Ball,
		parent = m,
	})
	makePart({
		name = "CanopySide1",
		size = Vector3.new(6.0 * scale, 5.4 * scale, 6.0 * scale),
		cframe = CFrame.new(pos + Vector3.new(2.7 * scale, 7.6 * scale, 1.5 * scale)),
		color = leafAccent,
		shape = Enum.PartType.Ball,
		parent = m,
	})
	makePart({
		name = "CanopySide2",
		size = Vector3.new(5.6 * scale, 5.2 * scale, 5.6 * scale),
		cframe = CFrame.new(pos + Vector3.new(-2.5 * scale, 7.8 * scale, -1.6 * scale)),
		color = leafColor,
		shape = Enum.PartType.Ball,
		parent = m,
	})
end

local function makeFlowerBush(parent: Instance, pos: Vector3, scale: number)
	local m = Instance.new("Model")
	m.Name = "FlowerBush"
	m.Parent = parent
	makePart({
		name = "LeafA",
		size = Vector3.new(4.2 * scale, 2.8 * scale, 3.8 * scale),
		cframe = CFrame.new(pos + Vector3.new(0, 1.3 * scale, 0)),
		color = Color3.fromRGB(108, 198, 102),
		shape = Enum.PartType.Ball,
		canCollide = false,
		parent = m,
	})
	local flowerCols = {
		Color3.fromRGB(255, 118, 148),
		Color3.fromRGB(254, 240, 138),
		Color3.fromRGB(192, 132, 252),
	}
	for i = 1, 3 do
		local ang = (i / 3) * math.pi * 2
		makePart({
			name = "Flower",
			size = Vector3.new(0.85 * scale, 0.85 * scale, 0.85 * scale),
			cframe = CFrame.new(pos + Vector3.new(math.cos(ang) * 1.1 * scale, 2.4 * scale, math.sin(ang) * 1.0 * scale)),
			color = flowerCols[i],
			shape = Enum.PartType.Ball,
			canCollide = false,
			parent = m,
		})
	end
end

local function makeStreetLamp(parent: Instance, pos: Vector3)
	local m = Instance.new("Model")
	m.Name = "StreetLamp"
	m.Parent = parent
	makePart({
		name = "Base",
		size = Vector3.new(1.2, 1.4, 1.2),
		cframe = CFrame.new(pos + Vector3.new(0, 0.7, 0)),
		color = Color3.fromRGB(71, 85, 105),
		parent = m,
	})
	makePart({
		name = "Pole",
		size = Vector3.new(0.55, 11.5, 0.55),
		cframe = CFrame.new(pos + Vector3.new(0, 6.4, 0)),
		color = Color3.fromRGB(100, 116, 139),
		parent = m,
	})
	makePart({
		name = "Globe",
		size = Vector3.new(1.7, 1.7, 1.7),
		cframe = CFrame.new(pos + Vector3.new(0, 12.6, 0)),
		color = Color3.fromRGB(255, 248, 198),
		material = Enum.Material.Neon,
		shape = Enum.PartType.Ball,
		canCollide = false,
		parent = m,
	})
	makePart({
		name = "Cap",
		size = Vector3.new(2.0, 0.6, 2.0),
		cframe = CFrame.new(pos + Vector3.new(0, 13.6, 0)),
		color = Color3.fromRGB(71, 85, 105),
		canCollide = false,
		parent = m,
	})
end

local function makeBench(parent: Instance, cf: CFrame)
	local m = Instance.new("Model")
	m.Name = "ParkBench"
	m.Parent = parent
	makePart({
		name = "Seat",
		size = Vector3.new(6.5, 0.5, 2.2),
		cframe = cf * CFrame.new(0, 1.8, 0),
		color = Color3.fromRGB(185, 132, 86),
		material = Enum.Material.Wood,
		parent = m,
	})
	makePart({
		name = "Back",
		size = Vector3.new(6.5, 1.8, 0.45),
		cframe = cf * CFrame.new(0, 2.8, -0.95),
		color = Color3.fromRGB(173, 121, 77),
		material = Enum.Material.Wood,
		parent = m,
	})
	for _, lx in ipairs({ -2.5, 2.5 }) do
		makePart({
			name = "Leg",
			size = Vector3.new(0.45, 1.8, 1.8),
			cframe = cf * CFrame.new(lx, 0.9, 0),
			color = Color3.fromRGB(72, 85, 102),
			parent = m,
		})
	end
end

local function makeGazebo(parent: Instance, pos: Vector3, roofCol: Color3)
	local m = Instance.new("Model")
	m.Name = "ParkGazebo"
	m.Parent = parent
	makePart({
		name = "Base",
		size = Vector3.new(18, 1.2, 18),
		cframe = CFrame.new(pos + Vector3.new(0, 0.8, 0)),
		color = Color3.fromRGB(246, 232, 206),
		parent = m,
	})
	for _, px in ipairs({ -7.5, 7.5 }) do
		for _, pz in ipairs({ -7.5, 7.5 }) do
			makePart({
				name = "Pillar",
				size = Vector3.new(1.1, 10.5, 1.1),
				cframe = CFrame.new(pos + Vector3.new(px, 6.2, pz)),
				color = Color3.fromRGB(255, 253, 246),
				parent = m,
			})
		end
	end
	makePart({
		name = "RoofLower",
		size = Vector3.new(20.5, 1.6, 20.5),
		cframe = CFrame.new(pos + Vector3.new(0, 12.0, 0)),
		color = roofCol,
		parent = m,
	})
	makePart({
		name = "RoofUpper",
		size = Vector3.new(13.5, 2.0, 13.5),
		cframe = CFrame.new(pos + Vector3.new(0, 13.6, 0)),
		color = roofCol,
		parent = m,
	})
	makePart({
		name = "RoofPeak",
		size = Vector3.new(6.0, 1.8, 6.0),
		cframe = CFrame.new(pos + Vector3.new(0, 15.2, 0)),
		color = Color3.fromRGB(255, 248, 224),
		parent = m,
	})
end

local function makeCafePatio(parent: Instance, pos: Vector3, umbrellaCol: Color3)
	local m = Instance.new("Model")
	m.Name = "CafePatio"
	m.Parent = parent
	makePart({
		name = "TableTop",
		size = Vector3.new(4.4, 0.4, 4.4),
		cframe = CFrame.new(pos + Vector3.new(0, 3.0, 0)),
		color = Color3.fromRGB(255, 253, 248),
		parent = m,
	})
	makePart({
		name = "TableLeg",
		size = Vector3.new(0.6, 3.0, 0.6),
		cframe = CFrame.new(pos + Vector3.new(0, 1.5, 0)),
		color = Color3.fromRGB(71, 85, 105),
		parent = m,
	})
	makePart({
		name = "UmbrellaPole",
		size = Vector3.new(0.4, 9.2, 0.4),
		cframe = CFrame.new(pos + Vector3.new(0, 4.6, 0)),
		color = Color3.fromRGB(254, 243, 199),
		canCollide = false,
		parent = m,
	})
	makePart({
		name = "UmbrellaCanopy",
		size = Vector3.new(8.5, 1.2, 8.5),
		cframe = CFrame.new(pos + Vector3.new(0, 9.2, 0)),
		color = umbrellaCol,
		canCollide = false,
		parent = m,
	})
end

local function makeParkedCar(parent: Instance, cf: CFrame, bodyCol: Color3)
	local m = Instance.new("Model")
	m.Name = "ParkedCar"
	m.Parent = parent
	makePart({ name = "Body", size = Vector3.new(5.6, 2.2, 10.2), cframe = cf * CFrame.new(0, 1.6, 0), color = bodyCol, parent = m })
	makePart({ name = "Cabin", size = Vector3.new(4.8, 2.0, 5.4), cframe = cf * CFrame.new(0, 3.5, -0.4), color = Color3.fromRGB(255, 253, 246), parent = m })
	makePart({ name = "Glass", size = Vector3.new(4.9, 1.4, 4.6), cframe = cf * CFrame.new(0, 3.5, -0.4), color = Color3.fromRGB(165, 224, 250), parent = m })
	for _, wx in ipairs({ -2.7, 2.7 }) do
		for _, wz in ipairs({ -3.1, 3.1 }) do
			makePart({ name = "Wheel", size = Vector3.new(0.8, 1.5, 1.5), cframe = cf * CFrame.new(wx, 0.85, wz), color = Color3.fromRGB(52, 60, 72), parent = m })
		end
	end
end

-- Detailed sunlit pastel city building with framed windows, shop awning, rooftop garden / water tower / sign!
local function makeCityBuilding(
	parent: Instance,
	pos: Vector3,
	w: number,
	h: number,
	d: number,
	wallCol: Color3,
	roofCol: Color3,
	awningCol: Color3?,
	roofStyle: number
)
	local m = Instance.new("Model")
	m.Name = "PastelCityBuilding"
	m.Parent = parent

	-- Ground plinth
	makePart({
		name = "Plinth",
		size = Vector3.new(w + 2.0, 1.4, d + 2.0),
		cframe = CFrame.new(pos + Vector3.new(0, 0.7, 0)),
		color = Color3.fromRGB(236, 228, 214),
		parent = m,
	})
	-- Main pastel tower body
	makePart({
		name = "Body",
		size = Vector3.new(w, h, d),
		cframe = CFrame.new(pos + Vector3.new(0, 1.4 + h * 0.5, 0)),
		color = wallCol,
		parent = m,
	})
	-- White architectural cornice trim & roof cap
	makePart({
		name = "Cornice",
		size = Vector3.new(w + 1.8, 1.6, d + 1.8),
		cframe = CFrame.new(pos + Vector3.new(0, 1.4 + h + 0.8, 0)),
		color = Color3.fromRGB(255, 253, 246),
		parent = m,
	})
	makePart({
		name = "RoofCap",
		size = Vector3.new(w - 1.5, 1.0, d - 1.5),
		cframe = CFrame.new(pos + Vector3.new(0, 1.4 + h + 1.8, 0)),
		color = roofCol,
		parent = m,
	})

	-- Ground-floor storefront doorway & colorful cafe/shop awning!
	makePart({
		name = "Door",
		size = Vector3.new(5.0, 6.8, 0.5),
		cframe = CFrame.new(pos + Vector3.new(0, 4.8, d * 0.5 + 0.15)),
		color = Color3.fromRGB(122, 92, 74),
		canCollide = false,
		parent = m,
	})
	if awningCol then
		makePart({
			name = "Awning",
			size = Vector3.new(w * 0.74, 1.2, 4.4),
			cframe = CFrame.new(pos + Vector3.new(0, 9.2, d * 0.5 + 2.1)) * CFrame.Angles(math.rad(14), 0, 0),
			color = awningCol,
			canCollide = false,
			parent = m,
		})
	end

	-- Framed sunlit sky-glass windows on Front (+Z), Back (-Z), West (-X) & East (+X)!
	local rows = math.max(1, math.floor(h / 11))
	local colsZ = math.max(2, math.floor(w / 9))
	local colsX = math.max(2, math.floor(d / 9))
	for r = 1, rows do
		local wy = 6.5 + (r - 1) * 10.6
		if wy < h - 2.0 then
			for c = 1, colsZ do
				local wx = -w * 0.5 + (c / (colsZ + 1)) * w
				if not (r == 1 and math.abs(wx) < 4.5) then
					for _, sz in ipairs({ -d * 0.5 - 0.14, d * 0.5 + 0.14 }) do
						makePart({
							name = "WinFrame",
							size = Vector3.new(4.4, 5.2, 0.22),
							cframe = CFrame.new(pos + Vector3.new(wx, wy, sz)),
							color = Color3.fromRGB(255, 255, 255),
							canCollide = false,
							parent = m,
						})
						makePart({
							name = "WinPane",
							size = Vector3.new(3.5, 4.3, 0.3),
							cframe = CFrame.new(pos + Vector3.new(wx, wy, sz)),
							color = Color3.fromRGB(165, 224, 252),
							canCollide = false,
							parent = m,
						})
					end
				end
			end
			for c = 1, colsX do
				local wz = -d * 0.5 + (c / (colsX + 1)) * d
				for _, sx in ipairs({ -w * 0.5 - 0.14, w * 0.5 + 0.14 }) do
					makePart({
						name = "WinSide",
						size = Vector3.new(0.28, 4.4, 3.6),
						cframe = CFrame.new(pos + Vector3.new(sx, wy, wz)),
						color = Color3.fromRGB(165, 224, 252),
						canCollide = false,
						parent = m,
					})
				end
			end
		end
	end

	-- Charming rooftop skyline silhouettes (Garden / Water Tower / Neon Sign / AC Penthouse!)
	local ry = 1.4 + h + 2.3
	if roofStyle == 1 then
		-- Rooftop garden planter + cute shrub
		makePart({ name = "Planter", size = Vector3.new(w * 0.45, 1.8, 4.2), cframe = CFrame.new(pos + Vector3.new(-w * 0.15, ry + 0.9, -d * 0.15)), color = Color3.fromRGB(212, 150, 98), parent = m })
		makeFlowerBush(m, pos + Vector3.new(-w * 0.15, ry + 1.5, -d * 0.15), 1.1)
	elseif roofStyle == 2 then
		-- Wooden rooftop water tower
		makePart({ name = "TowerLegs", size = Vector3.new(4.2, 3.2, 4.2), cframe = CFrame.new(pos + Vector3.new(-w * 0.18, ry + 1.6, -d * 0.15)), color = Color3.fromRGB(148, 163, 184), parent = m })
		makePart({
			name = "WaterTank",
			size = Vector3.new(5.5, 5.2, 5.2),
			cframe = CFrame.new(pos + Vector3.new(-w * 0.18, ry + 5.6, -d * 0.15)) * CFrame.Angles(0, 0, math.rad(90)),
			color = Color3.fromRGB(212, 163, 115),
			shape = Enum.PartType.Cylinder,
			parent = m,
		})
	elseif roofStyle == 3 then
		-- Glowing pastel billboard sign
		makePart({ name = "SignFrame", size = Vector3.new(math.min(14, w * 0.55), 4.2, 1.0), cframe = CFrame.new(pos + Vector3.new(0, ry + 2.4, d * 0.2)), color = roofCol, parent = m })
		makePart({ name = "SignGlow", size = Vector3.new(math.min(12, w * 0.45), 2.4, 1.2), cframe = CFrame.new(pos + Vector3.new(0, ry + 2.4, d * 0.2)), color = Color3.fromRGB(255, 248, 198), material = Enum.Material.Neon, canCollide = false, parent = m })
	else
		-- Modern mechanical penthouse & AC units
		makePart({ name = "AcUnit1", size = Vector3.new(6.2, 3.4, 5.2), cframe = CFrame.new(pos + Vector3.new(w * 0.16, ry + 1.7, -d * 0.12)), color = Color3.fromRGB(220, 228, 238), parent = m })
		makePart({ name = "AcUnit2", size = Vector3.new(4.0, 2.2, 4.0), cframe = CFrame.new(pos + Vector3.new(-w * 0.2, ry + 1.1, d * 0.14)), color = Color3.fromRGB(203, 213, 225), parent = m })
	end
end

local function makeCrosswalk(parent: Instance, cx: number, cz: number, orientEW: boolean)
	for i = -2, 2 do
		if orientEW then
			makePart({
				name = "Crosswalk",
				size = Vector3.new(7.5, 0.08, 1.8),
				cframe = CFrame.new(cx, 0.27, cz + i * 3.4),
				color = Color3.fromRGB(255, 253, 246),
				canCollide = false,
				parent = parent,
			})
		else
			makePart({
				name = "Crosswalk",
				size = Vector3.new(1.8, 0.08, 7.5),
				cframe = CFrame.new(cx + i * 3.4, 0.27, cz),
				color = Color3.fromRGB(255, 253, 246),
				canCollide = false,
				parent = parent,
			})
		end
	end
end

local function addBlockSidewalk(parent: Instance, xMin: number, xMax: number, zMin: number, zMax: number)
	local w = xMax - xMin
	local d = zMax - zMin
	if w <= 0 or d <= 0 then
		return
	end
	makePart({
		name = "CitySidewalk",
		size = Vector3.new(w, 0.42, d),
		cframe = CFrame.new((xMin + xMax) * 0.5, 0.12, (zMin + zMax) * 0.5),
		color = Color3.fromRGB(255, 234, 204),
		parent = parent,
	})
end

function WorldBuilder.setupLighting()
	Lighting.ClockTime = 11.2
	Lighting.Brightness = 2.4
	Lighting.Ambient = Color3.fromRGB(172, 180, 175)
	Lighting.OutdoorAmbient = Color3.fromRGB(190, 198, 185)
	Lighting.ColorShift_Top = Color3.fromRGB(255, 250, 235)
	Lighting.GlobalShadows = true
	Lighting.ShadowSoftness = 0.25

	if not Lighting:FindFirstChildOfClass("Atmosphere") then
		local atm = Instance.new("Atmosphere")
		atm.Density = 0.20
		atm.Offset = 0.25
		atm.Color = Color3.fromRGB(224, 245, 218)
		atm.Decay = Color3.fromRGB(194, 232, 248)
		atm.Glare = 0.12
		atm.Haze = 1.15
		atm.Parent = Lighting
	end

	if not Lighting:FindFirstChildOfClass("BloomEffect") then
		local bloom = Instance.new("BloomEffect")
		bloom.Intensity = 0.22
		bloom.Size = 18
		bloom.Threshold = 1.45
		bloom.Parent = Lighting
	end
end

function WorldBuilder.buildWorld(): Folder
	WorldBuilder.setupLighting()

	local existing = Workspace:FindFirstChild("PawWorld")
	if existing then
		existing:Destroy()
	end

	local world = Instance.new("Folder")
	world.Name = "PawWorld"
	world.Parent = Workspace

	-- 1. Vast sunlit pastel meadow ground (2600x2600 so baseplate edges NEVER appear on camera!)
	makePart({
		name = "MeadowGround",
		size = Vector3.new(2600, 4, 2600),
		cframe = CFrame.new(0, -2, 0),
		color = Color3.fromRGB(205, 234, 158),
		material = Enum.Material.SmoothPlastic,
		parent = world,
	})

	-- Rolling distant pastel hills framing the horizon in every direction!
	local hillSpecs = {
		{ -760, -680, 420, 90, 320 }, { 0, -760, 560, 110, 300 }, { 760, -680, 440, 95, 340 },
		{ -760, 680, 440, 85, 320 }, { 0, 760, 540, 100, 300 }, { 760, 680, 420, 90, 320 },
		{ -860, 0, 320, 95, 580 }, { 860, 0, 320, 95, 580 },
	}
	for _, h in ipairs(hillSpecs) do
		makePart({
			name = "HorizonHill",
			size = Vector3.new(h[3], h[4], h[5]),
			cframe = CFrame.new(h[1], h[4] * 0.25, h[2]),
			color = Color3.fromRGB(184, 224, 146),
			shape = Enum.PartType.Ball,
			canCollide = false,
			parent = world,
		})
	end

	-- 2. Full Multi-Block Downtown Road Grid (extends cleanly out to ±660 studs!)
	local roads = Instance.new("Folder")
	roads.Name = "CityRoads"
	roads.Parent = world

	local roadCol = Color3.fromRGB(166, 176, 190)
	local dashCol = Color3.fromRGB(255, 252, 242)
	local ewRoads = { -416, -276, -92, 92, 276, 416 }
	local nsRoads = { -596, -462, -268, 268, 462, 596 }

	for _, rz in ipairs(ewRoads) do
		makePart({
			name = "AvenueEW",
			size = Vector3.new(1480, 0.35, 20),
			cframe = CFrame.new(0, 0.06, rz),
			color = roadCol,
			parent = roads,
		})
		for dx = -680, 680, 20 do
			local nearCross = false
			for _, rx in ipairs(nsRoads) do
				if math.abs(dx - rx) < 14 then
					nearCross = true
					break
				end
			end
			if not nearCross and math.abs(dx) > 14 then
				makePart({
					name = "RoadDash",
					size = Vector3.new(9, 0.08, 0.9),
					cframe = CFrame.new(dx, 0.26, rz),
					color = dashCol,
					canCollide = false,
					parent = roads,
				})
			end
		end
	end

	for _, rx in ipairs(nsRoads) do
		makePart({
			name = "AvenueNS",
			size = Vector3.new(20, 0.35, 1280),
			cframe = CFrame.new(rx, 0.06, 0),
			color = roadCol,
			parent = roads,
		})
		for dz = -580, 580, 20 do
			local nearCross = false
			for _, rz in ipairs(ewRoads) do
				if math.abs(dz - rz) < 14 then
					nearCross = true
					break
				end
			end
			if not nearCross then
				makePart({
					name = "RoadDash",
					size = Vector3.new(0.9, 0.08, 9),
					cframe = CFrame.new(rx, 0.26, dz),
					color = dashCol,
					canCollide = false,
					parent = roads,
				})
			end
		end
	end

	-- Central North & South Connector Boulevards splitting Plots 1/2 and Plots 3/4 cleanly!
	for _, cz in ipairs({ -346, 346 }) do
		makePart({
			name = "CenterConnector",
			size = Vector3.new(20, 0.35, 488),
			cframe = CFrame.new(0, 0.06, cz),
			color = roadCol,
			parent = roads,
		})
	end

	-- Crisp Zebra Crosswalks around Paw Park & Central Boulevards!
	for _, cx in ipairs({ -160, 0, 160 }) do
		makeCrosswalk(roads, cx, -92, true)
		makeCrosswalk(roads, cx, 92, true)
	end
	for _, cz in ipairs({ -152, 0, 152 }) do
		makeCrosswalk(roads, -268, cz, false)
		makeCrosswalk(roads, 268, cz, false)
	end

	-- 3. GRAND CENTRAL PAW PARK (x ∈ [-248, +248], z ∈ [-74, +74])
	local park = Instance.new("Folder")
	park.Name = "PawPark"
	park.Parent = world

	makePart({ name = "ParkLawn", size = Vector3.new(492, 0.4, 146), cframe = CFrame.new(0, 0.12, 0), color = Color3.fromRGB(168, 226, 138), parent = park })
	makePart({ name = "ParkPathEW", size = Vector3.new(494, 0.48, 14), cframe = CFrame.new(0, 0.18, 0), color = Color3.fromRGB(252, 232, 200), parent = park })
	makePart({ name = "ParkPathNS", size = Vector3.new(14, 0.48, 148), cframe = CFrame.new(0, 0.18, 0), color = Color3.fromRGB(252, 232, 200), parent = park })
	makePart({ name = "ParkLoopN", size = Vector3.new(340, 0.46, 8), cframe = CFrame.new(0, 0.17, -46), color = Color3.fromRGB(248, 234, 210), parent = park })
	makePart({ name = "ParkLoopS", size = Vector3.new(340, 0.46, 8), cframe = CFrame.new(0, 0.17, 46), color = Color3.fromRGB(248, 234, 210), parent = park })
	makePart({ name = "FountainPlaza", size = Vector3.new(44, 0.52, 44), cframe = CFrame.new(0, 0.2, 0), color = Color3.fromRGB(255, 238, 209), parent = park })

	-- Central Paw Park Fountain
	makePart({ name = "FountainBasinRim", size = Vector3.new(24, 2.2, 24), cframe = CFrame.new(0, 1.3, 0), color = Color3.fromRGB(247, 241, 228), parent = park })
	makePart({ name = "FountainWater", size = Vector3.new(21, 1.8, 21), cframe = CFrame.new(0, 1.55, 0), color = Color3.fromRGB(110, 215, 250), material = Enum.Material.Glass, transparency = 0.2, parent = park })
	makePart({ name = "FountainPillar", size = Vector3.new(4.2, 6.5, 4.2), cframe = CFrame.new(0, 3.6, 0), color = Color3.fromRGB(245, 236, 218), parent = park })
	local spout = makePart({
		name = "FountainSpout",
		size = Vector3.new(3.4, 5.5, 3.4),
		cframe = CFrame.new(0, 9.0, 0),
		color = Color3.fromRGB(178, 240, 255),
		material = Enum.Material.Neon,
		transparency = 0.25,
		canCollide = false,
		shape = Enum.PartType.Ball,
		parent = park,
	})
	spout:SetAttribute("AnimTag", "FountainSpout")

	-- Twin Storybook Gazebos & Duck Pond inside Paw Park!
	makeGazebo(park, Vector3.new(-155, 0.3, -24), Color3.fromRGB(244, 162, 97))
	makeGazebo(park, Vector3.new(155, 0.3, 24), Color3.fromRGB(116, 198, 242))

	-- Sparkling Duck Pond (East-North lawn)
	makePart({ name = "DuckPondRim", size = Vector3.new(38, 0.6, 26), cframe = CFrame.new(112, 0.35, -34), color = Color3.fromRGB(236, 228, 214), parent = park })
	makePart({ name = "DuckPondWater", size = Vector3.new(34, 0.7, 22), cframe = CFrame.new(112, 0.42, -34), color = Color3.fromRGB(96, 212, 248), material = Enum.Material.Glass, transparency = 0.18, parent = park })
	for _, lp in ipairs({ { 104, -30 }, { 118, -38 }, { 122, -29 }, { 102, -38 } }) do
		makePart({ name = "LilyPad", size = Vector3.new(0.25, 3.2, 3.2), cframe = CFrame.new(lp[1], 0.8, lp[2]) * CFrame.Angles(0, 0, math.rad(90)), color = Color3.fromRGB(74, 222, 128), shape = Enum.PartType.Cylinder, canCollide = false, parent = park })
	end

	-- Park Benches & Sidewalk Cafés along Paw Park!
	makeBench(park, CFrame.new(0, 0.45, -18))
	makeBench(park, CFrame.new(0, 0.45, 18) * CFrame.Angles(0, math.pi, 0))
	makeBench(park, CFrame.new(-18, 0.45, 0) * CFrame.Angles(0, math.rad(90), 0))
	makeBench(park, CFrame.new(18, 0.45, 0) * CFrame.Angles(0, math.rad(-90), 0))
	makeBench(park, CFrame.new(-80, 0.45, -10))
	makeBench(park, CFrame.new(80, 0.45, 10) * CFrame.Angles(0, math.pi, 0))

	makeCafePatio(park, Vector3.new(-110, 0.3, 28), Color3.fromRGB(251, 113, 133))
	makeCafePatio(park, Vector3.new(-92, 0.3, 28), Color3.fromRGB(56, 189, 248))
	makeCafePatio(park, Vector3.new(95, 0.3, 28), Color3.fromRGB(251, 191, 36))

	-- Lush Park Trees & Flowerbeds!
	local parkTrees = {
		{ x = -46, z = -24, s = 1.2, sakura = true }, { x = -78, z = -34, s = 1.15, sakura = false }, { x = -118, z = -28, s = 1.25, sakura = true }, { x = -198, z = -32, s = 1.2, sakura = false }, { x = -228, z = -56, s = 1.1, sakura = true },
		{ x = 46, z = -24, s = 1.15, sakura = false }, { x = 74, z = -34, s = 1.2, sakura = true }, { x = 165, z = -36, s = 1.2, sakura = false }, { x = 210, z = -28, s = 1.25, sakura = true }, { x = 232, z = -56, s = 1.1, sakura = false },
		{ x = -48, z = 28, s = 1.15, sakura = false }, { x = -76, z = 56, s = 1.2, sakura = true }, { x = -148, z = 32, s = 1.25, sakura = false }, { x = -198, z = 28, s = 1.15, sakura = true }, { x = -228, z = 56, s = 1.1, sakura = false },
		{ x = 48, z = 28, s = 1.2, sakura = true }, { x = 76, z = 56, s = 1.15, sakura = false }, { x = 126, z = 56, s = 1.2, sakura = true }, { x = 198, z = 32, s = 1.2, sakura = false }, { x = 228, z = 56, s = 1.15, sakura = true },
		{ x = -30, z = -56, s = 1.0, sakura = false }, { x = 30, z = -56, s = 1.05, sakura = true }, { x = -30, z = 56, s = 1.05, sakura = true }, { x = 30, z = 56, s = 1.0, sakura = false },
	}
	for _, t in ipairs(parkTrees) do
		makePuffyTree(park, Vector3.new(t.x, 0.3, t.z), t.s, t.sakura)
	end
	for _, fb in ipairs({
		{ -28, -24 }, { 28, -24 }, { -28, 24 }, { 28, 24 }, { -135, -14 }, { 135, 14 }, { -180, -14 }, { 180, -14 },
	}) do
		makeFlowerBush(park, Vector3.new(fb[1], 0.3, fb[2]), 1.15)
	end

	-- Vintage Streetlamps along every major Paw Park boulevard!
	for lx = -240, 240, 60 do
		makeStreetLamp(world, Vector3.new(lx, 0.25, -78))
		makeStreetLamp(world, Vector3.new(lx, 0.25, 78))
		makeStreetLamp(world, Vector3.new(lx, 0.25, -104))
		makeStreetLamp(world, Vector3.new(lx, 0.25, 104))
	end
	for lz = -200, 200, 65 do
		makeStreetLamp(world, Vector3.new(-254, 0.25, lz))
		makeStreetLamp(world, Vector3.new(254, 0.25, lz))
	end

	-- 4. BUSTLING SURROUNDING PASTEL DOWNTOWN CITY (80+ Buildings, Cafés, Apartments & Skyline!)
	local city = Instance.new("Folder")
	city.Name = "PastelCity"
	city.Parent = world

	local pastelWalls = {
		Color3.fromRGB(255, 226, 202),
		Color3.fromRGB(208, 238, 255),
		Color3.fromRGB(255, 214, 230),
		Color3.fromRGB(226, 218, 255),
		Color3.fromRGB(255, 244, 198),
		Color3.fromRGB(206, 246, 222),
		Color3.fromRGB(255, 234, 218),
	}
	local roofAccents = {
		Color3.fromRGB(245, 130, 104),
		Color3.fromRGB(92, 174, 242),
		Color3.fromRGB(242, 128, 172),
		Color3.fromRGB(168, 132, 246),
		Color3.fromRGB(245, 186, 78),
		Color3.fromRGB(76, 198, 138),
		Color3.fromRGB(251, 146, 60),
	}
	local awningCols = {
		Color3.fromRGB(251, 113, 133),
		Color3.fromRGB(52, 211, 153),
		Color3.fromRGB(56, 189, 248),
		Color3.fromRGB(251, 191, 36),
	}

	-- Sidewalk pads beneath every downtown city block (generous room for North Yard Expansion 3 on all 6 plots!)
	local sidewalkBlocks = {
		-- North Downtown Ring (z ∈ [-406, -286])
		{ -586, -472, -406, -286 }, { -452, -278, -406, -286 }, { -258, -10, -406, -286 }, { 10, 258, -406, -286 }, { 278, 452, -406, -286 }, { 472, 586, -406, -286 },
		-- South Downtown Ring (z ∈ [286, 406])
		{ -586, -472, 286, 406 }, { -452, -278, 286, 406 }, { -258, -10, 286, 406 }, { 10, 258, 286, 406 }, { 278, 452, 286, 406 }, { 472, 586, 286, 406 },
		-- West Mid-Blocks (flanking Plot 5) & Far-West Blocks
		{ -452, -278, -266, -156 }, { -452, -278, 156, 266 },
		{ -586, -472, -266, -102 }, { -586, -472, -82, 82 }, { -586, -472, 102, 266 },
		-- East Mid-Blocks (flanking Plot 6) & Far-East Blocks
		{ 278, 452, -266, -156 }, { 278, 452, 156, 266 },
		{ 472, 586, -266, -102 }, { 472, 586, -82, 82 }, { 472, 586, 102, 266 },
	}
	for _, sb in ipairs(sidewalkBlocks) do
		addBlockSidewalk(city, sb[1], sb[2], sb[3], sb[4])
	end

	local bIdx = 0
	local function placeBlockCluster(xMin: number, xMax: number, zMin: number, zMax: number, cols: number, rows: number, minH: number, maxH: number)
		local stepX = (xMax - xMin) / cols
		local stepZ = (zMax - zMin) / rows
		for ix = 1, cols do
			for iz = 1, rows do
				bIdx += 1
				local cx = xMin + (ix - 0.5) * stepX
				local cz = zMin + (iz - 0.5) * stepZ
				local bw = math.clamp(stepX * 0.66 + ((bIdx * 7) % 7) - 3, 24, 42)
				local bd = math.clamp(stepZ * 0.66 + ((bIdx * 11) % 7) - 3, 22, 38)
				local bh = minH + ((bIdx * 19) % math.max(8, maxH - minH))
				local cIdx = ((bIdx - 1) % #pastelWalls) + 1
				local awn: Color3? = if bh <= 38 then awningCols[((bIdx - 1) % #awningCols) + 1] else nil
				local roofStyle = ((bIdx - 1) % 4) + 1
				makeCityBuilding(city, Vector3.new(cx, 0.25, cz), bw, bh, bd, pastelWalls[cIdx], roofAccents[cIdx], awn, roofStyle)
				-- Add lively cafe umbrellas & boulevard trees between buildings!
				if bIdx % 3 == 0 then
					makePuffyTree(city, Vector3.new(cx + bw * 0.5 + 5, 0.25, cz + bd * 0.4), 1.05, bIdx % 2 == 0)
				elseif awn then
					makeCafePatio(city, Vector3.new(cx - 6, 0.3, cz + bd * 0.5 + 6), awningCols[(bIdx % #awningCols) + 1])
				end
			end
		end
	end

	-- Inner North & South Downtown Blocks (right across the boulevards from every player's tower!)
	placeBlockCluster(-252, -16, -398, -294, 4, 2, 26, 76)
	placeBlockCluster(16, 252, -398, -294, 4, 2, 28, 82)
	placeBlockCluster(-252, -16, 294, 398, 4, 2, 22, 62)
	placeBlockCluster(16, 252, 294, 398, 4, 2, 24, 68)

	-- Corner Downtown Blocks (NW, NE, SW, SE around Plots 1–6!)
	placeBlockCluster(-446, -284, -398, -294, 3, 2, 32, 86)
	placeBlockCluster(284, 446, -398, -294, 3, 2, 34, 92)
	placeBlockCluster(-446, -284, 294, 398, 3, 2, 26, 68)
	placeBlockCluster(284, 446, 294, 398, 3, 2, 28, 72)

	-- Mid-Corner Shop Blocks right next to Plots 1, 2, 3, 4, 5, 6!
	placeBlockCluster(-446, -284, -258, -164, 3, 1, 22, 46)
	placeBlockCluster(-446, -284, 164, 258, 3, 1, 22, 46)
	placeBlockCluster(284, 446, -258, -164, 3, 1, 24, 48)
	placeBlockCluster(284, 446, 164, 258, 3, 1, 24, 48)

	-- Far-West & Far-East Boulevard Skylines
	placeBlockCluster(-580, -478, -258, -108, 2, 2, 34, 78)
	placeBlockCluster(-580, -478, -76, 76, 2, 3, 30, 88)
	placeBlockCluster(-580, -478, 108, 258, 2, 2, 28, 70)
	placeBlockCluster(478, 580, -258, -108, 2, 2, 34, 82)
	placeBlockCluster(478, 580, -76, 76, 2, 3, 30, 92)
	placeBlockCluster(478, 580, 108, 258, 2, 2, 28, 72)

	-- Outer Skyline Backdrop Rings (North z ≈ -485, South z ≈ +485) for breathtaking skyscraper horizons!
	placeBlockCluster(-520, 520, -530, -436, 11, 1, 48, 125)
	placeBlockCluster(-520, 520, 436, 525, 11, 1, 38, 98)

	-- Cute parked pastel cars along downtown curbs!
	local parkedList = {
		{ x = -195, z = -103, yaw = 90, col = Color3.fromRGB(251, 191, 36) },
		{ x = -45, z = -103, yaw = -90, col = Color3.fromRGB(167, 139, 250) },
		{ x = 65, z = -103, yaw = 90, col = Color3.fromRGB(52, 211, 153) },
		{ x = 195, z = 103, yaw = -90, col = Color3.fromRGB(251, 113, 133) },
		{ x = -125, z = 103, yaw = 90, col = Color3.fromRGB(56, 189, 248) },
		{ x = -280, z = -155, yaw = 0, col = Color3.fromRGB(251, 146, 60) },
		{ x = 280, z = 155, yaw = 180, col = Color3.fromRGB(244, 114, 182) },
	}
	for _, pc in ipairs(parkedList) do
		makeParkedCar(city, CFrame.new(pc.x, 0.25, pc.z) * CFrame.Angles(0, math.rad(pc.yaw), 0), pc.col)
	end

	-- 5. Central Spawn Pad overlooking Paw Park fountain (players immediately teleport to their plot on join!)
	local spawnPad = Instance.new("SpawnLocation")
	spawnPad.Name = "PawParkSpawn"
	spawnPad.Anchored = true
	spawnPad.Size = Vector3.new(10, 0.5, 10)
	spawnPad.CFrame = CFrame.new(0, 0.55, 24)
	spawnPad.Color = Color3.fromRGB(254, 243, 199)
	spawnPad.Material = Enum.Material.SmoothPlastic
	spawnPad.Neutral = true
	spawnPad.Parent = world

	-- 6. Prepare all 6 Multiplayer Skyscraper Plots with manicured sidewalk plazas & decorative perimeter trees!
	local plotsFolder = Instance.new("Folder")
	plotsFolder.Name = "TowerPlots"
	plotsFolder.Parent = world

	for _, p in ipairs(Layout.PLOTS) do
		local pf = Instance.new("Folder")
		pf.Name = "Plot_" .. tostring(p.id)
		pf:SetAttribute("PlotIndex", p.id)
		pf:SetAttribute("OwnerUserId", 0)
		pf:SetAttribute("OwnerName", "")
		pf.Parent = plotsFolder

		local origin = Layout.getPlotOriginCFrame(p.id)
		-- Generous cream-peach sidewalk plaza beneath the expanded building, amenity wing & 12-Lot yard!
		makePart({
			name = "PlotSidewalk",
			size = Vector3.new(228, 0.5, 90),
			cframe = origin * CFrame.new(-30, 0.15, 0),
			color = Color3.fromRGB(255, 234, 204),
			parent = pf,
		})
		-- Framing decorative corner trees around each skyscraper plot (keeping North Yard corridor clear!)
		for _, off in ipairs({
			Vector3.new(-144, 0.35, 40),
			Vector3.new(78, 0.35, -40),
			Vector3.new(78, 0.35, 40),
		}) do
			local wp = (origin * CFrame.new(off)).Position
			makePuffyTree(pf, wp, 0.95, p.id % 2 == 0)
		end
		-- Cozy "Available Skyscraper Lot" garden placeholder (hidden automatically once claimed!)
		local emptyGarden = Instance.new("Folder")
		emptyGarden.Name = "EmptyPlotGarden"
		emptyGarden.Parent = pf
		makePart({
			name = "GardenLawn",
			size = Vector3.new(110, 0.55, 68),
			cframe = origin * CFrame.new(15, 0.35, 0),
			color = Color3.fromRGB(168, 226, 138),
			parent = emptyGarden,
		})
		makeGazebo(emptyGarden, (origin * CFrame.new(15, 0.5, 0)).Position, Color3.fromRGB(251, 191, 36))
		makePuffyTree(emptyGarden, (origin * CFrame.new(-22, 0.5, -18)).Position, 1.05, true)
		makePuffyTree(emptyGarden, (origin * CFrame.new(50, 0.5, 18)).Position, 1.05, false)
	end

	return world
end

return WorldBuilder
