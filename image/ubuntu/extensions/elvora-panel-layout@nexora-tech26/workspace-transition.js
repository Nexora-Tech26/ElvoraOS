import Clutter from 'gi://Clutter';
import St from 'gi://St';
import Cairo from 'cairo';
import {drawWorkspaceMask,expressiveShapes} from './part114-motion.mjs';
import {parseColor} from './motion.mjs';

// A noninteractive aperture above the native workspace animation. No window
// actors are reparented and no Mutter/gesture handlers are replaced.
export class WorkspaceTransition{
    constructor(root,geometry,color){
        this._root=root;this._color=color;this._geometry=geometry;
        const i=geometry.inner;
        this.actor=new St.DrawingArea({reactive:false,can_focus:false,visible:false});
        this.actor.set_position(i.x,i.y);this.actor.set_size(i.width,i.height);
        root.add_child(this.actor);root.set_child_below_sibling(this.actor,null);
        this.actor.connect('repaint',()=>this._paint());
        this._manager=global.workspace_manager;
        this._signal=this._manager.connect('active-workspace-changed',()=>this.play());
    }
    _paint(){
        if(!this.actor||!this.actor.visible)return;
        const cr=this.actor.get_context();
        try{
            const [w,h]=this.actor.get_surface_size();
            drawWorkspaceMask(cr,this._progress,this._shape,w,h);
            cr.setFillRule(Cairo.FillRule.EVEN_ODD);
            cr.setSourceRGBA(...parseColor(this._color),1);cr.fill();
        }catch(e){this.cancel();}finally{cr.$dispose();}
    }
    play(){
        this.cancel();
        if(!this._root.visible||!St.Settings.get().enable_animations)return;
        this._shape=expressiveShapes[Math.floor(Math.random()*expressiveShapes.length)];
        this._progress=0;this.actor.show();
        try{
            const timeline=Clutter.Timeline.new_for_actor(this.actor,480);
            this._timeline=timeline;
            timeline.connect('new-frame',(_t,elapsed)=>{
                if(this._timeline!==timeline)return;
                if(!St.Settings.get().enable_animations){this.cancel();return;}
                this._progress=Math.min(1,elapsed/480);this.actor.queue_repaint();
            });
            timeline.connect('completed',()=>{if(this._timeline===timeline)this.cancel();});
            timeline.start();
        }catch(e){this.cancel();}
    }
    setColor(color){this._color=color;}
    cancel(){
        const timeline=this._timeline;this._timeline=null;timeline?.stop();this.actor?.hide();
    }
    destroy(){this.cancel();if(this._signal)this._manager.disconnect(this._signal);this._signal=0;this.actor?.destroy();this.actor=null;}
}
