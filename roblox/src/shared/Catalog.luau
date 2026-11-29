--!strict
-- Paw Street Tower — Complete Economy, Recipes, Tech Tree, Upgrades & Skyscraper Catalog

local Catalog = {}

Catalog.MAX_FLOORS = 20
Catalog.ROOMS_PER_FLOOR = 6
Catalog.YARD_LOTS_PER_WING = 6
Catalog.MAX_YARD_EXPANSIONS = 3 -- Up to 18 outdoor lots (Main + West Annex + North Yard)!
Catalog.YARD_EXPANSION_COST = 1100
Catalog.YARD_EXPANSION_COSTS = { 1100, 4500 }

function Catalog.getNextYardExpansionCost(curExpansions: number?): number
	local idx = math.clamp(curExpansions or 1, 1, #Catalog.YARD_EXPANSION_COSTS)
	return Catalog.YARD_EXPANSION_COSTS[idx] or 4500
end

Catalog.FLOOR_COSTS = {
	1400, -- Floor 2
	2800, -- Floor 3
	5000, -- Floor 4
	8200, -- Floor 5
	12500, -- Floor 6
	18000, -- Floor 7
	25000, -- Floor 8
	34000, -- Floor 9
	46000, -- Floor 10
	60000, -- Floor 11
	78000, -- Floor 12
	100000, -- Floor 13
	128000, -- Floor 14
	160000, -- Floor 15
	200000, -- Floor 16
	250000, -- Floor 17
	310000, -- Floor 18
	385000, -- Floor 19
	475000, -- Floor 20
}

Catalog.TECH_STAGES = {
	{
		id = "TECH_SILICON",
		order = 1,
		name = "Stage 1: Silicon & Microchips",
		cost = 350,
		unlocksSummary = "Silicon, Wafers, Chips + Yard Micro-Reactor",
		description = "Opens Silicon importing, Wafer Slicing, Microchip Fabs, and your brownout-proof Micro-Reactor.",
	},
	{
		id = "TECH_POLYMER",
		order = 2,
		name = "Stage 2: Polymers, Boards & Batteries",
		cost = 950,
		requires = "TECH_SILICON",
		unlocksSummary = "Polymer, Chassis, Carbon, Batteries, Logic Boards",
		description = "Adds intermediate hardware manufacturing for Chassis Shells, Power Cells, and Logic Boards.",
	},
	{
		id = "TECH_COMPUTERS",
		order = 3,
		name = "Stage 3: CatBook PCs & Drones",
		cost = 2200,
		requires = "TECH_POLYMER",
		unlocksSummary = "CatBook PCs & Courier Drones",
		description = "Combine Logic Boards, Chassis, and Batteries into high-margin CatBook PCs and Courier Drones.",
	},
	{
		id = "TECH_QUANT_AI",
		order = 4,
		name = "Stage 4: Quant Cat AI Autopilot",
		cost = 3500,
		requires = "TECH_COMPUTERS",
		unlocksSummary = "Quant AI Desk (Auto-adjusts Buy/Sell limits!)",
		description = "Feed CatBook PCs into a Quant AI Desk to automatically manage Buy & Sell price limits.",
	},
	{
		id = "TECH_DATACENTER",
		order = 5,
		name = "Stage 5: Servers, Quantum & Oracle AI",
		cost = 7500,
		requires = "TECH_QUANT_AI",
		unlocksSummary = "Server Clusters, Quantum Rigs, Oracle AI Core (Shock Predictor)",
		description = "Build endgame Datacenter hardware and power the Oracle AI Core to predict & front-run Market Shocks.",
	},
}

Catalog.TECH_BY_ID = {} :: { [string]: any }
for _, tech in ipairs(Catalog.TECH_STAGES) do
	Catalog.TECH_BY_ID[tech.id] = tech
end

Catalog.RESOURCE_LIST = {
	"ORE",
	"ENERGY",
	"ALLOY",
	"SILICON",
	"WAFER",
	"CHIP",
	"POLYMER",
	"CASING",
	"COMPOSITE",
	"BATTERY",
	"CIRCUIT",
	"COMPUTER",
	"DRONE",
	"SERVER_RACK",
	"QUANTUM",
	"AI_CORE",
}

Catalog.RESOURCES = {
	ORE = {
		id = "ORE", name = "Raw Ore", short = "ORE", colorHex = "#d97706", tier = 0,
		basePrice = 4.0, minPrice = 1.5, maxPrice = 11.0, volatility = 0.35, elasticity = 0.055,
	},
	ENERGY = {
		id = "ENERGY", name = "Grid Power", short = "NRG", colorHex = "#eab308", tier = 0,
		basePrice = 3.0, minPrice = 1.0, maxPrice = 12.5, volatility = 0.55, elasticity = 0.045,
	},
	ALLOY = {
		id = "ALLOY", name = "Refined Alloy", short = "ALY", colorHex = "#ea580c", tier = 1,
		basePrice = 18.0, minPrice = 7.5, maxPrice = 39.0, volatility = 0.78, elasticity = 0.15,
	},
	SILICON = {
		id = "SILICON", name = "Raw Silicon", short = "SIL", colorHex = "#0891b2", tier = 0,
		requiredTech = "TECH_SILICON",
		basePrice = 6.5, minPrice = 2.5, maxPrice = 16.0, volatility = 0.48, elasticity = 0.075,
	},
	WAFER = {
		id = "WAFER", name = "Silicon Wafer", short = "WFR", colorHex = "#0284c7", tier = 1,
		requiredTech = "TECH_SILICON",
		basePrice = 26.0, minPrice = 11.0, maxPrice = 54.0, volatility = 0.95, elasticity = 0.20,
	},
	CHIP = {
		id = "CHIP", name = "Microchip", short = "CHP", colorHex = "#2563eb", tier = 2,
		requiredTech = "TECH_SILICON",
		basePrice = 82.0, minPrice = 38.0, maxPrice = 170.0, volatility = 2.2, elasticity = 0.45,
	},
	POLYMER = {
		id = "POLYMER", name = "Polymer Resin", short = "PLY", colorHex = "#9333ea", tier = 0,
		requiredTech = "TECH_POLYMER",
		basePrice = 7.0, minPrice = 3.0, maxPrice = 18.0, volatility = 0.50, elasticity = 0.075,
	},
	CASING = {
		id = "CASING", name = "Chassis Shell", short = "CSG", colorHex = "#db2777", tier = 1,
		requiredTech = "TECH_POLYMER",
		basePrice = 28.5, minPrice = 12.0, maxPrice = 60.0, volatility = 1.0, elasticity = 0.22,
	},
	COMPOSITE = {
		id = "COMPOSITE", name = "Carbon Frame", short = "CMP", colorHex = "#7c3aed", tier = 1,
		requiredTech = "TECH_POLYMER",
		basePrice = 27.5, minPrice = 12.0, maxPrice = 58.0, volatility = 1.05, elasticity = 0.22,
	},
	BATTERY = {
		id = "BATTERY", name = "Power Cell", short = "BAT", colorHex = "#65a30d", tier = 2,
		requiredTech = "TECH_POLYMER",
		basePrice = 46.0, minPrice = 20.0, maxPrice = 95.0, volatility = 1.45, elasticity = 0.32,
	},
	CIRCUIT = {
		id = "CIRCUIT", name = "Logic Board", short = "PCB", colorHex = "#0d9488", tier = 2,
		requiredTech = "TECH_POLYMER",
		basePrice = 142.0, minPrice = 68.0, maxPrice = 285.0, volatility = 3.4, elasticity = 0.72,
	},
	COMPUTER = {
		id = "COMPUTER", name = "CatBook PC", short = "PC", colorHex = "#4f46e5", tier = 3,
		requiredTech = "TECH_COMPUTERS",
		basePrice = 315.0, minPrice = 155.0, maxPrice = 610.0, volatility = 7.5, elasticity = 1.45,
	},
	DRONE = {
		id = "DRONE", name = "Courier Drone", short = "DRN", colorHex = "#16a34a", tier = 3,
		requiredTech = "TECH_COMPUTERS",
		basePrice = 310.0, minPrice = 150.0, maxPrice = 600.0, volatility = 7.2, elasticity = 1.40,
	},
	SERVER_RACK = {
		id = "SERVER_RACK", name = "Server Cluster", short = "SRV", colorHex = "#e11d48", tier = 4,
		requiredTech = "TECH_DATACENTER",
		basePrice = 920.0, minPrice = 480.0, maxPrice = 1750.0, volatility = 18.0, elasticity = 3.6,
	},
	QUANTUM = {
		id = "QUANTUM", name = "Quantum Rig", short = "QTM", colorHex = "#be123c", tier = 4,
		requiredTech = "TECH_DATACENTER",
		basePrice = 1680.0, minPrice = 880.0, maxPrice = 3200.0, volatility = 32.0, elasticity = 6.2,
	},
	AI_CORE = {
		id = "AI_CORE", name = "Oracle AI Core", short = "AIC", colorHex = "#059669", tier = 4,
		requiredTech = "TECH_DATACENTER",
		basePrice = 2750.0, minPrice = 1450.0, maxPrice = 5200.0, volatility = 54.0, elasticity = 9.5,
	},
}

Catalog.BLUEPRINT_ORDER = {
	-- Step 1: Supply & Storage
	"IMP_ORE", "IMP_ENERGY", "WAREHOUSE", "IMP_SILICON", "GEN_REACTOR", "IMP_POLYMER",
	-- Step 2: Craft / Fab Desks
	"PROC_SMELTER", "PROC_WAFER", "PROC_FAB", "PROC_CASING", "PROC_CHEM",
	"PROC_BATTERY", "PROC_CIRCUIT", "PROC_COMPUTER", "PROC_DRONE",
	"PROC_SERVER", "PROC_QUANTUM", "PROC_AI_CORE",
	-- Step 3: Sell Desks
	"SELL_ALLOY", "SELL_ENERGY", "SELL_WAFER", "SELL_CHIP", "SELL_CASING",
	"SELL_COMPOSITE", "SELL_BATTERY", "SELL_CIRCUIT", "SELL_COMPUTER",
	"SELL_DRONE", "SELL_SERVER", "SELL_QUANTUM", "SELL_AI_CORE",
	-- Step 4: AI Autopilot
	"AI_QUANT_DESK", "AI_ORACLE_CORE",
}

Catalog.BLUEPRINTS = {
	-- === STEP 1: SUPPLY & BUFFER ===
	IMP_ORE = {
		id = "IMP_ORE", name = "Ore Loading Dock", catTitle = "Dock Foreman", catBreed = "TABBY",
		zone = "OUTDOOR", kind = "IMPORTER", pipelineStage = 1, tier = 0,
		colorHex = "#d97706", buildCost = 90, upgradeBaseCost = 110,
		resource = "ORE", baseRate = 1.6, storageCapacity = 32,
	},
	IMP_ENERGY = {
		id = "IMP_ENERGY", name = "Grid Power Sub", catTitle = "Spark Tech", catBreed = "TUXEDO",
		zone = "OUTDOOR", kind = "IMPORTER", pipelineStage = 1, tier = 0,
		colorHex = "#eab308", buildCost = 85, upgradeBaseCost = 105,
		resource = "ENERGY", baseRate = 1.9, storageCapacity = 32,
	},
	WAREHOUSE = {
		id = "WAREHOUSE", name = "Catbox Storage", catTitle = "Box Napper", catBreed = "RAGDOLL",
		zone = "BOTH", kind = "WAREHOUSE", pipelineStage = 1, tier = 0,
		colorHex = "#64748b", buildCost = 120, upgradeBaseCost = 150,
		storageCapacity = 85, holdingFeePerUnitSec = 0.014,
	},
	IMP_SILICON = {
		id = "IMP_SILICON", name = "Silicon Yard Bay", catTitle = "Sand Hauler", catBreed = "GINGER",
		zone = "OUTDOOR", kind = "IMPORTER", pipelineStage = 1, tier = 0,
		requiredTech = "TECH_SILICON",
		colorHex = "#0891b2", buildCost = 175, upgradeBaseCost = 195,
		resource = "SILICON", baseRate = 1.4, storageCapacity = 32,
	},
	GEN_REACTOR = {
		id = "GEN_REACTOR", name = "Yard Micro-Reactor", catTitle = "Nuclear Whiskers", catBreed = "TUXEDO",
		zone = "OUTDOOR", kind = "GENERATOR", pipelineStage = 1, tier = 1,
		requiredTech = "TECH_SILICON",
		colorHex = "#ca8a04", buildCost = 650, upgradeBaseCost = 700,
		resource = "ENERGY", baseRate = 2.6, operatingCostPerSec = 1.6, storageCapacity = 45,
	},
	SELL_ENERGY = {
		id = "SELL_ENERGY", name = "Energy Trading Desk", catTitle = "Power Broker", catBreed = "TUXEDO",
		zone = "BOTH", kind = "SELLER", pipelineStage = 3, tier = 1,
		requiredTech = "TECH_SILICON",
		colorHex = "#eab308", buildCost = 160, upgradeBaseCost = 190,
		resource = "ENERGY", baseRate = 2.0, storageCapacity = 35,
	},
	IMP_POLYMER = {
		id = "IMP_POLYMER", name = "Polymer Tank Bay", catTitle = "Resin Loader", catBreed = "CALICO",
		zone = "OUTDOOR", kind = "IMPORTER", pipelineStage = 1, tier = 0,
		requiredTech = "TECH_POLYMER",
		colorHex = "#9333ea", buildCost = 210, upgradeBaseCost = 225,
		resource = "POLYMER", baseRate = 1.35, storageCapacity = 32,
	},

	-- === STEP 2: CRAFT / FAB DESKS ===
	PROC_SMELTER = {
		id = "PROC_SMELTER", name = "Alloy Forge Desk", catTitle = "Smithy Cat", catBreed = "GINGER",
		zone = "INDOOR", kind = "PROCESSOR", pipelineStage = 2, tier = 1,
		colorHex = "#ea580c", buildCost = 150, upgradeBaseCost = 175, storageCapacity = 24,
		recipe = { inputs = { ORE = 2, ENERGY = 1 }, output = "ALLOY", outputQty = 1, cycleSeconds = 1.8, operatingCostPerSec = 0.6 },
	},
	PROC_WAFER = {
		id = "PROC_WAFER", name = "Wafer Slicer Desk", catTitle = "Cleanroom Kitty", catBreed = "SIAMESE",
		zone = "INDOOR", kind = "PROCESSOR", pipelineStage = 2, tier = 1,
		requiredTech = "TECH_SILICON",
		colorHex = "#0284c7", buildCost = 260, upgradeBaseCost = 290, storageCapacity = 24,
		recipe = { inputs = { SILICON = 2, ENERGY = 1 }, output = "WAFER", outputQty = 1, cycleSeconds = 2.0, operatingCostPerSec = 0.9 },
	},
	PROC_FAB = {
		id = "PROC_FAB", name = "Microchip Fab Desk", catTitle = "Chip Architect", catBreed = "SIAMESE",
		zone = "INDOOR", kind = "PROCESSOR", pipelineStage = 2, tier = 2,
		requiredTech = "TECH_SILICON",
		colorHex = "#2563eb", buildCost = 540, upgradeBaseCost = 590, storageCapacity = 22,
		recipe = { inputs = { WAFER = 2, ENERGY = 1 }, output = "CHIP", outputQty = 1, cycleSeconds = 2.5, operatingCostPerSec = 1.8 },
	},
	PROC_CASING = {
		id = "PROC_CASING", name = "Chassis Mold Bench", catTitle = "Design Cat", catBreed = "CALICO",
		zone = "INDOOR", kind = "PROCESSOR", pipelineStage = 2, tier = 1,
		requiredTech = "TECH_POLYMER",
		colorHex = "#db2777", buildCost = 290, upgradeBaseCost = 310, storageCapacity = 24,
		recipe = { inputs = { POLYMER = 2, ORE = 1 }, output = "CASING", outputQty = 1, cycleSeconds = 2.1, operatingCostPerSec = 0.95 },
	},
	PROC_CHEM = {
		id = "PROC_CHEM", name = "Carbon Lab Desk", catTitle = "Chemist Cat", catBreed = "RAGDOLL",
		zone = "INDOOR", kind = "PROCESSOR", pipelineStage = 2, tier = 1,
		requiredTech = "TECH_POLYMER",
		colorHex = "#7c3aed", buildCost = 340, upgradeBaseCost = 370, storageCapacity = 24,
		recipe = { inputs = { POLYMER = 2, ENERGY = 1 }, output = "COMPOSITE", outputQty = 1, cycleSeconds = 2.2, operatingCostPerSec = 1.1 },
	},
	PROC_BATTERY = {
		id = "PROC_BATTERY", name = "Battery Cell Desk", catTitle = "Volt Kitten", catBreed = "TABBY",
		zone = "INDOOR", kind = "PROCESSOR", pipelineStage = 2, tier = 2,
		requiredTech = "TECH_POLYMER",
		colorHex = "#65a30d", buildCost = 420, upgradeBaseCost = 460, storageCapacity = 22,
		recipe = { inputs = { ALLOY = 1, POLYMER = 1, ENERGY = 1 }, output = "BATTERY", outputQty = 1, cycleSeconds = 2.3, operatingCostPerSec = 1.4 },
	},
	PROC_CIRCUIT = {
		id = "PROC_CIRCUIT", name = "Logic Board Bench", catTitle = "Solder Cat", catBreed = "TUXEDO",
		zone = "INDOOR", kind = "PROCESSOR", pipelineStage = 2, tier = 2,
		requiredTech = "TECH_POLYMER",
		colorHex = "#0d9488", buildCost = 780, upgradeBaseCost = 840, storageCapacity = 20,
		recipe = { inputs = { CHIP = 1, ALLOY = 1 }, output = "CIRCUIT", outputQty = 1, cycleSeconds = 2.7, operatingCostPerSec = 2.4 },
	},
	PROC_COMPUTER = {
		id = "PROC_COMPUTER", name = "CatBook PC Desk", catTitle = "Hardware Dev", catBreed = "PERSIAN",
		zone = "INDOOR", kind = "PROCESSOR", pipelineStage = 2, tier = 3,
		requiredTech = "TECH_COMPUTERS",
		colorHex = "#4f46e5", buildCost = 1350, upgradeBaseCost = 1450, storageCapacity = 16,
		recipe = { inputs = { CIRCUIT = 1, CASING = 1, BATTERY = 1 }, output = "COMPUTER", outputQty = 1, cycleSeconds = 3.1, operatingCostPerSec = 3.8 },
	},
	PROC_DRONE = {
		id = "PROC_DRONE", name = "Drone Studio Desk", catTitle = "Aero Engineer", catBreed = "GINGER",
		zone = "INDOOR", kind = "PROCESSOR", pipelineStage = 2, tier = 3,
		requiredTech = "TECH_COMPUTERS",
		colorHex = "#16a34a", buildCost = 1400, upgradeBaseCost = 1500, storageCapacity = 16,
		recipe = { inputs = { CIRCUIT = 1, BATTERY = 1, COMPOSITE = 1 }, output = "DRONE", outputQty = 1, cycleSeconds = 3.2, operatingCostPerSec = 4.0 },
	},
	PROC_SERVER = {
		id = "PROC_SERVER", name = "Server Rack Suite", catTitle = "SysAdmin Cat", catBreed = "VOID",
		zone = "INDOOR", kind = "PROCESSOR", pipelineStage = 2, tier = 4,
		requiredTech = "TECH_DATACENTER",
		colorHex = "#e11d48", buildCost = 2900, upgradeBaseCost = 2800, storageCapacity = 12,
		recipe = { inputs = { COMPUTER = 2, COMPOSITE = 1, ENERGY = 2 }, output = "SERVER_RACK", outputQty = 1, cycleSeconds = 3.8, operatingCostPerSec = 6.5 },
	},
	PROC_QUANTUM = {
		id = "PROC_QUANTUM", name = "Quantum Cryo Lab", catTitle = "Dr. Purr", catBreed = "SIAMESE",
		zone = "INDOOR", kind = "PROCESSOR", pipelineStage = 2, tier = 4,
		requiredTech = "TECH_DATACENTER",
		colorHex = "#be123c", buildCost = 5200, upgradeBaseCost = 4800, storageCapacity = 10,
		recipe = { inputs = { SERVER_RACK = 1, DRONE = 1 }, output = "QUANTUM", outputQty = 1, cycleSeconds = 4.4, operatingCostPerSec = 10.5 },
	},
	PROC_AI_CORE = {
		id = "PROC_AI_CORE", name = "Neural AI Suite", catTitle = "Chief AI Cat", catBreed = "VOID",
		zone = "INDOOR", kind = "PROCESSOR", pipelineStage = 2, tier = 4,
		requiredTech = "TECH_DATACENTER",
		colorHex = "#059669", buildCost = 9500, upgradeBaseCost = 8500, storageCapacity = 8,
		recipe = { inputs = { QUANTUM = 1, COMPUTER = 1, ENERGY = 2 }, output = "AI_CORE", outputQty = 1, cycleSeconds = 5.0, operatingCostPerSec = 16.0 },
	},

	-- === STEP 3: SELL DESKS ===
	SELL_ALLOY = {
		id = "SELL_ALLOY", name = "Alloy Sales Desk", catTitle = "Sales Kitty", catBreed = "PERSIAN",
		zone = "INDOOR", kind = "SELLER", pipelineStage = 3, tier = 1,
		colorHex = "#ea580c", buildCost = 110, upgradeBaseCost = 140,
		resource = "ALLOY", baseRate = 1.4, storageCapacity = 30,
	},
	SELL_WAFER = {
		id = "SELL_WAFER", name = "Wafer Sales Desk", catTitle = "Silicon Rep", catBreed = "SIAMESE",
		zone = "INDOOR", kind = "SELLER", pipelineStage = 3, tier = 1,
		requiredTech = "TECH_SILICON",
		colorHex = "#0284c7", buildCost = 160, upgradeBaseCost = 185,
		resource = "WAFER", baseRate = 1.35, storageCapacity = 30,
	},
	SELL_CHIP = {
		id = "SELL_CHIP", name = "Chip Trading Desk", catTitle = "Tech Broker", catBreed = "SIAMESE",
		zone = "INDOOR", kind = "SELLER", pipelineStage = 3, tier = 2,
		requiredTech = "TECH_SILICON",
		colorHex = "#2563eb", buildCost = 340, upgradeBaseCost = 370,
		resource = "CHIP", baseRate = 1.2, storageCapacity = 26,
	},
	SELL_CASING = {
		id = "SELL_CASING", name = "Chassis Sales Desk", catTitle = "Retail Cat", catBreed = "CALICO",
		zone = "INDOOR", kind = "SELLER", pipelineStage = 3, tier = 1,
		requiredTech = "TECH_POLYMER",
		colorHex = "#db2777", buildCost = 170, upgradeBaseCost = 195,
		resource = "CASING", baseRate = 1.35, storageCapacity = 30,
	},
	SELL_COMPOSITE = {
		id = "SELL_COMPOSITE", name = "Carbon Sales Desk", catTitle = "Aero Rep", catBreed = "RAGDOLL",
		zone = "INDOOR", kind = "SELLER", pipelineStage = 3, tier = 1,
		requiredTech = "TECH_POLYMER",
		colorHex = "#7c3aed", buildCost = 210, upgradeBaseCost = 230,
		resource = "COMPOSITE", baseRate = 1.3, storageCapacity = 30,
	},
	SELL_BATTERY = {
		id = "SELL_BATTERY", name = "Battery Sales Desk", catTitle = "Charge Rep", catBreed = "TABBY",
		zone = "INDOOR", kind = "SELLER", pipelineStage = 3, tier = 2,
		requiredTech = "TECH_POLYMER",
		colorHex = "#65a30d", buildCost = 240, upgradeBaseCost = 270,
		resource = "BATTERY", baseRate = 1.25, storageCapacity = 28,
	},
	SELL_CIRCUIT = {
		id = "SELL_CIRCUIT", name = "Board Trading Desk", catTitle = "Senior Broker", catBreed = "TUXEDO",
		zone = "INDOOR", kind = "SELLER", pipelineStage = 3, tier = 2,
		requiredTech = "TECH_POLYMER",
		colorHex = "#0d9488", buildCost = 480, upgradeBaseCost = 520,
		resource = "CIRCUIT", baseRate = 1.1, storageCapacity = 24,
	},
	SELL_COMPUTER = {
		id = "SELL_COMPUTER", name = "CatBook Storefront", catTitle = "VP Sales Cat", catBreed = "PERSIAN",
		zone = "INDOOR", kind = "SELLER", pipelineStage = 3, tier = 3,
		requiredTech = "TECH_COMPUTERS",
		colorHex = "#4f46e5", buildCost = 850, upgradeBaseCost = 920,
		resource = "COMPUTER", baseRate = 0.95, storageCapacity = 20,
	},
	SELL_DRONE = {
		id = "SELL_DRONE", name = "Drone Export Desk", catTitle = "Fleet Broker", catBreed = "GINGER",
		zone = "INDOOR", kind = "SELLER", pipelineStage = 3, tier = 3,
		requiredTech = "TECH_COMPUTERS",
		colorHex = "#16a34a", buildCost = 880, upgradeBaseCost = 940,
		resource = "DRONE", baseRate = 0.95, storageCapacity = 20,
	},
	SELL_SERVER = {
		id = "SELL_SERVER", name = "Cloud Sales Desk", catTitle = "Enterprise Cat", catBreed = "VOID",
		zone = "INDOOR", kind = "SELLER", pipelineStage = 3, tier = 4,
		requiredTech = "TECH_DATACENTER",
		colorHex = "#e11d48", buildCost = 1650, upgradeBaseCost = 1750,
		resource = "SERVER_RACK", baseRate = 0.75, storageCapacity = 16,
	},
	SELL_QUANTUM = {
		id = "SELL_QUANTUM", name = "Quantum Desk", catTitle = "Director Purr", catBreed = "SIAMESE",
		zone = "INDOOR", kind = "SELLER", pipelineStage = 3, tier = 4,
		requiredTech = "TECH_DATACENTER",
		colorHex = "#be123c", buildCost = 2600, upgradeBaseCost = 2800,
		resource = "QUANTUM", baseRate = 0.65, storageCapacity = 14,
	},
	SELL_AI_CORE = {
		id = "SELL_AI_CORE", name = "AI Core Exchange", catTitle = "Singularity CEO", catBreed = "VOID",
		zone = "INDOOR", kind = "SELLER", pipelineStage = 3, tier = 4,
		requiredTech = "TECH_DATACENTER",
		colorHex = "#059669", buildCost = 4200, upgradeBaseCost = 4400,
		resource = "AI_CORE", baseRate = 0.55, storageCapacity = 12,
	},

	-- === STEP 4: AI AUTOPILOT HUBS ===
	AI_QUANT_DESK = {
		id = "AI_QUANT_DESK", name = "Quant AI Desk (T1)", catTitle = "Quant Cat", catBreed = "VOID",
		zone = "INDOOR", kind = "AI_HUB", pipelineStage = 4, tier = 3,
		requiredTech = "TECH_QUANT_AI",
		colorHex = "#0ea5e9", buildCost = 1200, upgradeBaseCost = 1300,
		resource = "COMPUTER", aiTier = 1, aiFuelDurationSec = 22,
		operatingCostPerSec = 2.0, storageCapacity = 12,
	},
	AI_ORACLE_CORE = {
		id = "AI_ORACLE_CORE", name = "Oracle AI Core (T2)", catTitle = "Oracle CTO", catBreed = "VOID",
		zone = "INDOOR", kind = "AI_HUB", pipelineStage = 4, tier = 4,
		requiredTech = "TECH_DATACENTER",
		colorHex = "#10b981", buildCost = 4800, upgradeBaseCost = 4500,
		resource = "AI_CORE", aiTier = 2, aiFuelDurationSec = 32,
		operatingCostPerSec = 6.0, storageCapacity = 8,
	},
}

Catalog.UPGRADES = {
	{
		id = "INSIDER_FORECAST", name = "Catnip News Wire", cost = 450,
		description = "Reveals the next Market Shock in the top ticker before it hits.",
	},
	{
		id = "BULK_FREIGHT", name = "Express Roller Chairs", cost = 700,
		description = "+35% delivery capacity across all office courier lanes.",
	},
	{
		id = "OFFICE_WING_1", name = "Break Room Espresso Bar", cost = 850,
		requiredTech = "TECH_SILICON",
		description = "Trims operating costs by 10% across all rooms.",
	},
	{
		id = "LEAN_OPS", name = "Automatic Treat Dispensers", cost = 1100,
		requiredTech = "TECH_SILICON",
		description = "-28% operating overhead on all desks, reactors, AI suites, and storage.",
	},
	{
		id = "CONTRACT_DESK", name = "Purr-suasive Brokers", cost = 1400,
		requiredTech = "TECH_POLYMER",
		description = "+25% bonus payout and +20% deadline time on all new Client Contracts.",
	},
	{
		id = "ALGO_TRADING", name = "Stealth Cat-Pool Trades", cost = 2100,
		requiredTech = "TECH_COMPUTERS",
		description = "-40% market price impact when buying/selling volume.",
	},
	{
		id = "OFFICE_WING_2", name = "Executive Penthouse Perks", cost = 3200,
		requiredTech = "TECH_COMPUTERS",
		description = "+15% faster work speed for every cat desk in the tower.",
	},
	{
		id = "CREDIT_PRIME", name = "Nine-Lives Credit Line", cost = 1200,
		requiredTech = "TECH_SILICON",
		description = "Cuts credit interest in half (0.15%/s) and unlocks $1,500 emergency draws.",
	},
}

Catalog.UPGRADE_BY_ID = {} :: { [string]: any }
for _, u in ipairs(Catalog.UPGRADES) do
	Catalog.UPGRADE_BY_ID[u.id] = u
end

Catalog.SHOCK_TEMPLATES = {
	{ title = "GRID BROWNOUT", description = "City power crunch spikes ENERGY +80%!", resource = "ENERGY", priceMultiplier = 1.8, durationSec = 28 },
	{ title = "ORE BARGE GLUT", description = "Oversupplied barges crash ORE -45% — stock up!", resource = "ORE", priceMultiplier = 0.55, durationSec = 30 },
	{ title = "ALLOY CONSTRUCTION BOOM", description = "Cat-tower skyscrapers push ALLOY +60%!", resource = "ALLOY", priceMultiplier = 1.6, durationSec = 26 },
	{ title = "SILICON WAFER CRUNCH", description = "Foundry backlog spikes WAFER +65%!", resource = "WAFER", priceMultiplier = 1.65, durationSec = 28 },
	{ title = "CHIP SQUEEZE", description = "Gaming console rush pushes CHIP +65%!", resource = "CHIP", priceMultiplier = 1.65, durationSec = 28 },
	{ title = "BATTERY RECALL SURGE", description = "EV demand bids POWER CELLS +60%!", resource = "BATTERY", priceMultiplier = 1.6, durationSec = 28 },
	{ title = "BACK-TO-OFFICE PC BOOM", description = "Cat startups bid CATBOOK PCs +60%!", resource = "COMPUTER", priceMultiplier = 1.6, durationSec = 30 },
	{ title = "DRONE DELIVERY CRAZE", description = "Parcel firms push COURIER DRONES +55%!", resource = "DRONE", priceMultiplier = 1.55, durationSec = 30 },
	{ title = "POLYMER SURPLUS", description = "Plastic surplus drops POLYMER -40%!", resource = "POLYMER", priceMultiplier = 0.6, durationSec = 28 },
	{ title = "CLOUD SERVER SHORTAGE", description = "Datacenters bid SERVER CLUSTERS +60%!", resource = "SERVER_RACK", priceMultiplier = 1.6, durationSec = 30 },
	{ title = "AI SINGULARITY HYPE", description = "Mega-corps bid ORACLE AI CORES +65%!", resource = "AI_CORE", priceMultiplier = 1.65, durationSec = 30 },
}

Catalog.CONTRACT_CLIENTS = {
	"PURR-FECT LOGISTICS",
	"MEOW-MICRO CORP",
	"WHISKER FOUNDRY",
	"PAW ORBITAL SYSTEMS",
	"CATNIP CLOUD INC.",
	"TABBY TELECOM",
	"CLAW & ORDER TECH",
	"FELINE LABS",
	"HYPERION MEOW-PUTE",
}

-- Safe Color3 converter (returns RGB table outside Roblox runtime for pure Luau testing)
function Catalog.hexToRGB(hex: string): (number, number, number)
	local clean = string.gsub(hex, "#", "")
	local r = tonumber(string.sub(clean, 1, 2), 16) or 255
	local g = tonumber(string.sub(clean, 3, 4), 16) or 255
	local b = tonumber(string.sub(clean, 5, 6), 16) or 255
	return r / 255, g / 255, b / 255
end

function Catalog.hexToColor3(hex: string): any
	local r, g, b = Catalog.hexToRGB(hex)
	if Color3 then
		return Color3.new(r, g, b)
	end
	return { R = r, G = g, B = b }
end

function Catalog.getNextFloorCost(floorsUnlocked: number): number
	local idx = math.max(1, floorsUnlocked)
	if idx <= #Catalog.FLOOR_COSTS then
		return Catalog.FLOOR_COSTS[idx]
	end
	return math.floor(475000 * (1.24 ^ (idx - #Catalog.FLOOR_COSTS)) + 0.5)
end

function Catalog.getYardSlots(yardExpansions: number?): { any }
	local exp = math.min(Catalog.MAX_YARD_EXPANSIONS, math.max(1, yardExpansions or 1))
	local count = exp * Catalog.YARD_LOTS_PER_WING
	local list = {}
	for i = 1, count do
		table.insert(list, {
			slotId = "Y" .. tostring(i),
			label = string.format("LOT %02d", i),
			zone = "OUTDOOR",
			floor = 0,
			index = i - 1, -- 0-based index matching Layout.luau
		})
	end
	return list
end

function Catalog.getFloorSlots(floor: number): { any }
	local list = {}
	for i = 1, Catalog.ROOMS_PER_FLOOR do
		table.insert(list, {
			slotId = "F" .. tostring(floor) .. "_R" .. tostring(i),
			label = tostring(floor) .. "0" .. tostring(i),
			zone = "INDOOR",
			floor = floor,
			index = i - 1,
		})
	end
	return list
end

function Catalog.getSlotMeta(slotId: string): any
	if string.sub(slotId, 1, 1) == "Y" then
		local num = tonumber(string.sub(slotId, 2))
		local maxLots = Catalog.MAX_YARD_EXPANSIONS * Catalog.YARD_LOTS_PER_WING
		if num and num >= 1 and num <= maxLots then
			return {
				slotId = slotId,
				label = string.format("LOT %02d", num),
				zone = "OUTDOOR",
				floor = 0,
				index = num - 1,
			}
		end
	end
	local fStr, rStr = string.match(slotId, "^F(%d+)_R(%d+)$")
	if fStr and rStr then
		local fl = tonumber(fStr)
		local rm = tonumber(rStr)
		if fl and rm and fl >= 1 and fl <= Catalog.MAX_FLOORS and rm >= 1 and rm <= Catalog.ROOMS_PER_FLOOR then
			return {
				slotId = slotId,
				label = tostring(fl) .. "0" .. tostring(rm),
				zone = "INDOOR",
				floor = fl,
				index = rm - 1,
			}
		end
	end
	return nil
end

function Catalog.getVisibleCatCount(node: any): number
	local bp = Catalog.BLUEPRINTS[node.blueprintId]
	if not bp then
		return 1
	end
	if bp.kind == "WAREHOUSE" then
		return math.min(3, math.max(1, math.ceil(node.level / 2)))
	end
	return math.min(6, math.max(1, node.level))
end

function Catalog.getNodeStorageCap(node: any): number
	local bp = Catalog.BLUEPRINTS[node.blueprintId]
	if not bp then
		return 20
	end
	return math.floor(bp.storageCapacity * (1 + (node.level - 1) * 0.55) + 0.5)
end

function Catalog.getNodeUpgradeCost(node: any): number
	local bp = Catalog.BLUEPRINTS[node.blueprintId]
	if not bp then
		return 100
	end
	return math.floor(bp.upgradeBaseCost * (1.65 ^ (node.level - 1)) + 0.5)
end

function Catalog.getEdgeUpgradeCost(edge: any): number
	return math.floor(60 * (1.7 ^ (edge.level - 1)) + 0.5)
end

function Catalog.getEdgeCapacity(level: number, hasBulkFreight: boolean?): number
	local base = 1.6 * (1.55 ^ (level - 1))
	local val = if hasBulkFreight then base * 1.35 else base
	return math.floor(val * 100 + 0.5) / 100
end

function Catalog.formatMoney(amount: number): string
	local sign = ""
	local n = amount
	if n < 0 then
		sign = "-"
		n = -n
	end
	if n >= 1000000 then
		return string.format("%s$%.2fM", sign, n / 1000000)
	elseif n >= 10000 then
		return string.format("%s$%.1fK", sign, n / 1000)
	end
	local rounded = math.floor(n + 0.5)
	local s = tostring(rounded)
	local revWithCommas = string.gsub(string.reverse(s), "(%d%d%d)", "%1,")
	local formatted = string.reverse(revWithCommas)
	if string.sub(formatted, 1, 1) == "," then
		formatted = string.sub(formatted, 2)
	end
	return sign .. "$" .. formatted
end

return Catalog
