import Gio from 'gi://Gio';
import Shell from 'gi://Shell';
import St from 'gi://St';

// Background blur lives in rectangular interiors, never across the aperture.
export function glassSettings(){
    try{return Gio.Settings.new('org.elvora.shell.appearance');}catch(_){return null;}
}
export function glassEnabled(settings){
    return Boolean(settings?.get_boolean('frosted-glass')&&!settings.get_boolean('lightweight-effects'));
}
export function glassOpacity(settings){
    return glassEnabled(settings)?settings.get_double('frame-opacity'):1;
}
export function blurRegion(root){
    const actor=new St.Widget({reactive:false,visible:false,clip_to_allocation:true});
    root.add_child(actor);
    try{actor.add_effect_with_name('elvora-glass',new Shell.BlurEffect({mode:Shell.BlurMode.BACKGROUND,radius:12,brightness:1}));}
    catch(_){actor.destroy();return null;}
    return actor;
}
export function placeBlur(actor,rect,enabled){
    if(!actor)return;
    const valid=enabled&&rect.width>0&&rect.height>0;
    actor.visible=Boolean(valid);
    if(valid){actor.set_position(rect.x,rect.y);actor.set_size(rect.width,rect.height);}
}
