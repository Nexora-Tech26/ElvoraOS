import {glassEnabled,glassSettings,glassOpacity,blurRegion,placeBlur} from './glass-style.js';
import St from 'gi://St';
import {ActorMotion} from './motion-driver.js';
import {parseColor} from './motion.mjs';
import {attachmentLayout,traceAttachment} from './attachment.mjs';

// One reusable panel surface; no input is captured by the painted contour.
// Future Start/calendar/control-center providers own their content and actions.
export class AttachedPanel {
    constructor(root,frame,color,onFailure=()=>{},onProgress=()=>{}) {
        this._root=root;
        this._onFailure=onFailure;
        this._onProgress=onProgress;
        this._frame=frame;
        this._color=color;this._rgb=parseColor(color);
        this._area=null;
        this._motion=null;
        this._layout=null;
        this._progress=0;
        this._target=0;
        this._glass=typeof glassSettings==='function'?glassSettings():null;
        this._opacity=typeof glassOpacity==='function'?glassOpacity(this._glass):1;
        this._glassChanged=this._glass?.connect('changed',(_settings,key)=>{
            if(!['frame-opacity','frosted-glass','lightweight-effects'].includes(key))return;
            this._opacity=glassOpacity(this._glass);
            this._syncGlass();
            this._area?.queue_repaint();
        });
    }
    get open(){return this._target===1;}
    setColor(color){
        if(this._color===color)return;
        this._color=color;this._rgb=parseColor(color);
        if(this._area&&(this._target!==0||this._progress>0||this._layout?.restDepth))this._area?.queue_repaint();
    }
    prime(spec) {
        const layout=attachmentLayout(this._frame,spec);
        if(!layout)return false;
        // Reversal on the same attachment keeps the existing rendered surface.
        if(!this._layout||JSON.stringify(layout)!==JSON.stringify(this._layout)){
            this.reset();
            this._layout=layout;
            const b=layout.bounds;
            this._blur=typeof blurRegion==='function'?blurRegion(this._root):null;
            this._area=new St.DrawingArea({reactive:false,can_focus:false});
            this._area.set_position(b.x,b.y);
            this._area.set_size(b.width,b.height);
            this._area.connect('repaint',()=>{
                try{
                    const cr=this._area.get_context();
                    try{
                        cr.translate(-b.x,-b.y);
                        if(traceAttachment(cr,layout,this._progress)){
                            cr.setSourceRGBA(...this._rgb,this._opacity);
                            cr.fill();
                        }
                    }finally{cr.$dispose();}
                }catch(error){this._onFailure(error);}
            });
            this._root.add_child(this._area);
            this._motion=new ActorMotion(this._area);
        }
        if(layout.restDepth)this._area.queue_repaint();
        return true;
    }
    show(spec) {
        if(!this.prime(spec))return false;
        this._animate(1);
        return true;
    }
    close(){if(this._area)this._animate(0);}
    _animate(target){
        if(!this._area||target===this._target)return;
        this._target=target;
        // The contour can spring back. Keep the content fade monotonic on reveal.
        let revealed=0;
        const apply=value=>{
            this._progress=value;
            const t=Math.max(0,Math.min(1,(value-.88)/.12));
            revealed=target===1?Math.max(revealed,Math.round(255*t*t*(3-2*t))):0;
            this._onProgress(value,revealed);
            this._syncGlass();
            this._area?.queue_repaint();
        };
        const complete=()=>{
            if(this._target===0&&this._progress===0&&!this._layout?.restDepth)this._area?.hide();
        };
        if(target===1)this._area.show();
        if(!this._motion.retarget(target,apply,'panel',complete))
            this._motion.animate(this._progress,target,apply,'panel',complete);
    }
    _syncGlass(){
        if(!this._blur||!this._layout)return;
        // A rectangle inset on all sides avoids the concave join and rounded
        // corners; blur is shown only once the contour is fully open.
        const active=this._progress>=.99&&this._target===1&&glassEnabled(this._glass);
        if(this._blurActive===active)return;
        this._blurActive=active;
        const b=this._layout.bounds,pad=32;
        placeBlur(this._blur,{x:b.x+pad,y:b.y+pad,width:b.width-2*pad,height:b.height-2*pad},
            active);
    }
    reset(){
        this._blurActive=false;this._blur?.destroy();this._blur=null;
        this._motion?.dispose();
        this._motion=null;
        this._area?.destroy();
        this._area=null;
        this._layout=null;
        this._progress=this._target=0;
    }
    destroy(){if(this._glassChanged)this._glass?.disconnect(this._glassChanged);this.reset();this._root=null;}
}
