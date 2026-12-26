import St from 'gi://St';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {glassEnabled,glassSettings,glassOpacity,blurRegion,placeBlur} from './glass-style.js';
import {arrange} from './widget-grid.mjs';
import {frameColor} from './frame.mjs';

const read=path=>new TextDecoder().decode(GLib.file_get_contents(path)[1]);
const center=Clutter.ActorAlign.CENTER;
export class DesktopWidgets {
 constructor(){
  this.settings=glassSettings();if(!this.settings)return;
  this.ui=Gio.Settings.new('org.gnome.desktop.interface');
  this.signals=[];this.labels=new Map();
  const watch=(obj,key,cb)=>this.signals.push([obj,obj.connect(key,cb)]);
  watch(this.settings,'changed',()=>this.queue());
  watch(this.ui,'changed::color-scheme',()=>this.queue());
  watch(Main.layoutManager,'monitors-changed',()=>this.queue());
  watch(Main.sessionMode,'updated',()=>this.sync());
  watch(Main.overview,'showing',()=>this.sync(true));
  watch(Main.overview,'hidden',()=>this.sync());
  this.queue();
  this.timer=0;
 }
 queue(){
  if(!this.idle)this.idle=GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE,()=>{this.idle=0;this.rebuild();return GLib.SOURCE_REMOVE;});
 }
 endDrag(){
  this.grab?.dismiss();this.grab=null;this.drag=null;
  this.hint?.destroy();this.hint=null;
 }
 stopTimer(){
  if(this.timer)GLib.source_remove(this.timer);
  this.timer=0;
 }
 rebuild(){
  this.stopTimer();
  this.endDrag();this.root?.destroy();this.root=null;this.labels.clear();
  const m=Main.layoutManager.primaryMonitor,group=Main.layoutManager._backgroundGroup;
  if(!m||group?.get_parent()!==global.window_group)return;
  const keys=this.settings.get_strv('desktop-widgets');
  if(!keys.length)return;
  let saved={},palette;
  try{saved=JSON.parse(this.settings.get_string('widget-layout'))??{};}catch(_){}
  try{palette=JSON.parse(read(GLib.build_filenamev([GLib.get_user_state_dir(),'elvora','material-expressive','palette.json'])));}catch(_){}
  const light=this.ui.get_string('color-scheme')!=='prefer-dark';
  const rgb=frameColor(palette,light?'light':'dark').slice(1).match(/../g).map(x=>parseInt(x,16));
  const pitch=Math.max(84,Math.min(152,Math.floor((m.width-144)/4),Math.floor((m.height-132)/3)));
  const cols=Math.floor((m.width-144)/pitch),rows=Math.floor((m.height-132)/pitch);
  const grid=arrange(keys,saved,cols,rows);
  const edit=this.settings.get_boolean('widget-edit');
  this.root=new St.Widget({layout_manager:new Clutter.FixedLayout(),reactive:false});
  this.root.set_position(m.x+92,m.y+66);this.root.set_size(cols*pitch,rows*pitch);
  global.window_group.insert_child_above(this.root,group);
  if(edit)for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
   const guide=new St.Widget({width:pitch-12,height:pitch-12,style:'border: 1px solid rgba(165,142,210,0.42); border-radius: 22px;'});
   guide.set_position(x*pitch,y*pitch);this.root.add_child(guide);
  }
  for(const [kind,pos] of Object.entries(grid)){
   const width=pos.w*pitch-12,height=pos.h*pitch-12;
   const box=new St.Widget({layout_manager:new Clutter.BinLayout(),reactive:true,width,height});
   box.set_position(pos.x*pitch,pos.y*pitch);this.root.add_child(box);
   if(glassEnabled(this.settings)){
    const blur=blurRegion(box);
    placeBlur(blur,{x:10,y:10,width:width-20,height:height-20},true);
   }
   const photo=this.settings.get_string('widget-photo');
   const surface=new St.Widget({layout_manager:new Clutter.BinLayout(),x_expand:true,y_expand:true,
    style:'border-radius: 30px 19px 30px 19px; border: 1px solid rgba(180,160,210,'+(edit ? .85 : .15)+'); background-color: rgba('+rgb.join(',')+','+glassOpacity(this.settings)+');'});
   box.add_child(surface);
   const label=new St.Label({x_align:center,y_align:center,style:'color: '+(light?'#241c2c':'#f8f2ff')+'; font-size: '+(kind==='clock'?Math.round(width*.21):Math.min(19,Math.floor(width/9)))+'px; font-weight: 600;'});
   label.width=width-18;label.clutter_text.set_line_wrap(true);label.clutter_text.set_line_alignment(1);
   surface.add_child(label);this.labels.set(kind,label);
   if(kind==='photo'&&GLib.path_is_absolute(photo)&&GLib.file_test(photo,GLib.FileTest.IS_REGULAR)){
    surface.add_child(new St.Icon({gicon:new Gio.FileIcon({file:Gio.File.new_for_path(photo)}),icon_size:Math.min(width,height)-18,x_align:center,y_align:center}));
   }else if(kind==='photo')label.text='Choose photo in Appearance';
   if(kind==='apps'){
    const row=new St.BoxLayout({x_align:center,y_align:center});surface.add_child(row);
    for(const id of ['firefox.desktop','org.gnome.Nautilus.desktop','org.gnome.Console.desktop']){
     const app=Shell.AppSystem.get_default().lookup_app(id);if(!app)continue;
     const b=new St.Button({child:app.create_icon_texture(Math.min(42,Math.floor(width/4))),reactive:!edit});
     b.connect('clicked',()=>app.activate());row.add_child(b);
    }
   }
   if(kind==='weather'||kind==='music')box.connect('button-press-event',(_,e)=>{
    if(edit||e.get_button()!==1)return Clutter.EVENT_PROPAGATE;
    Shell.AppSystem.get_default().lookup_app(kind==='weather'?'org.gnome.Weather.desktop':'org.gnome.Music.desktop')?.activate();
    return Clutter.EVENT_STOP;
   });
   box.connect('button-press-event',(_,e)=>{
    if(!edit||e.get_button()!==1)return Clutter.EVENT_PROPAGATE;
    const [x,y]=e.get_coords();this.drag={x,y,pos};this.grab=global.stage.grab(box);
    this.hint=new St.Widget({width,height,style:'border: 2px solid #bca3ff; border-radius: 24px; background-color: rgba(170,140,245,0.2);'});
    this.root.insert_child_below(this.hint,box);this.hint.set_position(pos.x*pitch,pos.y*pitch);box.opacity=180;
    return Clutter.EVENT_STOP;
   });
   box.connect('motion-event',(_,e)=>{
    if(!this.drag)return Clutter.EVENT_PROPAGATE;
    const [x,y]=e.get_coords(),dx=x-this.drag.x,dy=y-this.drag.y;
    const others=Object.entries(grid).filter(([k])=>k!==kind).map(([,p])=>p);
    const a=Math.round(pos.x+dx/pitch),b=Math.round(pos.y+dy/pitch);
    if(a>=0&&b>=0&&a+pos.w<=cols&&b+pos.h<=rows&&!others.some(p=>a<p.x+p.w&&a+pos.w>p.x&&b<p.y+p.h&&b+pos.h>p.y)){
     this.drag.pos={...pos,x:a,y:b};this.hint.set_position(a*pitch,b*pitch);
    }
    box.set_position(pos.x*pitch+dx,pos.y*pitch+dy);return Clutter.EVENT_STOP;
   });
   box.connect('button-release-event',()=>{
    if(!this.drag)return Clutter.EVENT_PROPAGATE;
    const target=this.drag.pos;this.endDrag();box.opacity=255;box.set_position(target.x*pitch,target.y*pitch);
    this.settings.set_string('widget-layout',JSON.stringify({...saved,...grid,[kind]:target}));return Clutter.EVENT_STOP;
   });
  }
  this.sync();
 }
 refresh(){
  if(!this.labels.size)return;
  const now=GLib.DateTime.new_now_local();
  const show=(k,fn)=>{const label=this.labels.get(k);if(label)try{label.text=fn();}catch(_){label.text='Unavailable';}};
  show('clock',()=>now.format('%H:%M'));show('date',()=>now.format('%a\n%d %b'));
  show('note',()=>this.settings.get_string('widget-note').slice(0,100)||'Add a note');
  show('system',()=>{const mem=read('/proc/meminfo');return 'Load '+read('/proc/loadavg').split(' ')[0]+'\nRAM '+Math.round(100*(1-Number(mem.match(/MemAvailable:\s+(\d+)/)[1])/Number(mem.match(/MemTotal:\s+(\d+)/)[1])))+'%';});
  show('uptime',()=>{const n=Math.floor(parseFloat(read('/proc/uptime'))/60);return 'Uptime\n'+Math.floor(n/60)+'h '+n%60+'m';});
  show('battery',()=>{for(const n of ['BAT0','BAT1','BATC'])try{return 'Battery\n'+read('/sys/class/power_supply/'+n+'/capacity').trim()+'%';}catch(_){}return 'AC power';});
  show('disk',()=>Math.round(Gio.File.new_for_path('/').query_filesystem_info('filesystem::free',null).get_attribute_uint64('filesystem::free')/2**30)+' GiB\nfree');
  show('network',()=>Gio.NetworkMonitor.get_default().network_available?'Connected':'Offline');
  show('weather',()=>{const info=Main.panel.statusArea.dateMenu?._weatherItem?._weatherClient?.info;return info?.is_valid()?info.get_temp()+'\n'+info.get_sky():'Set location in Weather';});
  const music=this.labels.get('music');
  if(music&&!this.pending){
   this.pending=true;
   const call=(name,path,iface,method,args)=>new Promise((resolve,reject)=>Gio.DBus.session.call(name,path,iface,method,args,null,Gio.DBusCallFlags.NONE,1500,null,(bus,res)=>{
    try{resolve(bus.call_finish(res).deepUnpack()[0]);}catch(error){reject(error);}
   }));
   (async()=>{
    let title='No playback';
    try{
     const names=await call('org.freedesktop.DBus','/org/freedesktop/DBus','org.freedesktop.DBus','ListNames',null);
     const player=names.find(n=>n.startsWith('org.mpris.MediaPlayer2.'));
     if(player){
      const meta=await call(player,'/org/mpris/MediaPlayer2','org.freedesktop.DBus.Properties','Get',new GLib.Variant('(ss)',['org.mpris.MediaPlayer2.Player','Metadata']));
      title=meta.deepUnpack()['xesam:title']?.deepUnpack()??title;
     }
    }catch(_){}finally{this.pending=false;}
    if(this.labels.get('music')===music)music.text=String(title).slice(0,55);
   })();
  }
 }
 sync(hide=false){
  const visible=Boolean(this.root&&!hide&&!Main.sessionMode.isLocked&&!Main.sessionMode.isGreeter&&!Main.overview.visible);
  if(this.root)this.root.visible=visible;
  if(!visible||!this.labels.size){this.stopTimer();return;}
  if(this.timer)return;
  this.refresh();
  if([...this.labels.keys()].every(key=>key==='note'||key==='photo'))return;
  this.timer=GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT,5,()=>{
   this.refresh();return GLib.SOURCE_CONTINUE;
  });
 }
 destroy(){this.stopTimer();this.labels?.clear();this.endDrag();if(this.idle)GLib.source_remove(this.idle);this.idle=0;for(const [obj,id] of this.signals??[])obj.disconnect(id);this.root?.destroy();}
}
