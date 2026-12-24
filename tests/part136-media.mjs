import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/player-controls.js','utf8');
const {playerState,PlayerControls}=vm.runInNewContext(source.replace(/^import .*;$/gm,'').replaceAll('export ','')+'\n;({playerState,PlayerControls})',{GLib:{Variant:class {}}});
const v=x=>({deepUnpack:()=>x});
const props={CanControl:v(true),PlaybackStatus:v('Playing'),CanPause:v(true),CanGoNext:v(true),
    Metadata:v({'xesam:title':v('Title'),'xesam:artist':v(['A','B'])})};
const state=playerState('org.mpris.MediaPlayer2.Test',props);
assert(state.playing&&state.PlayPause&&state.Next&&!state.Previous);
assert.equal(state.artist,'A, B');
assert(!playerState('test',{...props,CanControl:v(false)}).PlayPause);
const instance=Object.create(PlayerControls.prototype);
const sent=[];
Object.assign(instance,{current:state,call:async(...args)=>sent.push(args[3]),queue(){}});
for(const key of ['Previous','PlayPause','Next','Quit'])instance.action(key);
assert.deepEqual(sent,['PlayPause','Next']);
let result;
Object.assign(instance,{generation:0,cancel:{is_cancelled:()=>false},update:s=>result=s,
    call:async(name,obj,api,method)=>method==='ListNames'?['org.mpris.MediaPlayer2.A','org.mpris.MediaPlayer2.B']:
        name.endsWith('.A')?{PlaybackStatus:v('Paused')}:props});
await instance.refresh();
assert.equal(result.title,'Title');
instance.call=async()=>[];
await instance.refresh();
assert.equal(result,null);
console.log('ELVORA_PLAYER_CONTROLS_OK');
