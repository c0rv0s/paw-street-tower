#!/usr/bin/env node
/**
 * Builds a ready-to-open, spec-compliant Roblox Studio XML Place file (`PawStreetTower.rbxlx`)
 * directly from `roblox/src/{shared,server,client}/*.luau` with zero external dependencies!
 *
 * Usage: node roblox/build-rbxlx.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_DIR = path.join(__dirname, 'src');
const OUT_FILE = path.join(__dirname, 'PawStreetTower.rbxlx');

let refSeq = 1;
function nextRef() {
  return `RBX${String(refSeq++).padStart(10, '0')}`;
}

function escapeCdata(src) {
  // Split any accidental ']]>' sequence so XML CDATA never breaks
  return src.replaceAll(']]>', ']]]]><![CDATA[>');
}

function escapeAttr(str) {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function classifyScript(filename) {
  if (filename.endsWith('.server.luau')) {
    return { className: 'Script', name: filename.slice(0, -'.server.luau'.length) };
  }
  if (filename.endsWith('.client.luau')) {
    return { className: 'LocalScript', name: filename.slice(0, -'.client.luau'.length) };
  }
  if (filename.endsWith('.luau')) {
    return { className: 'ModuleScript', name: filename.slice(0, -'.luau'.length) };
  }
  return null;
}

function renderScriptItem(filePath, indent = '      ') {
  const filename = path.basename(filePath);
  const info = classifyScript(filename);
  if (!info) return '';
  const source = fs.readFileSync(filePath, 'utf8');
  const ref = nextRef();

  const extraProps =
    info.className === 'Script' || info.className === 'LocalScript'
      ? `\n${indent}    <bool name="Disabled">false</bool>`
      : '';

  return `${indent}<Item class="${info.className}" referent="${ref}">
${indent}  <Properties>
${indent}    <string name="Name">${escapeAttr(info.name)}</string>${extraProps}
${indent}    <ProtectedString name="Source"><![CDATA[${escapeCdata(source)}]]></ProtectedString>
${indent}  </Properties>
${indent}</Item>`;
}

function collectLuauItems(dirPath, indent) {
  if (!fs.existsSync(dirPath)) return '';
  const files = fs
    .readdirSync(dirPath)
    .filter((f) => f.endsWith('.luau'))
    .sort();
  return files.map((f) => renderScriptItem(path.join(dirPath, f), indent)).join('\n');
}

const sharedItems = collectLuauItems(path.join(SRC_DIR, 'shared'), '      ');
const serverItems = collectLuauItems(path.join(SRC_DIR, 'server'), '    ');
const clientItems = collectLuauItems(path.join(SRC_DIR, 'client'), '      ');

const rbxlx = `<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="http://www.roblox.com/roblox.xsd" version="4">
  <External>null</External>
  <External>nil</External>
  <Item class="Workspace" referent="${nextRef()}">
    <Properties>
      <string name="Name">Workspace</string>
      <bool name="StreamingEnabled">false</bool>
    </Properties>
    <Item class="Camera" referent="${nextRef()}">
      <Properties>
        <string name="Name">Camera</string>
        <CoordinateFrame name="CFrame">
          <X>0</X><Y>70</Y><Z>120</Z>
          <R00>1</R00><R01>0</R01><R02>0</R02>
          <R10>0</R10><R11>0.866</R11><R12>0.5</R12>
          <R20>0</R20><R21>-0.5</R21><R22>0.866</R22>
        </CoordinateFrame>
        <float name="FieldOfView">70</float>
      </Properties>
    </Item>
    <Item class="Terrain" referent="${nextRef()}">
      <Properties>
        <string name="Name">Terrain</string>
      </Properties>
    </Item>
  </Item>
  <Item class="Lighting" referent="${nextRef()}">
    <Properties>
      <string name="Name">Lighting</string>
      <float name="Brightness">2.4</float>
      <float name="ClockTime">11.2</float>
      <bool name="GlobalShadows">true</bool>
      <token name="Technology">3</token>
    </Properties>
  </Item>
  <Item class="ReplicatedStorage" referent="${nextRef()}">
    <Properties>
      <string name="Name">ReplicatedStorage</string>
    </Properties>
    <Item class="Folder" referent="${nextRef()}">
      <Properties>
        <string name="Name">Shared</string>
      </Properties>
${sharedItems}
    </Item>
  </Item>
  <Item class="ServerScriptService" referent="${nextRef()}">
    <Properties>
      <string name="Name">ServerScriptService</string>
    </Properties>
${serverItems}
  </Item>
  <Item class="StarterGui" referent="${nextRef()}">
    <Properties>
      <string name="Name">StarterGui</string>
    </Properties>
  </Item>
  <Item class="StarterPlayer" referent="${nextRef()}">
    <Properties>
      <string name="Name">StarterPlayer</string>
    </Properties>
    <Item class="StarterPlayerScripts" referent="${nextRef()}">
      <Properties>
        <string name="Name">StarterPlayerScripts</string>
      </Properties>
${clientItems}
    </Item>
  </Item>
  <Item class="SoundService" referent="${nextRef()}">
    <Properties>
      <string name="Name">SoundService</string>
    </Properties>
  </Item>
</roblox>
`;

fs.writeFileSync(OUT_FILE, rbxlx, 'utf8');
const stats = fs.statSync(OUT_FILE);
console.log(`Built ${OUT_FILE} (${(stats.size / 1024).toFixed(1)} KB, ${refSeq - 1} Roblox instances)`);
