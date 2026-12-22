// Retain native Slider input, accessibility and keyboard semantics. Paint only.
import GObject from 'gi://GObject';
import GLib from 'gi://GLib';
import St from 'gi://St';
import Cairo from 'cairo';
import {Slider} from 'resource:///org/gnome/shell/ui/slider.js';
import {wavePoints,clamp01} from './part114-motion.mjs';
export const WaveSlider=GObject.registerClass(class WaveSlider extends Slider{
    _init(value=0){
        super._init(value);
        this._phase=0;this._waveTimer=0;
        this.connect('notify::value',()=>this._animateWave());
        this.connect('destroy',()=>{if(this._waveTimer)GLib.source_remove(this._waveTimer);this._waveTimer=0;});
    }
    _animateWave(){
        if(!St.Settings.get().enable_animations){this.queue_repaint();return;}
        this._waveUntil=GLib.get_monotonic_time()+350000;
        if(this._waveTimer)return;
        this._waveTimer=GLib.timeout_add(GLib.PRIORITY_DEFAULT,25,()=>{
            if(GLib.get_monotonic_time()>=this._waveUntil){this._waveTimer=0;return GLib.SOURCE_REMOVE;}
            this._phase+=.36;this.queue_repaint();return GLib.SOURCE_CONTINUE;
        });
    }
    vfunc_repaint(){
        try{
            const [w,h]=this.get_surface_size();if(w<24||h<12)return;
            const cr=this.get_context();
            try{
                const fg=this.get_theme_node().get_foreground_color();
                const rgba=[fg.red/255,fg.green/255,fg.blue/255];
                const x=10,y=h/2,span=w-20,value=clamp01(this.value),end=x+span*value;
                cr.setLineCap(Cairo.LineCap.ROUND);
                cr.setLineWidth(9);cr.setSourceRGBA(...rgba,.22);
                cr.moveTo(x,y);cr.lineTo(x+span,y);cr.stroke();
                cr.setLineWidth(5);cr.setSourceRGBA(...rgba,1);
                for(const [i,[px,py]] of wavePoints(span,value,this._phase).entries())i?cr.lineTo(x+px,y+py):cr.moveTo(x+px,y+py);
                cr.stroke();
                cr.setLineWidth(7);cr.moveTo(end,y-8);cr.lineTo(end,y+8);cr.stroke();
            }finally{cr.$dispose();}
        }catch(e){super.vfunc_repaint();}
    }
});
