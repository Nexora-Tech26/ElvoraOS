import St from 'gi://St';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
export default class LockScreen extends Extension {
    enable(){
        this._signal=Main.sessionMode.connect('updated',()=>this.sync());
        this.sync();
    }
    sync(){
        if(!Main.sessionMode.isLocked||Main.sessionMode.isGreeter){this.clear();return;}
        if(!this._timer){
            this._timer=GLib.timeout_add(GLib.PRIORITY_DEFAULT,500,()=>{this.decorate();return GLib.SOURCE_CONTINUE;});
        }
        this.decorate();
    }
    decorate(){
        const clock=Main.screenShield?._dialog?._clock;
        if(!clock?.add_child||clock===this._clock)return;
        this._widget?.destroy();this._clock=clock;
        this._widget=new St.Label({reactive:false,style_class:'elvora-lock-widget',text:'ElvoraOS  ·  '+GLib.DateTime.new_now_local().format('%A, %d %B')});
        clock.add_child(this._widget);
    }
    clear(){if(this._timer)GLib.source_remove(this._timer);this._timer=0;this._widget?.destroy();this._widget=null;this._clock=null;}
    disable(){if(this._signal)Main.sessionMode.disconnect(this._signal);this.clear();}
}
