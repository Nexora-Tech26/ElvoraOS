import St from 'gi://St';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {glassSettings} from './glass-style.js';

export class DesktopWidgets {
    constructor(){
        this.settings=glassSettings();if(!this.settings)return;
        this.signals=[[this.settings,this.settings.connect('changed::desktop-widgets',()=>this.rebuild())],
            [Main.layoutManager,Main.layoutManager.connect('monitors-changed',()=>this.rebuild())],
            [Main.sessionMode,Main.sessionMode.connect('updated',()=>this.sync())],
            [Main.overview,Main.overview.connect('showing',()=>this.sync(true))],
            [Main.overview,Main.overview.connect('hidden',()=>this.sync())]];
        this.rebuild();
        this.timer=GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT,10,()=>{this.refresh();return GLib.SOURCE_CONTINUE;});
    }
    rebuild(){
        this.root?.destroy();this.root=null;this.labels=new Map();
        const choices=this.settings.get_strv('desktop-widgets').filter(x=>['clock','date','system'].includes(x));
        const group=Main.layoutManager._backgroundGroup, monitor=Main.layoutManager.primaryMonitor;
        if(!choices.length||!monitor||group?.get_parent()!==global.window_group)return;
        this.root=new St.BoxLayout({orientation:1,reactive:false,style_class:'elvora-desktop-widgets'});
        this.root.set_position(monitor.x+96,monitor.y+78);
        global.window_group.insert_child_above(this.root,group);
        for(const kind of new Set(choices)){
            const label=new St.Label({style_class:'elvora-widget-base elvora-widget-'+kind,reactive:false});
            this.root.add_child(label);this.labels.set(kind,label);
        }
        this.refresh();this.sync();
    }
    refresh(){
        const now=GLib.DateTime.new_now_local();
        this.labels?.get('clock')?.set_text(now.format('%H:%M'));
        this.labels?.get('date')?.set_text(now.format('%A\n%d %B'));
        try{
            const [ok,data]=GLib.file_get_contents('/proc/loadavg');
            if(ok)this.labels?.get('system')?.set_text('System load  '+new TextDecoder().decode(data).split(' ')[0]);
        }catch(_){}
    }
    sync(hide=false){if(this.root)this.root.visible=!hide&&!Main.sessionMode.isLocked&&!Main.sessionMode.isGreeter&&!Main.overview.visible;}
    destroy(){if(this.timer)GLib.source_remove(this.timer);for(const [obj,id] of this.signals??[])obj.disconnect(id);this.root?.destroy();}
}
