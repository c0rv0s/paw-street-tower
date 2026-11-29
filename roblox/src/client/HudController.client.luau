--!strict
-- Paw Street Tower — Sunlit Pastel Roblox ScreenGui HUD, Room Inspector, Markets & Modals

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local StarterGui = game:GetService("StarterGui")
local TextChatService = game:GetService("TextChatService")

-- Keep Roblox's default top-right PlayerList & top-left Chat clear of our tycoon HUD bar!
pcall(function()
	StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.PlayerList, false)
end)
pcall(function()
	local chatCfg = TextChatService:FindFirstChildOfClass("ChatWindowConfiguration")
	if chatCfg then
		chatCfg.HorizontalAlignment = Enum.HorizontalAlignment.Left
		chatCfg.VerticalAlignment = Enum.VerticalAlignment.Bottom
	end
end)

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Catalog = require(Shared:WaitForChild("Catalog"))
local SimEngine = require(Shared:WaitForChild("SimEngine"))
local MonetizationConfig = require(Shared:WaitForChild("MonetizationConfig"))
local ClientState = require(script.Parent:WaitForChild("ClientState"))

local localPlayer = Players.LocalPlayer
local playerGui = localPlayer:WaitForChild("PlayerGui")

-- === PASTEL DESIGN TOKENS ===
local C_CREAM = Color3.fromRGB(255, 253, 245)
local C_CARD = Color3.fromRGB(252, 248, 236)
local C_BORDER = Color3.fromRGB(224, 212, 190)
local C_TEXT = Color3.fromRGB(45, 36, 27)
local C_MUTED = Color3.fromRGB(115, 102, 88)
local C_GREEN = Color3.fromRGB(16, 185, 129)
local C_GREEN_DARK = Color3.fromRGB(5, 150, 105)
local C_RED = Color3.fromRGB(220, 38, 38)
local C_AMBER = Color3.fromRGB(245, 158, 11)
local C_AMBER_BG = Color3.fromRGB(254, 243, 199)
local C_SKY = Color3.fromRGB(14, 165, 233)
local C_SKY_BG = Color3.fromRGB(224, 242, 254)
local C_PURPLE = Color3.fromRGB(124, 58, 237)

-- === UI HELPER CONSTRUCTORS ===
local function addCorner(inst: GuiObject, radius: number)
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, radius)
	c.Parent = inst
end

local function addStroke(inst: GuiObject, color: Color3, thickness: number?)
	local s = Instance.new("UIStroke")
	s.Color = color
	s.Thickness = thickness or 1.5
	s.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	s.Parent = inst
	return s
end

local function addPad(inst: GuiObject, px: number, py: number?)
	local p = Instance.new("UIPadding")
	p.PaddingLeft = UDim.new(0, px)
	p.PaddingRight = UDim.new(0, px)
	p.PaddingTop = UDim.new(0, py or px)
	p.PaddingBottom = UDim.new(0, py or px)
	p.Parent = inst
end

local function makeFrame(parent: Instance, name: string, size: UDim2, pos: UDim2, bg: Color3, radius: number?): Frame
	local f = Instance.new("Frame")
	f.Name = name
	f.Size = size
	f.Position = pos
	f.BackgroundColor3 = bg
	f.BorderSizePixel = 0
	if radius then
		addCorner(f, radius)
	end
	f.Parent = parent
	return f
end

local function makeLabel(parent: Instance, text: string, size: UDim2, pos: UDim2, font: Enum.Font, textSize: number, color: Color3, alignX: Enum.TextXAlignment?): TextLabel
	local l = Instance.new("TextLabel")
	l.Size = size
	l.Position = pos
	l.BackgroundTransparency = 1
	l.Font = font
	l.TextSize = textSize
	l.TextColor3 = color
	l.Text = text
	l.TextXAlignment = alignX or Enum.TextXAlignment.Left
	l.TextTruncate = Enum.TextTruncate.AtEnd
	l.Parent = parent
	return l
end

local function makeButton(parent: Instance, text: string, size: UDim2, pos: UDim2, bg: Color3, textCol: Color3, onClick: () -> ()): TextButton
	local b = Instance.new("TextButton")
	b.Size = size
	b.Position = pos
	b.BackgroundColor3 = bg
	b.BorderSizePixel = 0
	b.AutoButtonColor = true
	b.Font = Enum.Font.GothamBold
	b.TextSize = 12
	b.TextColor3 = textCol
	b.Text = text
	addCorner(b, 7)
	b.Parent = parent
	b.MouseButton1Click:Connect(onClick)
	return b
end

local function clearChildren(parent: Instance)
	for _, c in ipairs(parent:GetChildren()) do
		if c:IsA("GuiObject") then
			c:Destroy()
		end
	end
end

-- === ROOT SCREEN GUI ===
local gui = Instance.new("ScreenGui")
gui.Name = "PawStreetTowerHUD"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = false
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui

-- === 1. TOP BAR ===
local topBar = makeFrame(gui, "TopBar", UDim2.new(1, -16, 0, 48), UDim2.fromOffset(8, 6), C_CREAM, 12)
addStroke(topBar, C_BORDER, 1.5)

makeLabel(topBar, "🐾 PAW STREET TOWER", UDim2.fromOffset(185, 48), UDim2.fromOffset(12, 0), Enum.Font.GothamBlack, 14, C_TEXT)

local function makeStatChip(x: number, w: number, caption: string): TextLabel
	makeLabel(topBar, caption, UDim2.fromOffset(w, 14), UDim2.fromOffset(x, 6), Enum.Font.GothamBold, 9, C_MUTED)
	return makeLabel(topBar, "—", UDim2.fromOffset(w, 22), UDim2.fromOffset(x, 20), Enum.Font.GothamBlack, 14, C_TEXT)
end

local cashLbl = makeStatChip(204, 108, "TREASURY")
local profitLbl = makeStatChip(318, 100, "PROFIT / SEC")
local catsLbl = makeStatChip(424, 72, "CAT STAFF")
local aiLbl = makeStatChip(502, 92, "AI AUTOPILOT")
local ordersLbl = makeStatChip(600, 74, "ORDERS")

-- Top-right action buttons (fixed widths so nothing shifts!)
local btnHolder = makeFrame(topBar, "Buttons", UDim2.new(0, 710, 1, 0), UDim2.new(1, -718, 0, 0), C_CREAM)
btnHolder.BackgroundTransparency = 1
local btnLayout = Instance.new("UIListLayout")
btnLayout.FillDirection = Enum.FillDirection.Horizontal
btnLayout.HorizontalAlignment = Enum.HorizontalAlignment.Right
btnLayout.VerticalAlignment = Enum.VerticalAlignment.Center
btnLayout.Padding = UDim.new(0, 5)
btnLayout.Parent = btnHolder

local activeModal: string? = nil -- "RESEARCH" | "CONTRACTS" | "ROUTES" | "SHOP" | nil
local buildTab = 1 -- 1=SUPPLY, 2=CRAFT, 3=SELL, 4=AI
local leftExpanded = true
local refreshAll: () -> ()

local quickStartBtn = makeButton(btnHolder, "⚡ QUICK START", UDim2.fromOffset(102, 30), UDim2.new(), C_AMBER, C_TEXT, function()
	ClientState.invoke("quickStart")
end)

local shopBtn = makeButton(btnHolder, "🛒 SHOP", UDim2.fromOffset(88, 30), UDim2.new(), Color3.fromRGB(236, 72, 153), Color3.new(1, 1, 1), function()
	activeModal = if activeModal == "SHOP" then nil else "SHOP"
	refreshAll()
end)

local camModeBtn = makeButton(btnHolder, "🎥 ISO VIEW", UDim2.fromOffset(86, 30), UDim2.new(), C_SKY_BG, Color3.fromRGB(12, 74, 110), function()
	ClientState.setCameraMode(if ClientState.cameraMode == "ISO" then "WALK" else "ISO")
end)
addStroke(camModeBtn, C_SKY, 1.5)

local researchBtn = makeButton(btnHolder, "🔬 RESEARCH", UDim2.fromOffset(96, 30), UDim2.new(), C_GREEN, Color3.new(1, 1, 1), function()
	activeModal = if activeModal == "RESEARCH" then nil else "RESEARCH"
	refreshAll()
end)

local routesBtn = makeButton(btnHolder, "🐾 ROUTES", UDim2.fromOffset(82, 30), UDim2.new(), C_CARD, C_TEXT, function()
	activeModal = if activeModal == "ROUTES" then nil else "ROUTES"
	refreshAll()
end)
addStroke(routesBtn, C_BORDER, 1.5)

local contractsBtn = makeButton(btnHolder, "📋 ORDERS", UDim2.fromOffset(82, 30), UDim2.new(), C_CARD, C_TEXT, function()
	activeModal = if activeModal == "CONTRACTS" then nil else "CONTRACTS"
	refreshAll()
end)
addStroke(contractsBtn, C_BORDER, 1.5)

local tagsBtn = makeButton(btnHolder, "🏷️ TAGS", UDim2.fromOffset(62, 30), UDim2.new(), C_CARD, C_TEXT, function()
	ClientState.setShowTags(not ClientState.showTags)
end)
addStroke(tagsBtn, C_BORDER, 1.5)

local loanBtn = makeButton(btnHolder, "+$500", UDim2.fromOffset(54, 30), UDim2.new(), C_CARD, C_TEXT, function()
	local snap = ClientState.snapshot
	if snap and (snap.debt or 0) > 0 and snap.cash >= 100 then
		ClientState.invoke("repayDebt")
	else
		ClientState.invoke("takeLoan")
	end
end)
addStroke(loanBtn, C_BORDER, 1.5)

-- === 2. LIVE MARKET SHOCK / TICKER BANNER ===
local tickerBar = makeFrame(gui, "TickerBar", UDim2.new(1, -16, 0, 26), UDim2.fromOffset(8, 58), C_AMBER_BG, 8)
addStroke(tickerBar, Color3.fromRGB(252, 211, 77), 1)
local tickerLbl = makeLabel(tickerBar, "🐾 PAW STREET MARKET FEED: STEADY — Click LOT 01 (+ BUILD) or press ⚡ QUICK START!", UDim2.new(1, -16, 1, 0), UDim2.fromOffset(10, 0), Enum.Font.GothamBold, 11, Color3.fromRGB(120, 53, 15))

-- === 3. LEFT SIDEBAR (TOWER FLOORS + LIVE MARKETS) ===
local leftPanel = makeFrame(gui, "LeftSidebar", UDim2.new(0, 248, 1, -100), UDim2.fromOffset(8, 90), C_CREAM, 12)
addStroke(leftPanel, C_BORDER, 1.5)

local collapseBtn: TextButton
collapseBtn = makeButton(gui, "◀", UDim2.fromOffset(26, 26), UDim2.fromOffset(258, 94), C_CREAM, C_TEXT, function()
	leftExpanded = not leftExpanded
	leftPanel.Visible = leftExpanded
	collapseBtn.Text = if leftExpanded then "◀" else "▶"
	collapseBtn.Position = if leftExpanded then UDim2.fromOffset(258, 94) else UDim2.fromOffset(8, 94)
end)
addStroke(collapseBtn, C_BORDER, 1.5)

-- Next Research quick-box inside Left Panel
local techQuickBox = makeFrame(leftPanel, "TechQuick", UDim2.new(1, -16, 0, 68), UDim2.fromOffset(8, 8), C_SKY_BG, 9)
addStroke(techQuickBox, Color3.fromRGB(125, 211, 252), 1)
local techQuickTitle = makeLabel(techQuickBox, "NEXT RESEARCH", UDim2.new(1, -12, 0, 18), UDim2.fromOffset(8, 4), Enum.Font.GothamBlack, 11, Color3.fromRGB(12, 74, 110))
local techQuickSub = makeLabel(techQuickBox, "", UDim2.new(1, -12, 0, 14), UDim2.fromOffset(8, 20), Enum.Font.GothamMedium, 10, Color3.fromRGB(51, 65, 85))
local techQuickBtn = makeButton(techQuickBox, "🔬 UNLOCK", UDim2.new(1, -16, 0, 24), UDim2.fromOffset(8, 38), C_GREEN, Color3.new(1, 1, 1), function()
	local snap = ClientState.snapshot
	if not snap then
		return
	end
	local nt = SimEngine.getNextAvailableTech(snap)
	if nt then
		ClientState.invoke("unlockTech", nt.id)
	end
end)

-- Floors Header + Scroll List
local floorsTitle = makeLabel(leftPanel, "🏢 TOWER FLOORS (1/20)", UDim2.new(1, -16, 0, 18), UDim2.fromOffset(10, 82), Enum.Font.GothamBlack, 11, C_MUTED)
local floorsScroll = Instance.new("ScrollingFrame")
floorsScroll.Name = "FloorsScroll"
floorsScroll.Size = UDim2.new(1, -14, 0.36, -34)
floorsScroll.Position = UDim2.fromOffset(7, 102)
floorsScroll.BackgroundTransparency = 1
floorsScroll.ScrollBarThickness = 5
floorsScroll.AutomaticCanvasSize = Enum.AutomaticSize.Y
floorsScroll.CanvasSize = UDim2.new(0, 0, 0, 0)
floorsScroll.Parent = leftPanel
local flList = Instance.new("UIListLayout")
flList.Padding = UDim.new(0, 5)
flList.Parent = floorsScroll

-- Live Markets Header + Scroll List
local marketsTitle = makeLabel(leftPanel, "📈 LIVE MARKETS", UDim2.new(1, -16, 0, 18), UDim2.new(0, 10, 0.36, 76), Enum.Font.GothamBlack, 11, C_MUTED)
local marketsScroll = Instance.new("ScrollingFrame")
marketsScroll.Name = "MarketsScroll"
marketsScroll.Size = UDim2.new(1, -14, 0.64, -104)
marketsScroll.Position = UDim2.new(0, 7, 0.36, 96)
marketsScroll.BackgroundTransparency = 1
marketsScroll.ScrollBarThickness = 5
marketsScroll.AutomaticCanvasSize = Enum.AutomaticSize.Y
marketsScroll.CanvasSize = UDim2.new(0, 0, 0, 0)
marketsScroll.Parent = leftPanel
local mkList = Instance.new("UIListLayout")
mkList.Padding = UDim.new(0, 4)
mkList.Parent = marketsScroll

-- === 4. RIGHT ROOM / BUILD INSPECTOR PANEL ===
local rightPanel = makeFrame(gui, "RightInspector", UDim2.new(0, 296, 1, -100), UDim2.new(1, -304, 0, 90), C_CREAM, 12)
addStroke(rightPanel, C_BORDER, 1.5)
rightPanel.Visible = false

local inspTitle = makeLabel(rightPanel, "ROOM INSPECTOR", UDim2.new(1, -46, 0, 24), UDim2.fromOffset(12, 8), Enum.Font.GothamBlack, 13, C_TEXT)
makeButton(rightPanel, "✕", UDim2.fromOffset(26, 26), UDim2.new(1, -34, 0, 7), C_CARD, C_TEXT, function()
	ClientState.selectSlot(nil)
end)

local inspScroll = Instance.new("ScrollingFrame")
inspScroll.Name = "InspScroll"
inspScroll.Size = UDim2.new(1, -16, 1, -44)
inspScroll.Position = UDim2.fromOffset(8, 38)
inspScroll.BackgroundTransparency = 1
inspScroll.ScrollBarThickness = 5
inspScroll.AutomaticCanvasSize = Enum.AutomaticSize.Y
inspScroll.CanvasSize = UDim2.new(0, 0, 0, 0)
inspScroll.Parent = rightPanel
local inspLayout = Instance.new("UIListLayout")
inspLayout.Padding = UDim.new(0, 7)
inspLayout.Parent = inspScroll

-- === 5. CENTER MODAL OVERLAY (RESEARCH / CONTRACTS / ROUTES) ===
local modalFrame = makeFrame(gui, "CenterModal", UDim2.fromOffset(560, 440), UDim2.new(0.5, -280, 0.5, -210), C_CREAM, 14)
addStroke(modalFrame, C_AMBER, 2)
modalFrame.Visible = false
modalFrame.ZIndex = 20

local modalTitle = makeLabel(modalFrame, "MODAL", UDim2.new(1, -54, 0, 28), UDim2.fromOffset(16, 10), Enum.Font.GothamBlack, 16, C_TEXT)
modalTitle.ZIndex = 21
local modalClose = makeButton(modalFrame, "✕", UDim2.fromOffset(30, 30), UDim2.new(1, -40, 0, 9), C_CARD, C_TEXT, function()
	activeModal = nil
	refreshAll()
end)
modalClose.ZIndex = 21

local modalScroll = Instance.new("ScrollingFrame")
modalScroll.Name = "ModalScroll"
modalScroll.Size = UDim2.new(1, -24, 1, -54)
modalScroll.Position = UDim2.fromOffset(12, 46)
modalScroll.BackgroundTransparency = 1
modalScroll.ScrollBarThickness = 6
modalScroll.AutomaticCanvasSize = Enum.AutomaticSize.Y
modalScroll.CanvasSize = UDim2.new(0, 0, 0, 0)
modalScroll.ZIndex = 21
modalScroll.Parent = modalFrame
local mLayout = Instance.new("UIListLayout")
mLayout.Padding = UDim.new(0, 8)
mLayout.Parent = modalScroll

-- === 6. BOTTOM TOAST & CAMERA CONTROLS HINT ===
local toastFrame = makeFrame(gui, "Toast", UDim2.fromOffset(340, 34), UDim2.new(0.5, -170, 1, -48), C_TEXT, 99)
toastFrame.Visible = false
toastFrame.ZIndex = 30
local toastLbl = makeLabel(toastFrame, "", UDim2.new(1, -20, 1, 0), UDim2.fromOffset(10, 0), Enum.Font.GothamBold, 12, Color3.new(1, 1, 1), Enum.TextXAlignment.Center)
toastLbl.ZIndex = 31

local toastSeq = 0
ClientState.onToast(function(msg: string, isGood: boolean)
	toastSeq += 1
	local mySeq = toastSeq
	toastLbl.Text = msg
	toastFrame.BackgroundColor3 = if isGood then Color3.fromRGB(22, 101, 52) else Color3.fromRGB(153, 27, 27)
	toastFrame.Visible = true
	task.delay(2.4, function()
		if toastSeq == mySeq then
			toastFrame.Visible = false
		end
	end)
end)

local hintBar = makeFrame(gui, "HintBar", UDim2.fromOffset(370, 26), UDim2.new(0.5, -185, 1, -34), C_CREAM, 8)
addStroke(hintBar, C_BORDER, 1)
local hintLbl = makeLabel(hintBar, "ISO: Drag/WASD pan · Right-drag/Q-E rotate · Wheel zoom · Tab = Walk", UDim2.new(1, -12, 1, 0), UDim2.fromOffset(6, 0), Enum.Font.GothamMedium, 10, C_MUTED, Enum.TextXAlignment.Center)

-- === RENDERING FUNCTIONS ===

local function refreshTopAndTicker()
	local snap = ClientState.snapshot
	local mkt = ClientState.market
	if not snap then
		return
	end

	cashLbl.Text = Catalog.formatMoney(snap.cash)
	cashLbl.TextColor3 = if snap.cash < 0 then C_RED else C_TEXT

	local net = snap.netCashPerSec or 0
	profitLbl.Text = string.format("%s$%.1f/s", if net >= 0 then "+" else "", net)
	profitLbl.TextColor3 = if net >= 0 then C_GREEN_DARK else C_RED

	catsLbl.Text = "🐱 " .. tostring(snap.totalCats or 0)

	if snap.activeAiTier == 2 then
		aiLbl.Text = "ORACLE T2"
		aiLbl.TextColor3 = C_GREEN_DARK
	elseif snap.activeAiTier == 1 then
		aiLbl.Text = "QUANT T1"
		aiLbl.TextColor3 = C_SKY
	else
		aiLbl.Text = "OFFLINE"
		aiLbl.TextColor3 = C_MUTED
	end

	local done = snap.stats and snap.stats.contractsCompleted or 0
	local fail = snap.stats and snap.stats.contractsFailed or 0
	ordersLbl.Text = if fail > 0 then string.format("%d / -%d", done, fail) else tostring(done)

	quickStartBtn.Visible = #snap.nodes == 0
	camModeBtn.Text = if ClientState.cameraMode == "ISO" then "🎥 ISO VIEW" else "🚶 WALK MODE"
	tagsBtn.Text = if ClientState.showTags then "🏷️ TAGS" else "🏷️ OFF"
	if (snap.debt or 0) > 0 then
		loanBtn.Text = "REPAY"
		loanBtn.BackgroundColor3 = Color3.fromRGB(254, 226, 226)
	else
		loanBtn.Text = if SimEngine.hasUpgrade(snap, "CREDIT_PRIME") then "+$1.5K" else "+$500"
		loanBtn.BackgroundColor3 = C_CARD
	end
	hintLbl.Text = if ClientState.cameraMode == "ISO"
		then "ISO: Drag/WASD pan · Right-drag/Q-E rotate · Wheel zoom · Tab = Walk"
		else "WALK: Explore your 20-floor tower & ride Twin Glass Elevators! · Tab = Iso"

	local affordRes = 0
	local nextTechAvail = SimEngine.getNextAvailableTech(snap)
	if nextTechAvail and snap.cash >= nextTechAvail.cost then
		affordRes += 1
	end
	for _, up in ipairs(Catalog.UPGRADES) do
		if not SimEngine.hasUpgrade(snap, up.id) and (not up.requiredTech or SimEngine.hasTech(snap, up.requiredTech)) and snap.cash >= up.cost then
			affordRes += 1
		end
	end
	researchBtn.Text = if affordRes > 0 then string.format("🔬 RESEARCH (%d)", affordRes) else "🔬 RESEARCH"

	if (snap.jamCount or 0) > 0 then
		routesBtn.Text = "🐾 " .. tostring(snap.jamCount) .. " JAM"
		routesBtn.BackgroundColor3 = C_AMBER_BG
	else
		routesBtn.Text = "🐾 ROUTES"
		routesBtn.BackgroundColor3 = C_CARD
	end

	local dailyReady = snap.dailyStatus and snap.dailyStatus.canClaim == true
	if dailyReady then
		shopBtn.Text = "🎁 DAILY!"
		shopBtn.BackgroundColor3 = Color3.fromRGB(236, 72, 153)
	else
		shopBtn.Text = "🛒 SHOP"
		shopBtn.BackgroundColor3 = Color3.fromRGB(139, 92, 246)
	end

	-- Ticker bar (Server-Wide Bull Market takes celebratory top billing!)
	local hasForecast = SimEngine.hasUpgrade(snap, "INSIDER_FORECAST") or snap.activeAiTier >= 2
	if mkt and mkt.bullMarket and (mkt.bullMarket.remainingSec or 0) > 0 then
		tickerBar.BackgroundColor3 = Color3.fromRGB(209, 250, 229)
		tickerLbl.TextColor3 = Color3.fromRGB(6, 95, 70)
		tickerLbl.Text = string.format(
			"🚀 SERVER BULL MARKET (+50%% ALL PRICES!) launched by %s · %ds left!",
			mkt.bullMarket.buyerName or "CEO",
			math.ceil(mkt.bullMarket.remainingSec)
		)
	elseif mkt and mkt.activeShock then
		tickerBar.BackgroundColor3 = C_AMBER_BG
		tickerLbl.TextColor3 = Color3.fromRGB(146, 64, 14)
		tickerLbl.Text = string.format(
			"⚡ MARKET SHOCK: %s — %s (%ds)",
			mkt.activeShock.title,
			mkt.activeShock.description,
			math.ceil(mkt.activeShock.remainingSec)
		)
	elseif mkt and hasForecast and mkt.upcomingShock then
		tickerBar.BackgroundColor3 = Color3.fromRGB(237, 233, 254)
		tickerLbl.TextColor3 = C_PURPLE
		tickerLbl.Text = string.format(
			"🔮 FORECAST (%ds): %s — %s",
			mkt.nextShockInSec or 0,
			mkt.upcomingShock.title,
			mkt.upcomingShock.description
		)
	else
		tickerBar.BackgroundColor3 = C_CARD
		tickerLbl.TextColor3 = C_MUTED
		local nt = SimEngine.getNextAvailableTech(snap)
		tickerLbl.Text = if #snap.nodes == 0
			then "🐾 Click LOT 01 (+ BUILD) to place an Ore Loading Dock, or click ⚡ QUICK START in the top bar!"
			elseif nt then "🐾 MARKET STEADY · Next Goal: Research " .. nt.name .. " (" .. Catalog.formatMoney(nt.cost) .. ")"
			else "🐾 PAW STREET MARKET FEED: STEADY · Build up to 20 Floors & dominate Paw Park!"
	end
end

local function refreshLeftPanel()
	local snap = ClientState.snapshot
	local mkt = ClientState.market
	if not snap then
		return
	end

	-- Next Research Quick Box
	local nt = SimEngine.getNextAvailableTech(snap)
	if nt then
		techQuickBox.Visible = true
		techQuickTitle.Text = nt.name
		techQuickSub.Text = nt.unlocksSummary
		techQuickBtn.Text = "🔬 UNLOCK (" .. Catalog.formatMoney(nt.cost) .. ")"
		techQuickBtn.BackgroundColor3 = if snap.cash >= nt.cost then C_GREEN else Color3.fromRGB(168, 198, 188)
	else
		techQuickBox.Visible = false
	end

	-- Floors List (+ BUILD FLOOR & + EXPAND WEST YARD pinned at top!)
	floorsTitle.Text = string.format("🏢 TOWER FLOORS (%d/%d)", snap.floorsUnlocked, Catalog.MAX_FLOORS)
	clearChildren(floorsScroll)

	if snap.floorsUnlocked < Catalog.MAX_FLOORS then
		local fCost = Catalog.getNextFloorCost(snap.floorsUnlocked)
		local canAfford = snap.cash >= fCost
		local b = makeButton(
			floorsScroll,
			string.format("+ BUILD FLOOR %d (%s)", snap.floorsUnlocked + 1, Catalog.formatMoney(fCost)),
			UDim2.new(1, -6, 0, 28),
			UDim2.new(),
			if canAfford then C_SKY_BG else C_CARD,
			if canAfford then Color3.fromRGB(12, 74, 110) else C_MUTED,
			function()
				local res = ClientState.invoke("buyFloor")
				if res and res.ok then
					ClientState.setViewedFloor(snap.floorsUnlocked + 1)
				end
			end
		)
		addStroke(b, if canAfford then C_SKY else C_BORDER, 1)
	end

	local curYard = snap.yardExpansions or 1
	if curYard < Catalog.MAX_YARD_EXPANSIONS then
		local yCost = Catalog.getNextYardExpansionCost(curYard)
		local canY = snap.cash >= yCost
		local yName = if curYard == 1 then "WEST YARD" else "NORTH YARD"
		local yb = makeButton(
			floorsScroll,
			string.format("+ %s (+6 LOTS · %s)", yName, Catalog.formatMoney(yCost)),
			UDim2.new(1, -6, 0, 26),
			UDim2.new(),
			if canY then C_AMBER_BG else C_CARD,
			if canY then Color3.fromRGB(120, 53, 15) else C_MUTED,
			function()
				ClientState.invoke("buyYard")
				ClientState.setViewedFloor(1)
			end
		)
		addStroke(yb, if canY then C_AMBER else C_BORDER, 1)
	end

	if snap.floorsUnlocked >= Catalog.MAX_FLOORS then
		local isRoof = ClientState.viewedFloor == "ROOFTOP"
		local rb = makeButton(
			floorsScroll,
			"🌴 ROOFTOP PARTY · BAR & POOL",
			UDim2.new(1, -6, 0, 28),
			UDim2.new(),
			if isRoof then Color3.fromRGB(236, 72, 153) else Color3.fromRGB(252, 231, 243),
			if isRoof then Color3.new(1, 1, 1) else Color3.fromRGB(131, 24, 67),
			function()
				ClientState.setViewedFloor("ROOFTOP")
				if ClientState.cameraMode == "WALK" then
					ClientState.invoke("teleportToFloor", "ROOFTOP")
				end
			end
		)
		addStroke(rb, Color3.fromRGB(244, 114, 182), 1.5)
	elseif snap.floorsUnlocked >= 5 then
		local teaser = makeLabel(
			floorsScroll,
			"🌴 Reach 20F to unlock Rooftop Bar & Pool!",
			UDim2.new(1, -6, 0, 20),
			UDim2.new(),
			Enum.Font.GothamBold,
			10,
			Color3.fromRGB(3, 105, 161),
			Enum.TextXAlignment.Center
		)
		local _ = teaser
	end

	if snap.floorsUnlocked > 1 then
		local isAll = ClientState.viewedFloor == "ALL"
		local ab = makeButton(
			floorsScroll,
			string.format("🏙️ ALL FLOORS (%dF)", snap.floorsUnlocked),
			UDim2.new(1, -6, 0, 26),
			UDim2.new(),
			if isAll then C_SKY_BG else C_CREAM,
			if isAll then Color3.fromRGB(12, 74, 110) else C_TEXT,
			function()
				ClientState.setViewedFloor("ALL")
			end
		)
		addStroke(ab, if isAll then C_SKY else C_BORDER, 1)
	end

	for f = snap.floorsUnlocked, 1, -1 do
		local fCats = 0
		for _, n in ipairs(snap.nodes) do
			if (f == 1 and n.floor <= 1) or n.floor == f then
				fCats += Catalog.getVisibleCatCount(n)
			end
		end
		local active = ClientState.viewedFloor == f
		local label = if f == 1 then "F1 Lobby + Yard" else "F" .. tostring(f) .. " Floor " .. tostring(f)
		local fb = makeButton(
			floorsScroll,
			string.format("%s   🐱 %d", label, fCats),
			UDim2.new(1, -6, 0, 26),
			UDim2.new(),
			if active then C_AMBER_BG else C_CREAM,
			if active then Color3.fromRGB(120, 53, 15) else C_TEXT,
			function()
				ClientState.setViewedFloor(f)
				if ClientState.cameraMode == "WALK" then
					ClientState.invoke("teleportToFloor", f)
				end
			end
		)
		fb.TextXAlignment = Enum.TextXAlignment.Left
		addPad(fb, 8, 0)
		addStroke(fb, if active then C_AMBER else C_BORDER, 1)
	end

	-- Live Markets Ticker (paired Ticker + Full Name!)
	clearChildren(marketsScroll)
	local unlockedCount = 0
	for _, resId in ipairs(Catalog.RESOURCE_LIST) do
		if SimEngine.isResourceUnlocked(snap, resId) then
			unlockedCount += 1
			local def = Catalog.RESOURCES[resId]
			local live = mkt and mkt.prices and mkt.prices[resId]
			local price = if live then live.price else def.basePrice
			local pct = math.floor(((price - def.basePrice) / def.basePrice) * 100 + 0.5)
			local isShocked = mkt and mkt.activeShock and mkt.activeShock.resource == resId

			local row = makeFrame(marketsScroll, "M_" .. resId, UDim2.new(1, -6, 0, 26), UDim2.new(), if isShocked then C_AMBER_BG else C_CARD, 6)
			addStroke(row, if isShocked then C_AMBER else C_BORDER, 1)

			local dot = makeFrame(row, "Dot", UDim2.fromOffset(8, 8), UDim2.fromOffset(7, 9), Catalog.hexToColor3(def.colorHex), 99)
			local _ = dot
			makeLabel(row, def.short .. " · " .. def.name, UDim2.new(0.62, -18, 1, 0), UDim2.fromOffset(20, 0), Enum.Font.GothamBold, 11, C_TEXT)
			makeLabel(
				row,
				string.format("$%.2f (%s%d%%)", price, if pct >= 0 then "+" else "", pct),
				UDim2.new(0.38, -6, 1, 0),
				UDim2.new(0.62, 0, 0, 0),
				Enum.Font.GothamBold,
				10,
				if pct >= 0 then C_GREEN_DARK else C_RED,
				Enum.TextXAlignment.Right
			)
		end
	end
	marketsTitle.Text = string.format("📈 LIVE MARKETS (%d UNLOCKED)", unlockedCount)
end

local function refreshInspector()
	local snap = ClientState.snapshot
	local slotId = ClientState.selectedSlotId
	if not snap or not slotId then
		rightPanel.Visible = false
		return
	end
	rightPanel.Visible = true
	clearChildren(inspScroll)

	local meta = Catalog.getSlotMeta(slotId)
	local unlocked = false
	for _, s in ipairs(snap.unlockedSlots) do
		if s == slotId then
			unlocked = true
			break
		end
	end

	local node: any = nil
	for _, n in ipairs(snap.nodes) do
		if n.slotId == slotId then
			node = n
			break
		end
	end

	-- CASE A: LOCKED SLOT
	if not unlocked then
		inspTitle.Text = "🔒 " .. (if meta then meta.label else slotId) .. " (Locked)"
		local cost = SimEngine.getSlotUnlockCost(slotId, snap)
		local card = makeFrame(inspScroll, "LockCard", UDim2.new(1, -6, 0, 96), UDim2.new(), C_AMBER_BG, 10)
		addStroke(card, C_AMBER, 1.5)
		makeLabel(card, "Renovate this space so cats can move in and build desks!", UDim2.new(1, -16, 0, 38), UDim2.fromOffset(8, 8), Enum.Font.GothamMedium, 11, C_TEXT).TextWrapped = true
		local ub = makeButton(card, "🔓 UNLOCK (" .. Catalog.formatMoney(cost) .. ")", UDim2.new(1, -16, 0, 34), UDim2.fromOffset(8, 52), if snap.cash >= cost then C_GREEN else C_MUTED, Color3.new(1, 1, 1), function()
			ClientState.invoke("unlockSlot", slotId)
		end)
		local _ = ub
		return
	end

	-- CASE B: EMPTY UNLOCKED SLOT -> BUILD PICKER!
	if not node then
		local zone = if meta then meta.zone else "INDOOR"
		inspTitle.Text = (if meta then meta.label else slotId) .. " · BUILD (" .. zone .. ")"

		-- Build owned count map & produced resource map (for ×N badges and READY tags!)
		local ownedCount: { [string]: number } = {}
		local producedRes: { [string]: boolean } = {}
		for _, n in ipairs(snap.nodes) do
			ownedCount[n.blueprintId] = (ownedCount[n.blueprintId] or 0) + 1
			local outR = SimEngine.getNodeOutputResource(n)
			if outR then
				producedRes[outR] = true
			end
		end

		-- Tabs for INDOOR vs OUTDOOR
		if zone == "INDOOR" then
			local tabRow = makeFrame(inspScroll, "Tabs", UDim2.new(1, -6, 0, 28), UDim2.new(), C_CREAM)
			tabRow.BackgroundTransparency = 1
			local tl = Instance.new("UIListLayout")
			tl.FillDirection = Enum.FillDirection.Horizontal
			tl.Padding = UDim.new(0, 4)
			tl.Parent = tabRow
			local tabs = {
				{ id = 2, txt = "2·CRAFT" },
				{ id = 3, txt = "3·SELL" },
				{ id = 4, txt = "4·AI" },
				{ id = 1, txt = "STORAGE" },
			}
			if buildTab < 1 or buildTab > 4 then
				buildTab = 2
			end
			for _, t in ipairs(tabs) do
				local act = buildTab == t.id
				local tb = makeButton(tabRow, t.txt, UDim2.new(0.25, -3, 1, 0), UDim2.new(), if act then C_AMBER_BG else C_CARD, if act then Color3.fromRGB(120, 53, 15) else C_TEXT, function()
					buildTab = t.id
					refreshInspector()
				end)
				tb.TextSize = 10
				addStroke(tb, if act then C_AMBER else C_BORDER, 1)
			end
		end

		for _, bpId in ipairs(Catalog.BLUEPRINT_ORDER) do
			local bp = Catalog.BLUEPRINTS[bpId]
			local zoneMatch = bp and (bp.zone == "BOTH" or bp.zone == zone)
			local stageMatch = (zone == "OUTDOOR") or (bp.pipelineStage == buildTab)
			if bp and zoneMatch and stageMatch and SimEngine.isBlueprintUnlocked(snap, bpId) then
				local cnt = ownedCount[bpId] or 0
				local ready = true
				local descText = ""
				if bp.kind == "PROCESSOR" and bp.recipe then
					local parts = {}
					for rId, q in pairs(bp.recipe.inputs) do
						if not producedRes[rId] then
							ready = false
						end
						table.insert(parts, tostring(q) .. " " .. Catalog.RESOURCES[rId].short)
					end
					descText = table.concat(parts, " + ") .. " → " .. Catalog.RESOURCES[bp.recipe.output].short .. " (" .. Catalog.RESOURCES[bp.recipe.output].name .. ")"
				elseif bp.kind == "SELLER" and bp.resource then
					ready = producedRes[bp.resource] == true
					descText = "Sells " .. Catalog.RESOURCES[bp.resource].short .. " · " .. Catalog.RESOURCES[bp.resource].name
				elseif bp.kind == "IMPORTER" and bp.resource then
					descText = "Imports " .. Catalog.RESOURCES[bp.resource].short .. " · " .. Catalog.RESOURCES[bp.resource].name
				elseif bp.kind == "GENERATOR" then
					descText = "Fixed-cost cheap Grid Power (NRG)"
				elseif bp.kind == "WAREHOUSE" then
					descText = "Buffers 85+ units of any chosen item"
				elseif bp.kind == "AI_HUB" then
					descText = if bp.aiTier == 2 then "Shock forecast + AI trading (Needs AIC)" else "Auto-adjusts Buy/Sell limits (Needs PC)"
				end

				local card = makeFrame(inspScroll, "BP_" .. bpId, UDim2.new(1, -6, 0, 74), UDim2.new(), C_CARD, 8)
				addStroke(card, Catalog.hexToColor3(bp.colorHex), 1.5)

				local badges = ""
				if cnt > 0 then
					badges = badges .. "  [×" .. tostring(cnt) .. "]"
				end
				if (bp.kind == "PROCESSOR" or bp.kind == "SELLER") and ready then
					badges = badges .. "  ✓READY"
				end

				makeLabel(card, bp.name .. badges, UDim2.new(1, -12, 0, 18), UDim2.fromOffset(8, 4), Enum.Font.GothamBlack, 11, C_TEXT)
				makeLabel(card, descText, UDim2.new(1, -12, 0, 16), UDim2.fromOffset(8, 22), Enum.Font.GothamMedium, 10, C_MUTED)

				local canBuy = snap.cash >= bp.buildCost
				makeButton(card, "BUILD (" .. Catalog.formatMoney(bp.buildCost) .. ")", UDim2.new(1, -16, 0, 26), UDim2.fromOffset(8, 42), if canBuy then C_GREEN else Color3.fromRGB(180, 190, 185), Color3.new(1, 1, 1), function()
					ClientState.invoke("buildNode", bpId, slotId)
				end)
			end
		end
		return
	end

	-- CASE C: OCCUPIED ROOM INSPECTOR!
	local bp = Catalog.BLUEPRINTS[node.blueprintId]
	inspTitle.Text = (if meta then meta.label .. " · " else "") .. node.label

	-- Summary stats box
	local statCard = makeFrame(inspScroll, "Stats", UDim2.new(1, -6, 0, 76), UDim2.new(), C_CARD, 8)
	addStroke(statCard, C_BORDER, 1)
	local net = node.netCashPerSec or 0
	makeLabel(statCard, string.format("NET: %s$%.1f/s   |   WORK: %d%%", if net >= 0 then "+" else "", net, math.floor((node.utilization or 0) * 100)), UDim2.new(1, -14, 0, 20), UDim2.fromOffset(8, 6), Enum.Font.GothamBlack, 12, if net >= 0 then C_GREEN_DARK else C_RED)
	makeLabel(statCard, string.format("LEVEL %d · 🐱×%d · CAP %du", node.level, Catalog.getVisibleCatCount(node), Catalog.getNodeStorageCap(node)), UDim2.new(1, -14, 0, 18), UDim2.fromOffset(8, 28), Enum.Font.GothamBold, 11, C_TEXT)
	makeLabel(statCard, "STATUS: " .. tostring(node.status) .. " — " .. tostring(node.statusDetail), UDim2.new(1, -14, 0, 18), UDim2.fromOffset(8, 50), Enum.Font.GothamMedium, 10, C_MUTED)

	-- Upgrade Button
	local upCost = Catalog.getNodeUpgradeCost(node)
	local canUp = snap.cash >= upCost
	makeButton(inspScroll, string.format("⬆ UPGRADE TO Lv.%d (%s)", node.level + 1, Catalog.formatMoney(upCost)), UDim2.new(1, -6, 0, 32), UDim2.new(), if canUp then C_GREEN else Color3.fromRGB(170, 186, 178), Color3.new(1, 1, 1), function()
		ClientState.invoke("upgradeNode", node.id)
	end)

	-- Warehouse Storage Fullness & Resource Selector!
	if bp and bp.kind == "WAREHOUSE" then
		local curRes = node.storedResource or "ALLOY"
		local stored = math.floor(node.inventory[curRes] or 0)
		local cap = Catalog.getNodeStorageCap(node)
		local pct = math.floor((stored / math.max(1, cap)) * 100)
		local wCard = makeFrame(inspScroll, "WhBox", UDim2.new(1, -6, 0, 56), UDim2.new(), C_SKY_BG, 8)
		addStroke(wCard, C_SKY, 1)
		makeLabel(wCard, string.format("STORAGE: %d / %du (%d%% FULL) — %s", stored, cap, pct, Catalog.RESOURCES[curRes].name), UDim2.new(1, -14, 0, 20), UDim2.fromOffset(8, 6), Enum.Font.GothamBlack, 11, Color3.fromRGB(12, 74, 110))
		local barBg = makeFrame(wCard, "BarBg", UDim2.new(1, -16, 0, 14), UDim2.fromOffset(8, 32), Color3.new(1, 1, 1), 6)
		makeFrame(barBg, "Fill", UDim2.new(math.clamp(stored / math.max(1, cap), 0, 1), 0, 1, 0), UDim2.new(), C_SKY, 6)

		-- Resource picker grid
		local pickWrap = makeFrame(inspScroll, "PickWrap", UDim2.new(1, -6, 0, 0), UDim2.new(), C_CARD, 8)
		pickWrap.AutomaticSize = Enum.AutomaticSize.Y
		addPad(pickWrap, 6, 6)
		local gl = Instance.new("UIGridLayout")
		gl.CellSize = UDim2.fromOffset(78, 24)
		gl.CellPadding = UDim2.fromOffset(4, 4)
		gl.Parent = pickWrap
		for _, rId in ipairs(Catalog.RESOURCE_LIST) do
			if SimEngine.isResourceUnlocked(snap, rId) then
				local rd = Catalog.RESOURCES[rId]
				local isCur = curRes == rId
				local rb = makeButton(pickWrap, rd.short, UDim2.new(), UDim2.new(), if isCur then Catalog.hexToColor3(rd.colorHex) else C_CREAM, if isCur then Color3.new(1, 1, 1) else C_TEXT, function()
					ClientState.invoke("setWarehouseResource", node.id, rId)
				end)
				rb.TextSize = 10
				addStroke(rb, C_BORDER, 1)
			end
		end
	end

	-- Controls row: On Duty + AI Autopilot (Trading) / Overclock (Craft)
	local ctrlRow = makeFrame(inspScroll, "CtrlRow", UDim2.new(1, -6, 0, 30), UDim2.new(), C_CREAM)
	ctrlRow.BackgroundTransparency = 1
	local cl = Instance.new("UIListLayout")
	cl.FillDirection = Enum.FillDirection.Horizontal
	cl.Padding = UDim.new(0, 6)
	cl.Parent = ctrlRow

	local onDuty = node.rules.enabled ~= false
	makeButton(ctrlRow, if onDuty then "🐱 ON DUTY" else "😴 PAUSED", UDim2.new(0.48, 0, 1, 0), UDim2.new(), if onDuty then C_AMBER_BG else C_CARD, C_TEXT, function()
		ClientState.invoke("updateRules", node.id, { enabled = not onDuty })
	end)

	if bp and (bp.kind == "IMPORTER" or bp.kind == "SELLER") then
		local aiOn = node.rules.aiManaged == true
		makeButton(ctrlRow, if aiOn then "🤖 AI: ON" else "🤖 AI: OFF", UDim2.new(0.50, 0, 1, 0), UDim2.new(), if aiOn then C_SKY_BG else C_CARD, C_TEXT, function()
			ClientState.invoke("updateRules", node.id, { aiManaged = not aiOn })
		end)
	elseif bp and bp.kind == "PROCESSOR" then
		local curOc = node.rules.overclock or 1
		local nextOc = if curOc < 1.3 then 1.5 elseif curOc < 1.8 then 2.0 else 1.0
		makeButton(ctrlRow, string.format("⚡ SPEED %.1fx", curOc), UDim2.new(0.50, 0, 1, 0), UDim2.new(), if curOc > 1.05 then C_AMBER_BG else C_CARD, C_TEXT, function()
			ClientState.invoke("updateRules", node.id, { overclock = nextOc })
		end)
	elseif bp and bp.kind == "AI_HUB" then
		makeButton(ctrlRow, "🤖 AI ALL DESKS", UDim2.new(0.50, 0, 1, 0), UDim2.new(), C_SKY_BG, Color3.fromRGB(12, 74, 110), function()
			ClientState.invoke("setAllTradingAi", true)
		end)
	end

	-- Inline COURIER ROUTES section!
	local nodeMap: { [string]: any } = {}
	for _, n in ipairs(snap.nodes) do
		nodeMap[n.id] = n
	end
	local myEdges = {}
	for _, e in ipairs(snap.edges) do
		if e.fromId == node.id or e.toId == node.id then
			table.insert(myEdges, e)
		end
	end
	makeLabel(inspScroll, string.format("🐾 COURIER ROUTES (%d)", #myEdges), UDim2.new(1, -6, 0, 18), UDim2.new(), Enum.Font.GothamBlack, 11, C_MUTED)
	for _, e in ipairs(myEdges) do
		local isOut = e.fromId == node.id
		local other = nodeMap[if isOut then e.toId else e.fromId]
		local eCost = Catalog.getEdgeUpgradeCost(e)
		local rd = Catalog.RESOURCES[e.resource]
		local eCard = makeFrame(inspScroll, "E_" .. e.id, UDim2.new(1, -6, 0, 52), UDim2.new(), if e.congested then C_AMBER_BG else C_CARD, 7)
		addStroke(eCard, if e.congested then C_AMBER else C_BORDER, 1)
		makeLabel(eCard, string.format("%s [%s] %s", if isOut then "→" else "←", if rd then rd.short else e.resource, if other then other.label else "?"), UDim2.new(1, -74, 0, 18), UDim2.fromOffset(6, 3), Enum.Font.GothamBold, 10, C_TEXT)
		makeLabel(eCard, string.format("%.1f/%.1f/s", e.currentFlowPerSec or 0, e.capacityPerSec or 1.6), UDim2.fromOffset(66, 18), UDim2.new(1, -70, 0, 3), Enum.Font.GothamBold, 10, if e.congested then C_RED else C_MUTED, Enum.TextXAlignment.Right)

		local pTxt = if e.priority == 3 then "HIGH" elseif e.priority == 1 then "LOW" else "NORM"
		local nextP = if e.priority == 3 then 2 elseif e.priority == 2 then 1 else 3
		local pb = makeButton(eCard, pTxt, UDim2.fromOffset(48, 22), UDim2.fromOffset(6, 25), C_CREAM, C_TEXT, function()
			ClientState.invoke("setEdgePriority", e.id, nextP)
		end)
		pb.TextSize = 10
		addStroke(pb, C_BORDER, 1)

		local eb = makeButton(eCard, string.format("Lv.%d→%d (%s)", e.level, e.level + 1, Catalog.formatMoney(eCost)), UDim2.new(1, -66, 0, 22), UDim2.fromOffset(60, 25), if snap.cash >= eCost then C_GREEN else Color3.fromRGB(175, 188, 180), Color3.new(1, 1, 1), function()
			ClientState.invoke("upgradeEdge", e.id)
		end)
		eb.TextSize = 10
	end

	-- Vacate Room button
	makeButton(inspScroll, "🗑️ VACATE ROOM (50% REFUND)", UDim2.new(1, -6, 0, 28), UDim2.new(), Color3.fromRGB(254, 226, 226), C_RED, function()
		ClientState.invoke("deleteNode", node.id)
	end)
end

local function refreshModal()
	local snap = ClientState.snapshot
	if not activeModal or not snap then
		modalFrame.Visible = false
		return
	end
	modalFrame.Visible = true
	clearChildren(modalScroll)

	if activeModal == "RESEARCH" then
		modalTitle.Text = "🔬 RESEARCH STAGES & TOWER UPGRADES"
		for _, tech in ipairs(Catalog.TECH_STAGES) do
			local owned = SimEngine.hasTech(snap, tech.id)
			local reqMet = not tech.requires or SimEngine.hasTech(snap, tech.requires)
			local row = makeFrame(modalScroll, "T_" .. tech.id, UDim2.new(1, -10, 0, 62), UDim2.new(), if owned then Color3.fromRGB(236, 253, 245) else C_CARD, 9)
			addStroke(row, if owned then C_GREEN else C_BORDER, 1.5)
			makeLabel(row, tech.name, UDim2.new(0.68, 0, 0, 20), UDim2.fromOffset(10, 6), Enum.Font.GothamBlack, 12, C_TEXT)
			makeLabel(row, tech.unlocksSummary, UDim2.new(0.68, 0, 0, 28), UDim2.fromOffset(10, 26), Enum.Font.GothamMedium, 10, C_MUTED).TextWrapped = true
			if owned then
				makeLabel(row, "✓ UNLOCKED", UDim2.fromOffset(120, 32), UDim2.new(1, -130, 0, 15), Enum.Font.GothamBlack, 12, C_GREEN_DARK, Enum.TextXAlignment.Right)
			else
				local can = reqMet and snap.cash >= tech.cost
				makeButton(row, if reqMet then "UNLOCK " .. Catalog.formatMoney(tech.cost) else "LOCKED", UDim2.fromOffset(132, 34), UDim2.new(1, -142, 0, 14), if can then C_GREEN else Color3.fromRGB(185, 192, 188), Color3.new(1, 1, 1), function()
					if reqMet then
						ClientState.invoke("unlockTech", tech.id)
					end
				end)
			end
		end

		makeLabel(modalScroll, "GLOBAL OFFICE UPGRADES", UDim2.new(1, -10, 0, 20), UDim2.new(), Enum.Font.GothamBlack, 11, C_MUTED)
		for _, up in ipairs(Catalog.UPGRADES) do
			local owned = SimEngine.hasUpgrade(snap, up.id)
			local reqMet = not up.requiredTech or SimEngine.hasTech(snap, up.requiredTech)
			local row = makeFrame(modalScroll, "U_" .. up.id, UDim2.new(1, -10, 0, 56), UDim2.new(), if owned then Color3.fromRGB(236, 253, 245) else C_CARD, 9)
			addStroke(row, if owned then C_GREEN else C_BORDER, 1)
			makeLabel(row, up.name, UDim2.new(0.68, 0, 0, 18), UDim2.fromOffset(10, 6), Enum.Font.GothamBlack, 12, C_TEXT)
			makeLabel(row, up.description, UDim2.new(0.68, 0, 0, 28), UDim2.fromOffset(10, 24), Enum.Font.GothamMedium, 10, C_MUTED).TextWrapped = true
			if owned then
				makeLabel(row, "✓ OWNED", UDim2.fromOffset(110, 30), UDim2.new(1, -120, 0, 13), Enum.Font.GothamBlack, 11, C_GREEN_DARK, Enum.TextXAlignment.Right)
			else
				local can = reqMet and snap.cash >= up.cost
				makeButton(row, if reqMet then "BUY " .. Catalog.formatMoney(up.cost) else "LOCKED", UDim2.fromOffset(132, 32), UDim2.new(1, -142, 0, 12), if can then C_SKY else Color3.fromRGB(185, 192, 188), Color3.new(1, 1, 1), function()
					if reqMet then
						ClientState.invoke("buyUpgrade", up.id)
					end
				end)
			end
		end
	elseif activeModal == "CONTRACTS" then
		modalTitle.Text = "📋 CLIENT CONTRACTS BOARD"
		if #snap.contracts == 0 then
			makeLabel(modalScroll, "Waiting for next feline client order...", UDim2.new(1, -10, 0, 36), UDim2.new(), Enum.Font.GothamMedium, 13, C_MUTED)
		end
		for _, c in ipairs(snap.contracts) do
			local rd = Catalog.RESOURCES[c.resource]
			local row = makeFrame(modalScroll, "C_" .. c.id, UDim2.new(1, -10, 0, 74), UDim2.new(), if c.accepted then C_AMBER_BG else C_CARD, 9)
			addStroke(row, if c.accepted then C_AMBER else C_BORDER, 1.5)
			makeLabel(row, c.client, UDim2.new(0.65, 0, 0, 18), UDim2.fromOffset(10, 6), Enum.Font.GothamBlack, 12, C_TEXT)
			makeLabel(row, string.format("%ds left", math.ceil(c.remainingSec)), UDim2.fromOffset(90, 18), UDim2.new(1, -100, 0, 6), Enum.Font.GothamBold, 11, C_RED, Enum.TextXAlignment.Right)
			makeLabel(row, string.format("Ship %d %s (%s) @ $%.1f/u · Bonus +%s / Penalty -%s", c.requiredQty, if rd then rd.name else c.resource, if rd then rd.short else "", c.pricePerUnit, Catalog.formatMoney(c.bonusCash), Catalog.formatMoney(c.penaltyCash)), UDim2.new(1, -20, 0, 16), UDim2.fromOffset(10, 26), Enum.Font.GothamMedium, 11, C_MUTED)
			if c.accepted then
				local pct = math.clamp(c.deliveredQty / math.max(1, c.requiredQty), 0, 1)
				local bar = makeFrame(row, "Prog", UDim2.new(1, -110, 0, 14), UDim2.fromOffset(10, 48), Color3.new(1, 1, 1), 6)
				makeFrame(bar, "Fill", UDim2.new(pct, 0, 1, 0), UDim2.new(), C_GREEN, 6)
				makeLabel(row, string.format("%.1f / %d", c.deliveredQty, c.requiredQty), UDim2.fromOffset(88, 16), UDim2.new(1, -96, 0, 47), Enum.Font.GothamBlack, 11, C_TEXT, Enum.TextXAlignment.Right)
			else
				makeButton(row, "ACCEPT ORDER", UDim2.new(1, -20, 0, 24), UDim2.fromOffset(10, 44), C_GREEN, Color3.new(1, 1, 1), function()
					ClientState.invoke("acceptContract", c.id)
				end)
			end
		end
	elseif activeModal == "ROUTES" then
		modalTitle.Text = string.format("🐾 ALL COURIER ROUTES (%d TOTAL · %d JAM)", #snap.edges, snap.jamCount or 0)
		local nodeMap: { [string]: any } = {}
		for _, n in ipairs(snap.nodes) do
			nodeMap[n.id] = n
		end
		local sorted = table.clone(snap.edges)
		table.sort(sorted, function(a: any, b: any)
			if a.congested ~= b.congested then
				return a.congested
			end
			return (a.currentFlowPerSec or 0) > (b.currentFlowPerSec or 0)
		end)
		for _, e in ipairs(sorted) do
			local fn = nodeMap[e.fromId]
			local tn = nodeMap[e.toId]
			local rd = Catalog.RESOURCES[e.resource]
			local cost = Catalog.getEdgeUpgradeCost(e)
			local row = makeFrame(modalScroll, "R_" .. e.id, UDim2.new(1, -10, 0, 44), UDim2.new(), if e.congested then C_AMBER_BG else C_CARD, 8)
			addStroke(row, if e.congested then C_AMBER else C_BORDER, 1)
			makeLabel(row, string.format("[%s] %s → %s", if rd then rd.short else e.resource, if fn then fn.label else "?", if tn then tn.label else "?"), UDim2.new(0.58, 0, 0, 18), UDim2.fromOffset(10, 4), Enum.Font.GothamBold, 11, C_TEXT)
			makeLabel(row, string.format("%.1f / %.1f/s %s", e.currentFlowPerSec or 0, e.capacityPerSec or 1.6, if e.congested then "· JAMMED!" else ""), UDim2.new(0.58, 0, 0, 16), UDim2.fromOffset(10, 22), Enum.Font.GothamMedium, 10, if e.congested then C_RED else C_MUTED)
			makeButton(row, string.format("Lv.%d→%d (%s)", e.level, e.level + 1, Catalog.formatMoney(cost)), UDim2.fromOffset(146, 28), UDim2.new(1, -156, 0, 8), if snap.cash >= cost then C_GREEN else Color3.fromRGB(175, 188, 180), Color3.new(1, 1, 1), function()
				ClientState.invoke("upgradeEdge", e.id)
			end)
		end
	elseif activeModal == "SHOP" then
		modalTitle.Text = "🛒 PAW STREET VIP SHOP & DAILY REWARDS"

		-- 1. 7-Day Daily Streak Card!
		local ds = snap.dailyStatus or { canClaim = true, nextDay = 1, rewardCash = 400, cooldownSec = 0, streak = 0 }
		local dailyCard = makeFrame(modalScroll, "DailyCard", UDim2.new(1, -10, 0, 108), UDim2.new(), Color3.fromRGB(253, 242, 248), 10)
		addStroke(dailyCard, Color3.fromRGB(244, 114, 182), 1.5)
		makeLabel(dailyCard, string.format("🎁 7-DAY DAILY LOGIN STREAK (Streak: %d/7)", ds.streak or 0), UDim2.new(0.65, 0, 0, 20), UDim2.fromOffset(10, 6), Enum.Font.GothamBlack, 12, Color3.fromRGB(131, 24, 67))
		if ds.canClaim then
			makeButton(dailyCard, "CLAIM " .. Catalog.formatMoney(ds.rewardCash), UDim2.fromOffset(136, 28), UDim2.new(1, -146, 0, 6), C_GREEN, Color3.new(1, 1, 1), function()
				ClientState.invoke("claimDaily")
			end)
		else
			local hrs = math.floor((ds.cooldownSec or 0) / 3600)
			local mins = math.floor(((ds.cooldownSec or 0) % 3600) / 60)
			makeLabel(dailyCard, string.format("Next in %dh %dm", hrs, mins), UDim2.fromOffset(136, 24), UDim2.new(1, -146, 0, 8), Enum.Font.GothamBold, 11, C_MUTED, Enum.TextXAlignment.Right)
		end

		-- 7 Day Escalating Chips
		for i, dr in ipairs(MonetizationConfig.DAILY_REWARDS) do
			local chipW = 68
			local claimed = i <= (ds.streak or 0) and not (ds.canClaim and ds.nextDay == 1)
			local isCurrent = ds.canClaim and i == ds.nextDay
			local bg = if claimed
				then Color3.fromRGB(209, 250, 229)
				elseif isCurrent then Color3.fromRGB(254, 240, 138)
				else Color3.new(1, 1, 1)
			local chip = makeFrame(dailyCard, "Day_" .. tostring(i), UDim2.fromOffset(chipW, 56), UDim2.fromOffset(10 + (i - 1) * (chipW + 5), 42), bg, 8)
			addStroke(chip, if isCurrent then C_AMBER elseif claimed then C_GREEN else C_BORDER, if isCurrent then 2 else 1)
			makeLabel(chip, "DAY " .. tostring(dr.day), UDim2.new(1, 0, 0, 16), UDim2.fromOffset(0, 6), Enum.Font.GothamBold, 9, C_MUTED, Enum.TextXAlignment.Center)
			makeLabel(chip, if claimed then "✓" else dr.label, UDim2.new(1, 0, 0, 24), UDim2.fromOffset(0, 24), Enum.Font.GothamBlack, 12, if claimed then C_GREEN_DARK else C_TEXT, Enum.TextXAlignment.Center)
		end

		-- 2. Permanent Gamepasses
		makeLabel(modalScroll, "👑 PERMANENT GAMEPASSES", UDim2.new(1, -10, 0, 20), UDim2.new(), Enum.Font.GothamBlack, 11, C_MUTED)
		for _, gp in ipairs(MonetizationConfig.GAMEPASSES) do
			local owned = type(snap.ownedPasses) == "table" and snap.ownedPasses[gp.key] == true
			local accent = Catalog.hexToColor3(gp.colorHex)
			local row = makeFrame(modalScroll, "GP_" .. gp.key, UDim2.new(1, -10, 0, 62), UDim2.new(), if owned then Color3.fromRGB(236, 253, 245) else C_CARD, 9)
			addStroke(row, if owned then C_GREEN else accent, 1.5)
			makeLabel(row, gp.icon .. " " .. gp.name, UDim2.new(0.68, 0, 0, 20), UDim2.fromOffset(10, 6), Enum.Font.GothamBlack, 13, C_TEXT)
			makeLabel(row, gp.description, UDim2.new(0.68, 0, 0, 28), UDim2.fromOffset(10, 27), Enum.Font.GothamMedium, 10, C_MUTED).TextWrapped = true
			if owned then
				makeLabel(row, "✓ OWNED", UDim2.fromOffset(116, 32), UDim2.new(1, -126, 0, 15), Enum.Font.GothamBlack, 12, C_GREEN_DARK, Enum.TextXAlignment.Right)
			else
				makeButton(row, string.format("R$ %d · BUY", gp.robux), UDim2.fromOffset(124, 34), UDim2.new(1, -134, 0, 14), accent, Color3.new(1, 1, 1), function()
					ClientState.invoke("buyPass", gp.key)
				end)
			end
		end

		-- 3. Server Events & Cash Boosts (Developer Products)
		makeLabel(modalScroll, "🚀 SERVER EVENTS & TREASURY BOOSTS", UDim2.new(1, -10, 0, 20), UDim2.new(), Enum.Font.GothamBlack, 11, C_MUTED)
		for _, prod in ipairs(MonetizationConfig.DEV_PRODUCTS) do
			local accent = Catalog.hexToColor3(prod.colorHex)
			local row = makeFrame(modalScroll, "PR_" .. prod.key, UDim2.new(1, -10, 0, 58), UDim2.new(), C_CARD, 9)
			addStroke(row, accent, 1.5)
			makeLabel(row, prod.icon .. " " .. prod.name, UDim2.new(0.68, 0, 0, 20), UDim2.fromOffset(10, 6), Enum.Font.GothamBlack, 12, C_TEXT)
			makeLabel(row, prod.description, UDim2.new(0.68, 0, 0, 26), UDim2.fromOffset(10, 26), Enum.Font.GothamMedium, 10, C_MUTED).TextWrapped = true
			makeButton(row, string.format("R$ %d · BUY", prod.robux), UDim2.fromOffset(124, 32), UDim2.new(1, -134, 0, 13), accent, Color3.new(1, 1, 1), function()
				ClientState.invoke("buyProduct", prod.key)
			end)
		end
	end
end

local lastLeftKey = ""
local lastInspKey = ""
local lastModalKey = ""

local function computeLeftKey(snap: any, mkt: any): string
	local pKey = ""
	if mkt and mkt.prices then
		pKey = tostring(mkt.prices.ORE and mkt.prices.ORE.price or 0) .. "|" .. tostring(mkt.prices.ALLOY and mkt.prices.ALLOY.price or 0)
	end
	return table.concat({
		tostring(snap.structureRev),
		tostring(snap.floorsUnlocked),
		tostring(snap.yardExpansions),
		tostring(#snap.unlockedTechs),
		tostring(ClientState.viewedFloor),
		tostring(math.floor(snap.cash / 50)),
		pKey,
	}, "#")
end

local function computeInspKey(snap: any): string
	local slot = ClientState.selectedSlotId or ""
	local nodeSig = ""
	for _, n in ipairs(snap.nodes) do
		if n.slotId == slot then
			nodeSig = n.id .. ":" .. tostring(n.level) .. ":" .. tostring(n.status) .. ":" .. tostring(math.floor((n.netCashPerSec or 0) * 2)) .. ":" .. tostring(n.storedResource or "") .. ":" .. tostring(n.rules.enabled) .. ":" .. tostring(n.rules.aiManaged) .. ":" .. tostring(n.rules.overclock)
			break
		end
	end
	return slot .. "|" .. tostring(buildTab) .. "|" .. tostring(snap.structureRev) .. "|" .. nodeSig .. "|" .. tostring(math.floor(snap.cash / 25))
end

refreshAll = function()
	refreshTopAndTicker()
	local snap = ClientState.snapshot
	if not snap then
		return
	end
	local lk = computeLeftKey(snap, ClientState.market)
	if lk ~= lastLeftKey then
		lastLeftKey = lk
		refreshLeftPanel()
	end
	local ik = computeInspKey(snap)
	if ik ~= lastInspKey then
		lastInspKey = ik
		refreshInspector()
	end
	local passSig = ""
	if type(snap.ownedPasses) == "table" then
		for k, v in pairs(snap.ownedPasses) do
			if v then
				passSig ..= k .. ","
			end
		end
	end
	local dailySig = if snap.dailyStatus then (tostring(snap.dailyStatus.canClaim) .. ":" .. tostring(snap.dailyStatus.streak)) else ""
	local mk = tostring(activeModal or "") .. "|" .. tostring(snap.structureRev) .. "|" .. tostring(#snap.contracts) .. "|" .. tostring(snap.jamCount) .. "|" .. tostring(#snap.unlockedTechs) .. "|" .. tostring(#snap.upgrades) .. "|" .. tostring(math.floor(snap.cash / 50)) .. "|" .. passSig .. "|" .. dailySig
	if mk ~= lastModalKey then
		lastModalKey = mk
		refreshModal()
	end
end

ClientState.onState(refreshAll)
ClientState.onMarket(function()
	refreshTopAndTicker()
	local snap = ClientState.snapshot
	if snap then
		local lk = computeLeftKey(snap, ClientState.market)
		if lk ~= lastLeftKey then
			lastLeftKey = lk
			refreshLeftPanel()
		end
	end
end)
ClientState.onView(function()
	lastLeftKey = ""
	refreshAll()
end)
ClientState.onSelect(function()
	lastInspKey = ""
	refreshInspector()
end)
