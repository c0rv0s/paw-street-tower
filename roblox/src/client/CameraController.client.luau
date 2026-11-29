--!strict
-- Paw Street Tower — Dual Isometric Tycoon Camera + Walkable Avatar Toggle & 3D Room Selection

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local Workspace = game:GetService("Workspace")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Layout = require(Shared:WaitForChild("Layout"))
local ClientState = require(script.Parent:WaitForChild("ClientState"))

local localPlayer = Players.LocalPlayer
local camera = Workspace.CurrentCamera

-- Isometric camera orbit parameters (in plot-local coordinates!)
local isoTarget = Vector3.new(-10, 6, 0)
local isoDesiredTarget = Vector3.new(-10, 6, 0)
local isoDistance = 240
local isoDesiredDist = 240
local isoYaw = math.rad(45)
local isoDesiredYaw = math.rad(45)
local isoPitch = math.rad(38)

local draggingPan = false
local draggingRot = false
local dragStartPos = Vector2.zero
local dragMoved = false

local function focusCameraForView()
	local snap = ClientState.snapshot
	if not snap then
		return
	end
	if ClientState.cameraMode == "WALK" then
		camera.CameraType = Enum.CameraType.Custom
		camera.FieldOfView = 70
		return
	end

	camera.CameraType = Enum.CameraType.Scriptable
	camera.FieldOfView = 26 -- Crisp low-FOV pseudo-orthographic isometric look!

	local vf = ClientState.viewedFloor
	if vf == "ROOFTOP" then
		local fCount = math.max(1, snap.floorsUnlocked or 1)
		local roofY = fCount * Layout.FLOOR_HEIGHT + 7
		isoDesiredTarget = Vector3.new(Layout.BUILDING_CENTER_X, roofY, 0)
		isoDesiredDist = 235
	elseif vf == "ALL" then
		local fCount = math.max(1, snap.floorsUnlocked or 1)
		local midY = ((fCount - 1) * Layout.FLOOR_HEIGHT) * 0.5 + 10
		isoDesiredTarget = Vector3.new(2, midY, 0)
		isoDesiredDist = math.clamp(215 + fCount * 42, 235, 1020)
	else
		local fl = tonumber(vf) or 1
		local y = (fl - 1) * Layout.FLOOR_HEIGHT + 6
		isoDesiredTarget = Vector3.new(if fl == 1 then -6 else Layout.BUILDING_CENTER_X, y, 0)
		isoDesiredDist = if fl == 1 then 245 else 220
	end
end

ClientState.onView(focusCameraForView)
ClientState.onState(function(snap: any)
	-- Snap camera nicely on very first state load
	if camera.CameraType ~= Enum.CameraType.Scriptable and ClientState.cameraMode == "ISO" then
		focusCameraForView()
		isoTarget = isoDesiredTarget
		isoDistance = isoDesiredDist
	end
	local _ = snap
end)

-- Raycast helper to pick a room or yard lot owned by the local player!
local function tryPickSlotAtScreenPos(screenPos: Vector2)
	local snap = ClientState.snapshot
	if not snap or ClientState.viewedFloor == "ROOFTOP" then
		return
	end
	local ray = camera:ViewportPointToRay(screenPos.X, screenPos.Y)
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Include

	local pawWorld = Workspace:FindFirstChild("PawWorld")
	if not pawWorld then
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

	-- Collect clickable slot floor pads on visible floors!
	local isSingleIso = ClientState.cameraMode == "ISO" and type(ClientState.viewedFloor) == "number"
	local viewF = if isSingleIso then ClientState.viewedFloor :: number else 999
	local targets = {}
	for _, d in ipairs(dyn:GetDescendants()) do
		if d:IsA("BasePart") then
			local slotId = d:GetAttribute("SlotId")
			if type(slotId) == "string" then
				local parentFloor = d.Parent and d.Parent:GetAttribute("FloorNum")
				if not (isSingleIso and type(parentFloor) == "number" and parentFloor > viewF) then
					table.insert(targets, d)
				end
			end
		end
	end

	params.FilterDescendantsInstances = targets
	local hit = Workspace:Raycast(ray.Origin, ray.Direction * 1500, params)
	if hit and hit.Instance then
		local slotId = hit.Instance:GetAttribute("SlotId")
		if type(slotId) == "string" then
			ClientState.selectSlot(slotId)
		end
	end
end

-- Connect ClickDetectors automatically so walking players can ALSO click any room/pad in Walk Mode!
local connectedDetectors: { [ClickDetector]: boolean } = {}
local function hookClickDetectors()
	local pawWorld = Workspace:FindFirstChild("PawWorld")
	if not pawWorld then
		return
	end
	for _, d in ipairs(pawWorld:GetDescendants()) do
		if d:IsA("ClickDetector") and not connectedDetectors[d] then
			connectedDetectors[d] = true
			d.MouseClick:Connect(function()
				local parent = d.Parent
				if parent then
					local ownerId = parent:GetAttribute("OwnerUserId")
					local slotId = parent:GetAttribute("SlotId")
					if ownerId == localPlayer.UserId and type(slotId) == "string" then
						ClientState.selectSlot(slotId)
					end
				end
			end)
		end
	end
end

ClientState.onState(function()
	task.defer(hookClickDetectors)
end)

-- Input controls: Left-drag pan, Right-drag rotate, Wheel zoom, Tab toggle ISO/WALK, WASD pan in ISO!
UserInputService.InputBegan:Connect(function(input: InputObject, gameProcessed: boolean)
	if gameProcessed then
		return
	end
	if input.KeyCode == Enum.KeyCode.Tab then
		ClientState.setCameraMode(if ClientState.cameraMode == "ISO" then "WALK" else "ISO")
		return
	end
	if ClientState.cameraMode ~= "ISO" then
		return
	end
	if input.UserInputType == Enum.UserInputType.MouseButton1 then
		draggingPan = true
		dragMoved = false
		dragStartPos = UserInputService:GetMouseLocation()
	elseif input.UserInputType == Enum.UserInputType.MouseButton2 then
		draggingRot = true
		dragMoved = false
		dragStartPos = UserInputService:GetMouseLocation()
	end
end)

UserInputService.InputEnded:Connect(function(input: InputObject)
	if input.UserInputType == Enum.UserInputType.MouseButton1 then
		if draggingPan and not dragMoved and ClientState.cameraMode == "ISO" then
			tryPickSlotAtScreenPos(UserInputService:GetMouseLocation())
		end
		draggingPan = false
	elseif input.UserInputType == Enum.UserInputType.MouseButton2 then
		draggingRot = false
	end
end)

UserInputService.InputChanged:Connect(function(input: InputObject, gameProcessed: boolean)
	if gameProcessed or ClientState.cameraMode ~= "ISO" then
		return
	end
	if input.UserInputType == Enum.UserInputType.MouseWheel then
		local mult = if input.Position.Z > 0 then 0.88 else 1.13
		isoDesiredDist = math.clamp(isoDesiredDist * mult, 110, 1060)
	elseif input.UserInputType == Enum.UserInputType.MouseMovement then
		local cur = UserInputService:GetMouseLocation()
		local delta = cur - dragStartPos
		if delta.Magnitude > 6 then
			dragMoved = true
		end
		if draggingRot then
			isoDesiredYaw -= input.Delta.X * 0.008
		elseif draggingPan and dragMoved then
			local scale = isoDistance * 0.0011
			local right = Vector3.new(math.cos(isoYaw), 0, -math.sin(isoYaw))
			local fwd = Vector3.new(-math.sin(isoYaw), 0, -math.cos(isoYaw))
			isoDesiredTarget = isoDesiredTarget - right * (input.Delta.X * scale) + fwd * (input.Delta.Y * scale)
			isoDesiredTarget = Vector3.new(
				math.clamp(isoDesiredTarget.X, -170, 115),
				isoDesiredTarget.Y,
				math.clamp(isoDesiredTarget.Z, -130, 95)
			)
		end
	end
end)

-- Smooth 60 FPS Isometric Camera Update
RunService.RenderStepped:Connect(function(dt: number)
	if ClientState.cameraMode ~= "ISO" then
		return
	end
	local snap = ClientState.snapshot
	local plotIndex = (snap and snap.plotIndex) or (localPlayer:GetAttribute("PlotIndex") :: number?) or 1
	local origin = Layout.getPlotOriginCFrame(plotIndex) :: CFrame

	-- Smooth keyboard panning & rotation in ISO mode
	local panSpeed = isoDistance * 0.35 * dt
	local right = Vector3.new(math.cos(isoYaw), 0, -math.sin(isoYaw))
	local fwd = Vector3.new(-math.sin(isoYaw), 0, -math.cos(isoYaw))
	if UserInputService:IsKeyDown(Enum.KeyCode.W) or UserInputService:IsKeyDown(Enum.KeyCode.Up) then
		isoDesiredTarget += fwd * panSpeed
	end
	if UserInputService:IsKeyDown(Enum.KeyCode.S) or UserInputService:IsKeyDown(Enum.KeyCode.Down) then
		isoDesiredTarget -= fwd * panSpeed
	end
	if UserInputService:IsKeyDown(Enum.KeyCode.A) or UserInputService:IsKeyDown(Enum.KeyCode.Left) then
		isoDesiredTarget -= right * panSpeed
	end
	if UserInputService:IsKeyDown(Enum.KeyCode.D) or UserInputService:IsKeyDown(Enum.KeyCode.Right) then
		isoDesiredTarget += right * panSpeed
	end
	if UserInputService:IsKeyDown(Enum.KeyCode.Q) then
		isoDesiredYaw -= 1.2 * dt
	end
	if UserInputService:IsKeyDown(Enum.KeyCode.E) then
		isoDesiredYaw += 1.2 * dt
	end
	isoDesiredTarget = Vector3.new(
		math.clamp(isoDesiredTarget.X, -170, 115),
		isoDesiredTarget.Y,
		math.clamp(isoDesiredTarget.Z, -130, 95)
	)

	local alpha = math.min(1, dt * 10)
	isoTarget = isoTarget:Lerp(isoDesiredTarget, alpha)
	isoDistance = isoDistance + (isoDesiredDist - isoDistance) * alpha
	isoYaw = isoYaw + (isoDesiredYaw - isoYaw) * alpha

	local worldTarget = (origin * CFrame.new(isoTarget)).Position
	local plotYawRad = math.rad((Layout.PLOTS[plotIndex] or Layout.PLOTS[1]).yawDeg)
	local finalYaw = plotYawRad + isoYaw
	local horiz = math.cos(isoPitch) * isoDistance
	local vert = math.sin(isoPitch) * isoDistance
	local offset = Vector3.new(math.sin(finalYaw) * horiz, vert, math.cos(finalYaw) * horiz)

	camera.CameraType = Enum.CameraType.Scriptable
	camera.FieldOfView = 26
	camera.CFrame = CFrame.lookAt(worldTarget + offset, worldTarget)
end)
