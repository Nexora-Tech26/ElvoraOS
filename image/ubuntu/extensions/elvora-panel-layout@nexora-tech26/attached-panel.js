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
        this._color=color;
        this._area=null;
        this._motion=null;
        this._layout=null;
        this._progress=0;
        this._target=0;
    }
    get open(){return this._target===1;}
    setColor(color){
        this._color=color;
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
            this._area=new St.DrawingArea({reactive:false,can_focus:false});
            this._area.set_position(b.x,b.y);
            this._area.set_size(b.width,b.height);
            this._area.connect('repaint',()=>{
                try{
                    const cr=this._area.get_context();
                    try{
                        cr.translate(-b.x,-b.y);
                        if(traceAttachment(cr,layout,this._progress)){
                            cr.setSourceRGBA(...parseColor(this._color),1);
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
        const apply=value=>{
            this._progress=value;
            this._onProgress(value);
            this._area?.queue_repaint();
        };
        const complete=()=>{
            if(this._target===0&&this._progress===0&&!this._layout?.restDepth)this._area?.hide();
        };
        if(target===1)this._area.show();
        if(!this._motion.retarget(target,apply,'panel',complete))
            this._motion.animate(this._progress,target,apply,'panel',complete);
    }
    reset(){
        this._motion?.dispose();
        this._motion=null;
        this._area?.destroy();
        this._area=null;
        this._layout=null;
        this._progress=this._target=0;
    }
    destroy(){this.reset();this._root=null;}
}
