import {glassEnabled,glassSettings,glassOpacity,blurRegion,placeBlur} from './glass-style.js';
import {WorkspaceTransition} from './workspace-transition.js';
import {GlobalMenu} from './global-menu.js';
import {globalMenuLayout} from './global-menu-layout.mjs';
import {SystemMenu} from './system-menu.js';
import {systemMenuLayout} from './system-menu-layout.mjs';
import {StartPanel} from './start-panel.js';
import {startLayout} from './start-layout.mjs';
import {SuperLease} from './super-lease.js';
import {PowerPanel} from './power-panel.js';
import {powerLayout} from './power-layout.mjs';
import {MediaPanel} from './media-panel.js';
import {mediaLayout} from './media-layout.mjs';
import {NotificationCenter} from './notification-center.js';
import {notificationLayout} from './notification-layout.mjs';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {ControlCenter} from './control-center.js';
import {controlLayout} from './control-layout.mjs';
import {CalendarRail} from './calendar-rail.js';
import {calendarLayout} from './calendar-layout.mjs';
import {NativeClockLease} from './native-clock-lease.js';
import {WorkspaceRail} from './workspace-rail.js';
import {workspaceRailLayout} from './workspaces.mjs';
import {WorkAreaReservation} from './work-area-reservation.js';
import {AttachedPanel} from './attached-panel.js';
import {ActorMotion} from './motion-driver.js';
import {parseColor} from './motion.mjs';
import {traceFrame,frameColor} from './frame.mjs';
import {publishFrameLanes,registerFramePanelAccess,closeTaskbarPreviews} from './frame-state.mjs';
import {monitorLayout} from './monitor-layout.mjs';

// Each logical output has independent drawing, animation, struts and fullscreen
// state. St.DrawingArea handles the actual resource scale (including fractional
// density); all coordinates below remain Mutter logical stage pixels.
class MonitorFrame {
    constructor(entry,color,onFailure,onNative) {
        this._root=null;
        this._onFailure=onFailure;this._onNative=onNative;
        this._paintIdle=0;
        this._dirty=false;
        this._previewInk=null;
        this._areas=[];
        this._motion=null;
        this._attached=null;
        this._preview=null;
        this._workspaces=null;
        this._calendar=null;
        this._control=null;this._notifications=null;this._media=null;this._power=null;this._start=null;this._systemMenu=null;this._globalMenu=null;this._spotlight=null;
        this._reservation=null;
        this._color=this._target=color;this._rgb=parseColor(color);this._opacity=1;
        this._monitor=entry.monitor;
        this._geometry=entry.geometry;
        try{
            const m=entry.monitor,g=entry.geometry;
            const group=Main.layoutManager.uiGroup;
            if(global.window_group.get_parent()!==group)throw new Error('Shell window group unavailable');
            this._root=new St.Widget({name:'elvora-monitor-frame',reactive:false,visible:false,
                layout_manager:new Clutter.FixedLayout()});
            this._root.set_position(m.x,m.y);
            this._styleRoot();
            this._root.set_size(g.width,g.height);
            group.insert_child_above(this._root,global.window_group);
            this._motion=new ActorMotion(this._root);
            if(typeof glassSettings==='function'){
                this._glass=glassSettings();
                const i=g.inner;
                const strips=[{x:0,y:0,width:g.width,height:i.y},{x:0,y:i.y,width:i.x,height:i.height},
                    {x:i.x+i.width,y:i.y,width:g.width-i.x-i.width,height:i.height},
                    {x:0,y:i.y+i.height,width:g.width,height:g.height-i.y-i.height}];
                this._blurs=strips.map(rect=>({rect,actor:blurRegion(this._root)}));
                this._glassChanged=this._glass?.connect('changed',(_settings,key)=>{
                    if(['frame-opacity','frosted-glass','lightweight-effects'].includes(key))this._syncGlass();
                });
                this._syncGlass();
            }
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
                            cr.setSourceRGBA(...this._rgb,this._opacity);
                            cr.fill();
                        }finally{cr.$dispose();}
                    }catch(error){this._paintFailure(error);}
                });
                try{this._root.add_child(area);}
                catch(error){area.destroy();throw error;}
                this._areas.push(area);
            }
            if(global.workspace_manager){try{this._workspaceTransition=new WorkspaceTransition(this._root,g,color);}catch(e){console.warn('[Elvora Workspace Motion] '+e.message);}}
            this._attached=new AttachedPanel(this._root,g,color,error=>this._paintFailure(error));
            this._reservation=new WorkAreaReservation(m,g);
            this.updateMonitor(entry);
        }catch(error){this.destroy();throw error;}
    }
    _syncGlass(){
        this._opacity=glassOpacity(this._glass);
        for(const {rect,actor} of this._blurs??[])placeBlur(actor,rect,glassEnabled(this._glass));
        for(const area of this._areas)area.queue_repaint();
    }
    updateMonitor(entry){
        // LayoutManager recreates Monitor objects on each topology event.
        // Keep the new reference even when geometry/density did not change.
        this._monitor=entry.monitor;
        // Only the primary output owns the workspace controls.
        if(!entry.primary&&this._workspaces){this._workspaces.destroy();this._workspaces=null;}
        else if(entry.primary&&!this._workspaces&&workspaceRailLayout(this._geometry)){
            try{this._workspaces=new WorkspaceRail(this._root,this._geometry,this._color);}
            catch(error){console.warn('[Elvora Workspaces] Native overview fallback: '+error.message);}
        }
        if(!entry.primary&&this._calendar){this._calendar.destroy();this._calendar=null;}
        else if(entry.primary&&!this._calendar&&calendarLayout(this._geometry)){
            try{this._calendar=new CalendarRail(this._root,this._geometry,this._color,error=>this._paintFailure(error),()=>{closeTaskbarPreviews();this._spotlight?.close(true);this._control?.close(true);this._notifications?.close(true);this._media?.close(true);this._power?.close(true);this._start?.close(true);this._systemMenu?.close(true);this._globalMenu?.close(true);});}
            catch(error){console.warn('[Elvora Calendar] Native fallback: '+error.message);}
        }
        if(!entry.primary&&this._control){this._control.destroy();this._control=null;}
        else if(entry.primary&&!this._control&&controlLayout(this._geometry)){
            try{this._control=new ControlCenter(this._root,this._geometry,this._color,error=>this._paintFailure(error),()=>{closeTaskbarPreviews();this._spotlight?.close(true);this._calendar?.close(true);this._notifications?.close(true);this._media?.close(true);this._power?.close(true);this._start?.close(true);this._systemMenu?.close(true);this._globalMenu?.close(true);},this._onNative);}
            catch(error){console.warn('[Elvora Control] Native fallback: '+error.message);}
        }
        if(!entry.primary&&this._notifications){this._notifications.destroy();this._notifications=null;}
        else if(entry.primary&&!this._notifications&&notificationLayout(this._geometry)){
            try{this._notifications=new NotificationCenter(this._root,this._geometry,this._color,error=>this._paintFailure(error),()=>{closeTaskbarPreviews();this._spotlight?.close(true);this._calendar?.close(true);this._control?.close(true);this._media?.close(true);this._power?.close(true);this._start?.close(true);this._systemMenu?.close(true);this._globalMenu?.close(true);});}
            catch(error){console.warn('[Elvora Notifications] Native fallback: '+error.message);}
        }
        if(!entry.primary&&this._media){this._media.destroy();this._media=null;}
        else if(entry.primary&&!this._media&&mediaLayout(this._geometry)){
            try{this._media=new MediaPanel(this._root,this._geometry,this._color,error=>this._paintFailure(error),()=>{closeTaskbarPreviews();this._spotlight?.close(true);this._calendar?.close(true);this._control?.close(true);this._notifications?.close(true);this._power?.close(true);this._start?.close(true);this._systemMenu?.close(true);this._globalMenu?.close(true);},this._onNative);}
            catch(error){console.warn('[Elvora Media] Native fallback: '+error.message);}
        }
        if(!entry.primary&&this._power){this._power.destroy();this._power=null;}
        else if(entry.primary&&!this._power&&powerLayout(this._geometry)){
            try{this._power=new PowerPanel(this._root,this._geometry,this._color,error=>this._paintFailure(error),()=>{closeTaskbarPreviews();this._spotlight?.close(true);this._calendar?.close(true);this._control?.close(true);this._notifications?.close(true);this._media?.close(true);this._start?.close(true);this._systemMenu?.close(true);this._globalMenu?.close(true);},this._onNative);}
            catch(error){console.warn('[Elvora Power] Native fallback: '+error.message);}
        }
        if(!entry.primary&&this._start){this._start.destroy();this._start=null;}
        else if(entry.primary&&!this._start&&startLayout(this._geometry)){
            try{this._start=new StartPanel(this._root,this._geometry,this._color,error=>this._paintFailure(error),()=>{closeTaskbarPreviews();this._spotlight?.close(true);this._calendar?.close(true);this._control?.close(true);this._notifications?.close(true);this._media?.close(true);this._power?.close(true);this._systemMenu?.close(true);this._globalMenu?.close(true);});}
            catch(error){console.warn('[Elvora Start] Native fallback: '+error.message);}
        }
        if(!entry.primary&&this._systemMenu){this._systemMenu.destroy();this._systemMenu=null;}
        else if(entry.primary&&!this._systemMenu&&systemMenuLayout(this._geometry)){
            try{this._systemMenu=new SystemMenu(this._root,this._geometry,this._color,entry.monitor,error=>this._paintFailure(error),()=>{closeTaskbarPreviews();this._spotlight?.close(true);this._calendar?.close(true);this._control?.close(true);this._notifications?.close(true);this._media?.close(true);this._power?.close(true);this._start?.close(true);this._globalMenu?.close(true);});}
            catch(error){console.warn('[Elvora System Menu] Kiwi fallback: '+error.message);}
        }
        this._systemMenu?.updateMonitor(entry.monitor);
        if(!entry.primary&&this._globalMenu){this._globalMenu.destroy();this._globalMenu=null;}
        else if(entry.primary&&!this._globalMenu&&globalMenuLayout(this._geometry)){
            try{this._globalMenu=new GlobalMenu(this._root,this._geometry,this._color,entry.monitor,error=>this._paintFailure(error),()=>{closeTaskbarPreviews();this._spotlight?.close(true);this._calendar?.close(true);this._control?.close(true);this._notifications?.close(true);this._media?.close(true);this._power?.close(true);this._start?.close(true);this._systemMenu?.close(true);});}
            catch(error){console.warn('[Elvora Global Menu] Native fallback: '+error.message);}
        }
        this._globalMenu?.updateMonitor(entry.monitor);

    }
    toggleSpotlight(){
        if(!this._root?.visible)return false;
        if(!this._spotlight){
            try{this._spotlight=new StartPanel(this._root,this._geometry,this._color,error=>this._paintFailure(error),()=>{
                closeTaskbarPreviews();
                for(const p of [this._calendar,this._control,this._notifications,this._media,this._power,this._start,this._systemMenu,this._globalMenu])p?.close(true);
            },true);}catch(e){console.warn('[Elvora Search] '+e.message);return false;}
        }
        this._spotlight.toggle();return true;
    }
    setColor(to){
        if(to===this._target)return;
        this._target=to;
        if(!this._root.visible){
            this._motion.cancel();
            this._applyColor(to);
        }else this._motion.color(this._color,to,value=>this._applyColor(value));
    }
    _styleRoot(){
        if(!this._root?.set_name)return;
        const rgb=this._rgb.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        this._root.set_name(.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?'elvora-frame-light':'elvora-frame-dark');
    }
    _applyColor(value){
        if(value===this._color)return;
        this._color=value;this._rgb=parseColor(value);this._styleRoot();
        this._attached.setColor(value);this._workspaceTransition?.setColor(value);
        this._workspaces?.setColor(value);
        this._calendar?.setColor(value);
        this._control?.setColor(value);this._notifications?.setColor(value);this._media?.setColor(value);this._power?.setColor(value);this._start?.setColor(value);this._spotlight?.setColor(value);this._systemMenu?.setColor(value);this._globalMenu?.setColor(value);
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
        const rgb=this._rgb.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        const luminance=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
        const ink=luminance>.179?'#101010':'#FFFFFF';
        if(ink!==this._previewInk){this._previewInk=ink;this._preview.set_style('color: '+ink+';');}
    }
    sync(sessionActive,overview){
        this._reservation.sync(sessionActive);
        this._root.visible=Boolean(sessionActive&&(overview||!this._monitor.inFullscreen));
        // Overview is a separate Shell actor above the window group. Keep our
        // frame above it without disturbing modal dialogs or the screen shield.
        const group=this._root.get_parent();
        if(group?.set_child_above_sibling){
            let layer=overview?Main.layoutManager.overviewGroup:global.window_group;
            while(layer?.get_parent()&&layer.get_parent()!==group)layer=layer.get_parent();
            if(layer&&layer!==group&&layer!==this._root&&layer.get_parent()===group)
                group.set_child_above_sibling(this._root,layer);
        }
        if(this._root.visible&&!this._appeared&&!overview){
            this._appeared=true;
            if(this._root.ease&&St.Settings?.get?.()?.enable_animations){
                this._root.opacity=0;
                this._root.ease({opacity:255,duration:240,mode:Clutter.AnimationMode.EASE_OUT_CUBIC});
            }
            if(this._monitor.index===Main.layoutManager.primaryMonitor?.index&&GLib.get_monotonic_time)
                console.log('ELVORA_FRAME_VISIBLE_US='+GLib.get_monotonic_time());
        }
        if(overview&&!this._inOverview){this._workspaceTransition?.cancel();this._spotlight?.close(true);this._calendar?.close(true);this._control?.close(true);this._notifications?.close(true);this._media?.close(true);this._power?.close(true);this._start?.close(true);this._systemMenu?.close(true);this._globalMenu?.close(true);}
        this._inOverview=overview;
        this._systemMenu?.sync(this._root.visible);this._globalMenu?.sync(this._root.visible);
        if(!this._root.visible){
            this._motion.finish();this._workspaceTransition?.cancel();
            this._attached.reset();
            this._spotlight?.close(true);
            this._calendar?.close(true);
            this._control?.close(true);this._notifications?.close(true);this._media?.close(true);this._power?.close(true);this._start?.close(true);
            if(this._preview)this._preview.checked=false;
        }else if(this._dirty){
            this._dirty=false;
            for(const area of this._areas)area.queue_repaint();
            this._stylePreview();
        }
    }
    destroy(){
        if(this._glassChanged)this._glass?.disconnect(this._glassChanged);
        this._glassChanged=0;
        this._blurs=[];
        if(this._paintIdle){GLib.source_remove(this._paintIdle);this._paintIdle=0;}
        // One cleanup fault must not strand the other chrome/strut actors.
        for(const [field,method] of [['_reservation','destroy'],['_attached','destroy'],['_workspaceTransition','destroy'],
            ['_motion','dispose'],['_spotlight','destroy'],['_globalMenu','destroy'],['_systemMenu','destroy'],['_start','destroy'],['_power','destroy'],['_media','destroy'],['_notifications','destroy'],['_control','destroy'],['_calendar','destroy'],['_workspaces','destroy'],['_preview','destroy'],['_root','destroy']]){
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
        this._panelLease=new NativeClockLease();this._clockLease=new NativeClockLease();this._quickLease=new NativeClockLease();this._notificationLease=new NativeClockLease();this._kiwiLease=new NativeClockLease();
        this._superLease=new SuperLease(global.display,()=>{
            const frame=[...this._frames.values()].find(f=>f._start&&f._root.visible);
            if(frame)frame._start.toggle();else Main.overview.toggle();
        });
        this._sticky=Gio.Settings.new('org.gnome.desktop.a11y.keyboard');
        this._settings=Gio.Settings.new('org.gnome.desktop.interface');
        this._dir=GLib.build_filenamev([GLib.get_user_state_dir(),'elvora','material-expressive']);
    }
    _connect(obj,signal,callback){this._signals.push([obj,obj.connect(signal,callback)]);}
    start(){
        if(this._started)return;
        this._started=true;
        const panels=()=>[...this._frames.values()].flatMap(f=>[f._calendar,f._control,f._notifications,f._media,f._power,f._start,f._systemMenu,f._globalMenu,f._spotlight].filter(Boolean));
        this._unregisterPanelAccess=registerFramePanelAccess(()=>panels().some(p=>p._open),()=>panels().forEach(p=>{if(p._open)p.close(true);}));

        this._connect(Main.layoutManager,'monitors-changed',()=>this._rebuild());
        this._connect(global.display,'in-fullscreen-changed',()=>this._syncVisibility());
        this._connect(Main.sessionMode,'updated',()=>this._syncVisibility());
        // Notification separation must be live before the native date menu is hidden.
        for(const signal of ['child-added','child-removed']){
            try{this._connect(Main.panel._rightBox,signal,()=>this._syncClock());}catch(_){}
            try{this._connect(Main.panel._leftBox,signal,()=>this._syncKiwi());}catch(_){}
        }
        try{this._connect(Main.panel.statusArea.quickSettings.menu,'open-state-changed',()=>this._syncClock());}catch(_){}
        this._connect(Main.overview,'showing',()=>{this._overview=true;Main.panel?.statusArea?.quickSettings?.menu?.close();this._syncVisibility();});
        this._connect(Main.overview,'hidden',()=>{this._overview=false;this._syncVisibility();});
        this._connect(this._settings,'changed::color-scheme',()=>this._refreshColor());
        this._connect(this._sticky,'changed::stickykeys-enable',()=>this._publish());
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
    toggleSpotlight(){
        if(Main.sessionMode.isLocked||Main.sessionMode.isGreeter||!Main.sessionMode.hasWindows)return;
        const frame=[...this._frames.values()].find(f=>f._root.visible&&f._monitor.index===Main.layoutManager.primaryMonitor?.index)
            ??[...this._frames.values()].find(f=>f._root.visible);
        if(!frame?.toggleSpotlight())Main.overview.show();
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
    _syncClock(){
        const ready=[...this._frames.values()].some(f=>f._calendar&&f._root.visible);
        const notifications=Main.panel?.statusArea?.['elvora-notifications'];
        try{
            const date=Main.panel?.statusArea?.dateMenu;
            const visible=[...this._frames.values()].filter(f=>f._root.visible);
            const replacement=visible.some(f=>f._notifications);
            const quick=Main.panel?.statusArea?.quickSettings;
            const complete=visible.some(f=>f._control&&f._start&&f._systemMenu);
            this._panelLease.sync(complete&&!quick?.menu?.isOpen?Main.layoutManager.panelBox??null:null);
            this._quickLease.sync(visible.some(f=>f._control)&&!quick?.menu?.isOpen?quick?.container??null:null);
            this._notificationLease.sync(replacement?notifications?.container??null:null);
            const candidate=ready&&(replacement||notifications?.container?.get_parent())?date?.container??null:null;
            if(candidate?.visible)date.menu?.close();
            this._clockLease.sync(candidate);
        }
        catch(error){console.warn('[Elvora Calendar] Native clock retained: '+error.message);}
    }
    _syncKiwi(){
        try{
            const ready=[...this._frames.values()].some(f=>f._systemMenu?.visible);
            const kiwi=Main.panel?.statusArea?.KiwiMenuButton;
            const candidate=ready?kiwi?.container??null:null;
            if(candidate?.visible&&kiwi.menu?.isOpen)kiwi.menu.close();
            this._kiwiLease.sync(candidate);
        }catch(error){this._kiwiLease.release();console.warn('[Elvora System Menu] Kiwi retained: '+error.message);}
    }
    _publish(){
        this._syncClock();this._syncKiwi();
        const ready=[...this._frames.values()].some(f=>f._start&&f._root.visible);
        if(ready&&!this._sticky.get_boolean('stickykeys-enable'))this._superLease.acquire();else this._superLease.release();
        publishFrameLanes([...this._frames.values()].filter(f=>f._reservation?.active).map(f=>{
            const m=f._monitor,i=f._geometry.inner;
            return {index:m.index,x:m.x,y:m.y,width:m.width,height:m.height,left:i.x,top:i.y,innerHeight:i.height,radius:f._geometry.radius,workspaceReserved:f._workspaces?.layout.reserved??0,calendarReserved:f._calendar?.layout.reserved??0,controlReserved:f._control?.layout.reserved??0,notificationReserved:f._notifications?.layout.reserved??0,startReady:Boolean(f._start)};
        }));
    }
    _refreshColor(){
        const to=this._readColor();
        for(const [key,frame] of this._frames){
            try{frame.setColor(to);}
            catch(error){this._drop(key,error);}
        }
        this._publish();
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
                    if(this._frames.get(entry.key)===failed){this._drop(entry.key,error);this._publish();}
                },()=>{this._panelLease.release();this._quickLease.release();}));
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
        this._publish();
    }
    stop(){
        this._started=false;
        this._unregisterPanelAccess?.();this._unregisterPanelAccess=null;
        this._superLease.release();
        this._panelLease.release();this._clockLease.release();this._quickLease.release();this._notificationLease.release();this._kiwiLease.release();
        for(const [object,id] of this._signals.splice(0)){
            try{object.disconnect(id);}catch(error){console.warn('[Elvora Frame] Signal cleanup: '+error.message);}
        }
        this._watch?.cancel();this._watch=null;
        for(const key of this._frames.keys())this._drop(key);
        this._publish();
    }
}
