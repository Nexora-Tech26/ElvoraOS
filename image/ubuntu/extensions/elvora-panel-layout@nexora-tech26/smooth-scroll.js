import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import St from 'gi://St';

// Interpolate discrete wheel deltas. Native precision-touchpad scrolling stays
// native; no wheel-handler intercepts a smooth gesture or keyboard scrolling.
export function smoothScroll(scroll,horizontal=false){
    let target=null,last=0;
    scroll.connect('scroll-event',(_actor,event)=>{
        const direction=event.get_scroll_direction();
        const adjustment=horizontal?scroll.hadjustment:scroll.vadjustment;
        if(!adjustment)return Clutter.EVENT_PROPAGATE;
        if(direction===Clutter.ScrollDirection.SMOOTH){
            adjustment.remove_transition?.('value');target=null;return Clutter.EVENT_PROPAGATE;
        }
        const backward=direction===Clutter.ScrollDirection.UP||direction===Clutter.ScrollDirection.LEFT;
        const forward=direction===Clutter.ScrollDirection.DOWN||direction===Clutter.ScrollDirection.RIGHT;
        if(!backward&&!forward)return Clutter.EVENT_PROPAGATE;
        const max=Math.max(adjustment.lower,adjustment.upper-adjustment.page_size);
        if(max<=adjustment.lower)return Clutter.EVENT_PROPAGATE;
        const now=GLib.get_monotonic_time();
        const origin=target!==null&&now-last<180000?target:adjustment.value;
        const amount=Math.max(24,Math.min(96,adjustment.step_increment||48));
        target=Math.max(adjustment.lower,Math.min(max,origin+(backward?-amount:amount)));last=now;
        if(!St.Settings.get().enable_animations||typeof adjustment.ease!=='function')adjustment.value=target;
        else adjustment.ease(target,{duration:170,mode:Clutter.AnimationMode.EASE_OUT_CUBIC});
        return Clutter.EVENT_STOP;
    });
}
