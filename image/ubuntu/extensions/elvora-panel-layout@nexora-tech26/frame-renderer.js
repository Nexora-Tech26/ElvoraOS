import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {WorkAreaReservation} from './work-area-reservation.js';
import {AttachedPanel} from './attached-panel.js';
import {ActorMotion} from './motion-driver.js';
import {parseColor} from './motion.mjs';
import {frameGeometry,traceFrame,frameColor} from './frame.mjs';

// Primary-monitor frame with native work-area reservations. Full
// all-monitor ownership remains Part 96.
export class FrameRenderer {
    constructor() {
        this._signals=[];
        this._areas=[];
        this._root=null;
        this._motion=null;
        this._attached=null;
        this._reservation=null;
        this._preview=null;
        this._monitor=null;
        this._color=null;
        this._target=null;
        this._overview=false;
        this._settings=Gio.Settings.new('org.gnome.desktop.interface');
        this._dir=GLib.build_filenamev([GLib.get_user_state_dir(),'elvora','material-expressive']);
    }
    _connect(obj,signal,callback) {
        this._signals.push([obj,obj.connect(signal,callback)]);
    }
    start() {
        this._connect(Main.layoutManager,'monitors-changed',()=>this._rebuild());
        this._connect(global.display,'in-fullscreen-changed',()=>this._syncVisibility());
        this._connect(Main.sessionMode,'updated',()=>this._syncVisibility());
        this._connect(Main.overview,'showing',()=>{this._overview=true;this._syncVisibility();});
        this._connect(Main.overview,'hidden',()=>{this._overview=false;this._syncVisibility();});
        this._connect(this._settings,'changed::color-scheme',()=>this._refreshColor());
        try {
            if(GLib.mkdir_with_parents(this._dir,0o700)===0) {
                this._watch=Gio.File.new_for_path(this._dir).monitor_directory(Gio.FileMonitorFlags.WATCH_MOVES,null);
                this._connect(this._watch,'changed',(_watch,file,other)=>{
                    if(file?.get_basename()==='palette.json'||other?.get_basename()==='palette.json')
                        this._refreshColor();
                });
            }
        } catch(error) { console.warn('[Elvora Frame] Palette watcher: '+error.message); }
        this._overview=Main.overview.visible;
        this._rebuild();
    }
    _readColor() {
        const mode=this._settings.get_string('color-scheme')==='prefer-dark'?'dark':'light';
        let data;
        try {
            const [ok,bytes]=GLib.file_get_contents(GLib.build_filenamev([this._dir,'palette.json']));
            if(ok&&bytes.length<=32768)data=JSON.parse(new TextDecoder().decode(bytes));
        } catch(_) { /* validated default */ }
        return frameColor(data,mode);
    }
    _refreshColor() {
        if(!this._root)return;
        const to=this._readColor();
        if(to===this._target)return;
        this._target=to;
        const apply=value=>{
            this._color=value;
            for(const area of this._areas)area.queue_repaint();
            this._attached?.setColor(value);
            this._stylePreview();
        };
        if(!this._color)apply(to);
        else this._motion.color(this._color,to,apply);
    }
    _rebuild() {
        this._releaseRoot();
        try {
            const monitor=Main.layoutManager.primaryMonitor;
            const geometry=monitor&&frameGeometry(monitor.width,monitor.height);
            if(!geometry)return;
            this._monitor=monitor;
            const group=Main.layoutManager.uiGroup;
            if(global.window_group.get_parent()!==group)return;
            this._root=new Clutter.Actor({reactive:false,visible:false,layout_manager:new Clutter.FixedLayout()});
            this._root.set_position(monitor.x,monitor.y);
            this._root.set_size(geometry.width,geometry.height);
            // Directly above windows, below existing Shell chrome and dialogs.
            // Separate transparent actors register the native struts.
            group.insert_child_above(this._root,global.window_group);
            this._motion=new ActorMotion(this._root);
            this._color=this._target=this._readColor();
            for(const slice of geometry.slices){
                const area=new St.DrawingArea({reactive:false,can_focus:false});
                area.set_position(slice.x,slice.y);
                area.set_size(slice.width,slice.height);
                area.connect('repaint',()=>{
                    const cr=area.get_context();
                    try {
                        cr.translate(-slice.x,-slice.y);
                        traceFrame(cr,geometry);
                        cr.setSourceRGBA(...parseColor(this._color),1);
                        cr.fill();
                    }finally{cr.$dispose();}
                });
                this._root.add_child(area);
                this._areas.push(area);
            }
            this._attached=new AttachedPanel(this._root,geometry,this._color);
            this._reservation=new WorkAreaReservation(monitor,geometry);
            // A real native toggle demonstrates the contour before any system
            // control is migrated. Only this small button receives input.
            if(geometry.inner.x>=32){
                const size=Math.min(36,geometry.inner.x-8);
                this._preview=new St.Button({label:'⋯',accessible_name:'Preview attached panel',
                    reactive:true,can_focus:true,track_hover:true,toggle_mode:true,style_class:'elvora-frame-preview'});
                this._preview.set_position(Math.round((geometry.inner.x-size)/2),
                    Math.round(geometry.inner.y+(geometry.inner.height-size)/2));
                this._preview.set_size(size,size);
                this._preview.connect('clicked',()=>{
                    try{
                        if(this._attached.open)this._attached.close();
                        else if(!this._attached.show({edge:'left',anchor:'center',length:260,depth:200}))
                            this._preview.checked=false;
                    }catch(error){
                        this._attached.reset();
                        this._preview.checked=false;
                        console.warn('[Elvora Frame] Preview unavailable: '+error.message);
                    }
                });
                this._stylePreview();
                this._root.add_child(this._preview);
            }
            this._syncVisibility();
        }catch(error){
            this._releaseRoot();
            console.warn('[Elvora Frame] Native fallback: '+error.message);
        }
    }
    _stylePreview(){
        if(!this._preview||!this._color)return;
        const rgb=parseColor(this._color).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        const luminance=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
        this._preview.set_style('color: '+(luminance>.179?'#101010':'#FFFFFF')+';');
    }
    _syncVisibility() {
        if(!this._root)return;
        const mode=Main.sessionMode;
        const sessionActive=Boolean(mode.hasWindows&&!mode.isLocked&&!mode.isGreeter);
        try{
            // Preserve work area through fullscreen and overview; Mutter's
            // fullscreen windows ignore it. Avoid resizing background windows
            // each time the visible frame disappears.
            this._reservation.sync(sessionActive);
        }catch(error){
            this._releaseRoot();
            console.warn('[Elvora Frame] Reservation fallback: '+error.message);
            return;
        }
        this._root.visible=Boolean(sessionActive&&!this._overview&&
            !Main.overview.visible&&!this._monitor?.inFullscreen);
        if(!this._root.visible){
            this._attached?.reset();
            if(this._preview)this._preview.checked=false;
        }
    }
    _releaseRoot() {
        this._reservation?.destroy();
        this._reservation=null;
        this._attached?.destroy();
        this._attached=null;
        this._preview=null;
        this._motion?.dispose();
        this._motion=null;
        this._root?.destroy();
        this._root=null;
        this._areas=[];
        this._monitor=null;
        this._color=this._target=null;
    }
    stop() {
        for(const [object,id] of this._signals.splice(0))object.disconnect(id);
        this._watch?.cancel();
        this._watch=null;
        this._releaseRoot();
    }
}
