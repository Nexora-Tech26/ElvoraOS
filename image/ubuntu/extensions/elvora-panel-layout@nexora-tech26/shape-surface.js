import St from 'gi://St';
import {ActorMotion} from './motion-driver.js';
import {weightedContour,drawContour,stateShape} from './shapes.mjs';
import {parseColor} from './motion.mjs';

// Noninteractive background surface: the parent button owns accessibility,
// keyboard and activation. Not inserted into the legacy desktop in Part 91.
export class ShapeSurface {
    constructor({component='iconButton',state='rest',color='#D6BDF7'}={}) {
        this.component=component;
        this.state=state;
        this._target=stateShape(component,state);
        this._weights={[this._target]:1};
        this._color=parseColor(color);
        this.actor=new St.DrawingArea({reactive:false,can_focus:false});
        this._motion=new ActorMotion(this.actor);
        this._repaint=this.actor.connect('repaint',()=>this._paint());
        this._destroy=this.actor.connect('destroy',()=>this._release());
    }
    setState(state){
        if(!this.actor)return;
        const to=stateShape(this.component,state);
        this.state=state;
        if(to===this._target)return;
        const from={...this._weights};
        this._target=to;
        this._motion.animate(0,1,t=>{
            const weights={};
            for(const [name,w] of Object.entries(from))if(w*(1-t)>1e-12)weights[name]=w*(1-t);
            if(t>0)weights[to]=(weights[to]??0)+t;
            this._weights=weights;
            this.actor?.queue_repaint();
        },'shape');
    }
    setColor(color){
        this._color=parseColor(color);
        this.actor?.queue_repaint();
    }
    _paint(){
        if(!this.actor)return;
        const [width,height]=this.actor.get_surface_size();
        if(width<=0||height<=0)return;
        const context=this.actor.get_context();
        try{
            drawContour(context,weightedContour(this._weights,width,height));
            context.setSourceRGBA(...this._color,1);
            context.fill();
        }finally{context.$dispose();}
    }
    _release(){
        if(!this.actor)return;
        this._motion.dispose();
        if(this._repaint)this.actor.disconnect(this._repaint);
        if(this._destroy)this.actor.disconnect(this._destroy);
        this._repaint=this._destroy=0;
        this.actor=null;
    }
    destroy(){
        const actor=this.actor;
        this._release();
        actor?.destroy();
    }
}
