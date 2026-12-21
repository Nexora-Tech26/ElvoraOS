import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {WorkAreaReservation} from './work-area-reservation.js';
import {AttachedPanel} from './attached-panel.js';
import {ActorMotion} from './motion-driver.js';
import {parseColor} from './motion.mjs';
import {traceFrame,frameColor} from './frame.mjs';
import {monitorLayout} from './monitor-layout.mjs';

// Each logical output has independent drawing, animation, struts and fullscreen
// state. St.DrawingArea handles the actual resource scale (including fractional
// density); all coordinates below remain Mutter logical stage pixels.
class MonitorFrame {
    constructor(entry,color,onFailure) {
        this._root=null;
        this._onFailure=onFailure;
        this._paintIdle=0;
        this._dirty=false;
        this._previewInk=null;
        this._areas=[];
        this._motion=null;
        this._attached=null;
        this._preview=null;
        this._reservation=null;
        this._color=this._target=color;
        this._monitor=entry.monitor;
        this._geometry=entry.geometry;
        try{
            const m=entry.monitor,g=entry.geometry;
            const group=Main.layoutManager.uiGroup;
            if(global.window_group.get_parent()!==group)throw new Error('Shell window group unavailable');
            this._root=new Clutter.Actor({name:'elvora-monitor-frame',reactive:false,visible:false,
                layout_manager:new Clutter.FixedLayout()});
            this._root.set_position(m.x,m.y);
            this._root.set_size(g.width,g.height);
            group.insert_child_above(this._root,global.window_group);
            this._motion=new ActorMotion(this._root);
            for(const slice of g.slices){
                const area=new St.DrawingArea({reactive:false,can_focus:false});
                area.set_position(slice.x,slice.y);
                area.set_size(slice.width,slice.height);
                area.connect('repaint',()=>{
                    try{
                        const cr=area.get_context();
                        try{
                            cr.translate(-slice.x,-slice.y);
                            traceFrame(cr,g);
                            cr.setSourceRGBA(...parseColor(this._color),1);
                            cr.fill();
                        }finally{cr.$dispose();}
                    }catch(error){this._paintFailure(error);}
                });
                try{this._root.add_child(area);}
                catch(error){area.destroy();throw error;}
                this._areas.push(area);
            }
            this._attached=new AttachedPanel(this._root,g,color,error=>this._paintFailure(error));
            this._reservation=new WorkAreaReservation(m,g);
            this.updateMonitor(entry);
        }catch(error){this.destroy();throw error;}
    }
    updateMonitor(entry){
        // LayoutManager recreates Monitor objects on each topology event.
        // Keep the new reference even when geometry/density did not change.
        this._monitor=entry.monitor;
        const wantPreview=entry.primary&&this._geometry.inner.x>=32;
        if(!wantPreview&&this._preview){
            this._attached.reset();
            this._preview.destroy();
            this._preview=null;
            this._previewInk=null;
        }else if(wantPreview&&!this._preview){
            const g=this._geometry,size=Math.min(36,g.inner.x-8);
            this._preview=new St.Button({label:'⋯',accessible_name:'Preview attached panel',
                reactive:true,can_focus:true,track_hover:true,toggle_mode:true,style_class:'elvora-frame-preview'});
            this._preview.set_position(Math.round((g.inner.x-size)/2),
                Math.round(g.inner.y+(g.inner.height-size)/2));
            this._preview.set_size(size,size);
            this._preview.connect('clicked',()=>{
                try{
                    if(this._attached.open)this._attached.close();
                    else if(!this._attached.show({edge:'left',anchor:'center',length:260,depth:200}))
                        this._preview.checked=false;
                }catch(error){
                    this._attached.reset();this._preview.checked=false;
                    console.warn('[Elvora Frame] Preview unavailable: '+error.message);
                }
            });
            this._stylePreview();
            this._root.add_child(this._preview);
        }
    }
    setColor(to){
        if(to===this._target)return;
        this._target=to;
        if(!this._root.visible){
            this._motion.cancel();
            this._applyColor(to);
        }else this._motion.color(this._color,to,value=>this._applyColor(value));
    }
    _applyColor(value){
        if(value===this._color)return;
        this._color=value;
        this._attached.setColor(value);
        if(this._root.visible){
            for(const area of this._areas)area.queue_repaint();
            this._stylePreview();
        }else this._dirty=true;
    }
    _paintFailure(error){
        // Never destroy a Cairo/Clutter actor from its own repaint callback.
        if(this._paintIdle||!this._root)return;
        this._paintIdle=GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE,()=>{
            this._paintIdle=0;
            this._onFailure(this,error);
            return GLib.SOURCE_REMOVE;
        });
    }
    _stylePreview(){
        if(!this._preview)return;
        const rgb=parseColor(this._color).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        const luminance=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
        const ink=luminance>.179?'#101010':'#FFFFFF';
        if(ink!==this._previewInk){this._previewInk=ink;this._preview.set_style('color: '+ink+';');}
    }
    sync(sessionActive,overview){
        this._reservation.sync(sessionActive);
        this._root.visible=Boolean(sessionActive&&!overview&&!this._monitor.inFullscreen);
        if(!this._root.visible){
            this._motion.finish();
            this._attached.reset();
            if(this._preview)this._preview.checked=false;
        }else if(this._dirty){
            this._dirty=false;
            for(const area of this._areas)area.queue_repaint();
            this._stylePreview();
        }
    }
    destroy(){
        if(this._paintIdle){GLib.source_remove(this._paintIdle);this._paintIdle=0;}
        // One cleanup fault must not strand the other chrome/strut actors.
        for(const [field,method] of [['_reservation','destroy'],['_attached','destroy'],
            ['_motion','dispose'],['_preview','destroy'],['_root','destroy']]){
            const value=this[field];this[field]=null;
            try{value?.[method]();}
            catch(error){console.warn('[Elvora Frame] Cleanup '+field+': '+error.message);}
        }
        this._areas=[];
    }
}

export class FrameRenderer {
    constructor(){
        this._signals=[];
        this._frames=new Map();
        this._overview=false;
        this._started=false;
        this._settings=Gio.Settings.new('org.gnome.desktop.interface');
        this._dir=GLib.build_filenamev([GLib.get_user_state_dir(),'elvora','material-expressive']);
    }
    _connect(obj,signal,callback){this._signals.push([obj,obj.connect(signal,callback)]);}
    start(){
        if(this._started)return;
        this._started=true;
        this._connect(Main.layoutManager,'monitors-changed',()=>this._rebuild());
        this._connect(global.display,'in-fullscreen-changed',()=>this._syncVisibility());
        this._connect(Main.sessionMode,'updated',()=>this._syncVisibility());
        this._connect(Main.overview,'showing',()=>{this._overview=true;this._syncVisibility();});
        this._connect(Main.overview,'hidden',()=>{this._overview=false;this._syncVisibility();});
        this._connect(this._settings,'changed::color-scheme',()=>this._refreshColor());
        try{
            if(GLib.mkdir_with_parents(this._dir,0o700)===0){
                this._watch=Gio.File.new_for_path(this._dir).monitor_directory(Gio.FileMonitorFlags.WATCH_MOVES,null);
                this._connect(this._watch,'changed',(_watch,file,other)=>{
                    if(file?.get_basename()==='palette.json'||other?.get_basename()==='palette.json')
                        this._refreshColor();
                });
            }
        }catch(error){console.warn('[Elvora Frame] Palette watcher: '+error.message);}
        this._overview=Main.overview.visible;
        this._rebuild();
    }
    _readColor(){
        const mode=this._settings.get_string('color-scheme')==='prefer-dark'?'dark':'light';
        let data;
        try{
            const [ok,bytes]=GLib.file_get_contents(GLib.build_filenamev([this._dir,'palette.json']));
            if(ok&&bytes.length<=32768)data=JSON.parse(new TextDecoder().decode(bytes));
        }catch(_){/* validated default */}
        return frameColor(data,mode);
    }
    _refreshColor(){
        const to=this._readColor();
        for(const [key,frame] of this._frames){
            try{frame.setColor(to);}
            catch(error){this._drop(key,error);}
        }
    }
    _drop(key,error=null){
        const frame=this._frames.get(key);
        this._frames.delete(key);
        frame?.destroy();
        if(error)console.warn('[Elvora Frame] Monitor '+key+' native fallback: '+error.message);
    }
    _rebuild(){
        const layout=Main.layoutManager;
        const entries=monitorLayout(layout.monitors,layout.primaryMonitor);
        const keys=new Set(entries.map(e=>e.key));
        // Release stale reservations before adding new ones. Unchanged views
        // retain their actor, preview state, and in-progress animations.
        for(const key of this._frames.keys())if(!keys.has(key))this._drop(key);
        const color=this._readColor();
        for(const entry of entries){
            try{
                const existing=this._frames.get(entry.key);
                if(existing)existing.updateMonitor(entry);
                else this._frames.set(entry.key,new MonitorFrame(entry,color,(failed,error)=>{
                    if(this._frames.get(entry.key)===failed)this._drop(entry.key,error);
                }));
            }catch(error){this._drop(entry.key,error);}
        }
        this._syncVisibility();
    }
    _syncVisibility(){
        const mode=Main.sessionMode;
        const active=Boolean(mode.hasWindows&&!mode.isLocked&&!mode.isGreeter);
        const overview=this._overview||Main.overview.visible;
        for(const [key,frame] of this._frames){
            try{frame.sync(active,overview);}
            catch(error){this._drop(key,error);}
        }
    }
    stop(){
        this._started=false;
        for(const [object,id] of this._signals.splice(0)){
            try{object.disconnect(id);}catch(error){console.warn('[Elvora Frame] Signal cleanup: '+error.message);}
        }
        this._watch?.cancel();this._watch=null;
        for(const key of this._frames.keys())this._drop(key);
    }
}
