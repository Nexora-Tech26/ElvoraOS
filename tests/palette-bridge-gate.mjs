import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
let callback, disconnected=false, canceled=false;
let color='#AABBCC', bad=false;
const monitor={connect(_,cb){callback=cb;return 1;},disconnect(id){assert.equal(id,1);disconnected=true;},cancel(){canceled=true;}};
const Gio={File:{new_for_path:()=>({monitor_directory:()=>monitor})},FileMonitorFlags:{WATCH_MOVES:1}};
const GLib={get_user_state_dir:()=>'/home/fake/.local/state',build_filenamev:xs=>xs.join('/'),mkdir_with_parents:()=>0,
 file_get_contents:()=>[true,new TextEncoder().encode(bad?'bad':JSON.stringify({version:1,active:{primary:color}}))]};
const source=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/palette-bridge.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
let deferred=false,pending=null,cancellations=0,disposals=0;
class ActorMotion {
    color(from,to,apply){if(deferred)pending={from,to,apply};else apply(to);}
    cancel(){pending=null;cancellations++;}
    dispose(){this.cancel();disposals++;}
}
const Klass=vm.runInNewContext(source+'\nPaletteBridge',{GLib,Gio,TextDecoder,ActorMotion});
const bridge=new Klass(); bridge.start();
const actor={style:null,get_style(){return this.style;},set_style(s){this.style=s;}};
bridge.target(actor);assert.equal(actor.style,'border: 1px solid #AABBCC;');
color='#987654';callback(monitor,{get_basename:()=>'.tmp'},{get_basename:()=> 'palette.json'});
assert.equal(actor.style,'border: 1px solid #987654;');
color='red; background: green';bridge.refresh();assert.equal(actor.style,'border: 1px solid #987654;');
bad=true;bridge.refresh();assert.equal(actor.style,'border: 1px solid #987654;');
bridge.target(null);assert.equal(actor.style,null);
bad=false;color='#555555';bridge.target(actor);assert.equal(actor.style,'border: 1px solid #555555;');
actor.style='margin: 4px;';bridge.refresh();bridge.stop();assert.equal(actor.style,'margin: 4px;');
assert(disconnected&&canceled);
const animated=new Klass();animated.start();
const next={style:null,get_style(){return this.style;},set_style(s){this.style=s;}};
color='#111111';animated.target(next);
deferred=true;color='#333333';animated.refresh();assert.equal(pending.from,'#111111');
pending.apply('#222222');assert.equal(next.style,'border: 1px solid #222222;');
color='#555555';animated.refresh();assert.equal(pending.from,'#222222');
next.style='margin: 1px;';pending.apply('#444444');assert.equal(next.style,'margin: 1px;');
assert(cancellations>0);
animated.target(null);assert.equal(next.style,'margin: 1px;');assert(disposals>0);
animated.stop();
console.log('ELVORA_PALETTE_BRIDGE_GATE_OK');
