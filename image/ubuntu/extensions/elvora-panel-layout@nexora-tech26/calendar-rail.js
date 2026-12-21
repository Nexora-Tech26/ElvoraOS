import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GnomeDesktop from 'gi://GnomeDesktop';
import St from 'gi://St';
import Pango from 'gi://Pango';
import * as Calendar from 'resource:///org/gnome/shell/ui/calendar.js';
import {AttachedPanel} from './attached-panel.js';
import {calendarLayout,calendarSpec,localDayRange} from './calendar-layout.mjs';
import {parseColor} from './motion.mjs';

export class CalendarRail {
    constructor(parent,geometry,color,onFailure,onOpen=()=>{}){
        this.layout=calendarLayout(geometry);
        if(!this.layout)throw new Error('Calendar does not fit');
        this._parent=parent;this._onOpen=onOpen;this._color=color;this._signals=[];this._capture=0;
        this._button=null;this._content=null;this._source=null;this._panel=null;
        this._open=false;this._selected=new Date();
        try{
            const b=this.layout.button;
            this._button=new St.Button({style_class:'elvora-frame-clock',reactive:true,can_focus:true,track_hover:true,
                accessible_name:'Open calendar'});
            this._button.set_position(b.x,b.y);this._button.set_size(b.width,b.height);
            parent.add_child(this._button);
            this._clock=new GnomeDesktop.WallClock();
            this._connect(this._clock,'notify::clock',()=>this._updateClock());
            this._connect(this._clock,'notify::timezone',()=>{this._updateClock();if(this._source)this._calendar?.updateTimeZone();});
            this._connect(this._button,'clicked',()=>{try{if(this._open)this.close();else this.open();}catch(error){this.close(true);onFailure(error);}});
            this._panel=new AttachedPanel(parent,geometry,color,onFailure,p=>{
                if(this._content){
                    const visible=this._open&&p>=.84;
                    this._content.visible=visible;
                    if(visible)this._content.opacity=Math.round(255*Math.min(1,(p-.84)/.16));
                }
            });
            this._createContent();
            this._updateClock();this.setColor(color);
        }catch(error){this.destroy();throw error;}
    }
    _connect(obj,signal,fn){this._signals.push([obj,obj.connect(signal,fn)]);}
    _updateClock(){
        const now=GLib.DateTime.new_now_local();
        this._button.label=now.format('%H:%M')+'\n'+now.format('%d %b');
        this._button.accessible_name='Calendar, '+now.format('%A, %d %B, %H:%M');
    }
    _createContent(){
        const b=this.layout.content;
        this._content=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-frame-calendar',reactive:true,clip_to_allocation:true,visible:false});
        this._content.set_position(b.x,b.y);this._content.set_size(b.width,b.height);
        this._content.add_child(new St.Label({text:'Calendar',style_class:'elvora-frame-calendar-title'}));
        this._calendar=new Calendar.Calendar();
        this._content.add_child(this._calendar);
        this._events=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-frame-events'});
        this._content.add_child(this._events);
        this._connect(this._calendar,'selected-date-changed',(_calendar,date)=>{
            this._selected=new Date(date.to_unix()*1000);this._renderEvents();
        });
        this._parent.add_child(this._content);
    }
    _ensureSource(){
        if(this._source)return;
        // Real GNOME Shell calendar-server integration; no synthetic events.
        this._source=new Calendar.DBusEventSource();
        for(const signal of ['changed','notify::has-calendars','notify::is-loading'])
            this._connect(this._source,signal,()=>this._renderEvents());
        this._calendar.setEventSource(this._source);
    }
    _renderEvents(){
        if(!this._open||!this._source)return;
        this._events.destroy_all_children();
        const title=new St.Label({text:this._selected.toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'}),style_class:'elvora-frame-event-heading'});
        this._events.add_child(title);
        const {begin,end}=localDayRange(this._selected);
        const events=this._source.getEvents(begin,end);
        if(!events.length){
            this._events.add_child(new St.Label({text:this._source.isLoading?'Loading events…':this._source.hasCalendars?'No events':'No connected calendars'}));
            return;
        }
        // Keep bounded content on smaller monitors; use the full Calendar
        // application for the rest. Plain text, never event markup.
        const limit=this.layout.content.height>=420?3:1;
        for(const event of events.slice(0,limit)){
            const label=new St.Label({text:(event.date instanceof Date?event.date.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'})+'  ':'')+String(event.summary||'Event')});
            label.clutter_text.ellipsize=Pango.EllipsizeMode.END;
            this._events.add_child(label);
        }
        if(events.length>limit)this._events.add_child(new St.Label({text:'+'+(events.length-limit)+' more events'}));
    }
    open(){
        if(this._open)return;
        this._onOpen();this._ensureSource();this._open=true;
        this._selected=new Date();this._calendar.setDate(this._selected);
        this._renderEvents();
        if(!this._panel.show(calendarSpec)){this.close(true);throw new Error('Calendar panel unavailable');}
        this._parent.set_child_above_sibling(this._content,null);
        this._capture=global.stage.connect('captured-event',(_stage,event)=>{
            const type=event.type();
            if(type===Clutter.EventType.KEY_PRESS&&event.get_key_symbol()===Clutter.KEY_Escape){
                this.close();return Clutter.EVENT_STOP;
            }
            if(type===Clutter.EventType.BUTTON_PRESS){
                const actor=global.stage.get_event_actor(event);
                if(!actor||(actor!==this._button&&!this._button.contains(actor)&&!this._content.contains(actor)))this.close();
            }
            return Clutter.EVENT_PROPAGATE;
        });
    }
    close(immediate=false){
        this._open=false;
        if(this._capture){global.stage.disconnect(this._capture);this._capture=0;}
        if(this._content)this._content.visible=false;
        if(immediate)this._panel?.reset();else this._panel?.close();
    }
    setColor(color){
        this._color=color;this._panel?.setColor(color);
        const rgb=parseColor(color).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        const ink=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?'#101010':'#FFFFFF';
        if(ink!==this._ink){this._ink=ink;this._button?.set_style('color: '+ink+';');this._content?.set_style('color: '+ink+';');}
    }
    destroy(){
        this.close(true);
        for(const [obj,id] of this._signals.splice(0)){try{obj.disconnect(id);}catch(_){}}
        this._panel?.destroy();this._panel=null;
        this._content?.destroy();this._content=null;
        this._button?.destroy();this._button=null;
        this._source?.destroy();this._source=null;this._clock=null;
    }
}
