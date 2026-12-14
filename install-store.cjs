const fs=require('node:fs');
const base='ios/App/App/';
const delegate=base+'AppDelegate.swift';
fs.appendFileSync(delegate,'\n'+fs.readFileSync('native/ArenaStore.swift','utf8'));
const storyboard=base+'Base.lproj/Main.storyboard';
let xml=fs.readFileSync(storyboard,'utf8');
if(!xml.includes('customClass="CAPBridgeViewController"')) throw Error('Capacitor bridge not found');
xml=xml.replace(/customClass="CAPBridgeViewController"(?:\s+customModule="[^"]*")?(?:\s+customModuleProvider="[^"]*")?/, 'customClass="ArenaBridgeViewController" customModule="App" customModuleProvider="target"');
fs.writeFileSync(storyboard,xml);
