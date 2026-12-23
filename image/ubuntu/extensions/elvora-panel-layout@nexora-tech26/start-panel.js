import {smoothScroll} from './smooth-scroll.js';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {ensureActorVisibleInScrollView} from 'resource:///org/gnome/shell/misc/animationUtils.js';
import {AttachedPanel} from './attached-panel.js';
import {StartBackend} from './start-backend.js';
import {startLayout,startButtonPosition,startGrid,spotlightLayout} from './start-layout.mjs';
import {parseColor} from './motion.mjs';

export class StartPanel {
    constructor(root,geometry,color,onFailure,onOpen=()=>{},searchOnly=false){
        this._searchOnly=searchOnly;
        this.layout=searchOnly?spotlightLayout(geometry):startLayout(geometry);if(!this.layout)throw new Error('Start does not fit');
        this._root=root;this._onOpen=onOpen;this._generation=0;this._rows=[];this._grid=startGrid(this.layout.content.width);
        try{
            const b=this.layout.button;
            this._button=new St.Button({style_class:'elvora-start-trigger',can_focus:true,accessible_name:'Elvora Start'});
            this._button.set_child(new St.Icon({icon_name:'elvora-menu-symbolic',icon_size:22}));
            this._button.set_position(b.x,b.y);this._button.set_size(b.width,b.height);root.add_child(this._button);
            if(searchOnly)this._button.hide();
            this._button.connect('clicked',()=>this.toggle());
            this._panel=new AttachedPanel(root,geometry,color,onFailure,p=>{
                const pos=this._searchOnly?this.layout.button:startButtonPosition(this.layout,p);
                this._button.set_position(pos.x,pos.y);
                this._root.set_child_above_sibling(this._button,null);
                if(this._content){
                    this._content.visible=Boolean(this._open&&p>=.88);
                    this._content.opacity=Math.round(255*Math.max(0,Math.min(1,(p-.88)/.12)));
                    if(this._content.visible&&this._focusOnReveal){this._focusOnReveal=false;this._entry.clutter_text.grab_key_focus();}
                }
            });
            this._build();this.setColor(color);
            this._panel.prime(this.layout.spec);
            root.set_child_above_sibling(this._button,null);
        }catch(e){this.destroy();throw e;}
    }
    toggle(){
        try{if(this._open)this.close();else this.open();}
        catch(e){this.close(true);console.warn('[Elvora Start] Native fallback: '+e.message);Main.overview.showApps();}
    }
    _build(){
        const c=this.layout.content;
        this._content=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-start-content',reactive:true,visible:false,clip_to_allocation:true});
        this._content.set_position(c.x,c.y);this._content.set_size(c.width,c.height);this._root.add_child(this._content);
        this._entry=new St.Entry({hint_text:'Search apps, settings and files…',style_class:'elvora-start-search',can_focus:true,x_expand:true});
        this._entry.set_primary_icon(new St.Icon({icon_name:'system-search-symbolic',icon_size:20}));
        this._entry.clutter_text.connect('text-changed',()=>{if(this._open)this._queueSearch();});
        this._entry.clutter_text.connect('activate',()=>this._rows[0]?._elvoraActivate());
        const top=new St.BoxLayout({style_class:'elvora-start-row'});
        top.add_child(this._entry);this._content.add_child(top);
        this._tabs=[];this._tab='Apps';
        if(!this._searchOnly){
            this._strip=new St.BoxLayout({style_class:'elvora-start-tabs'});
            this._content.add_child(this._strip);
            for(const title of ['Apps','Favorites','Folders','Settings']){
                const tab=new St.Button({label:title,style_class:'elvora-start-tab',x_expand:true,can_focus:true,accessible_name:title});
                tab.checked=title===this._tab;
                tab.connect('clicked',()=>{
                    this._tab=title;
                    for(const button of this._tabs)button.checked=button===tab;
                    this._queueSearch();
                });
                this._strip.add_child(tab);this._tabs.push(tab);
            }
        }
        this._scroll=new St.ScrollView({x_expand:true,y_expand:true});smoothScroll(this._scroll);this._content.add_child(this._scroll);
        this._list=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-start-list'});this._scroll.set_child(this._list);
        this._content.connect('key-press-event',(_actor,event)=>{
            const key=event.get_key_symbol();
            if(![Clutter.KEY_Up,Clutter.KEY_Down,Clutter.KEY_Left,Clutter.KEY_Right,Clutter.KEY_Tab,Clutter.KEY_ISO_Left_Tab].includes(key))return Clutter.EVENT_PROPAGATE;
            const focus=global.stage.get_key_focus(),rows=[this._entry.clutter_text,...(this._strip?.visible?this._tabs:[]),...this._rows,...(this._searchOnly?[]:[this._button])];
            const index=rows.indexOf(focus);
            if((key===Clutter.KEY_Left||key===Clutter.KEY_Right)&&!focus?._elvoraGrid)return Clutter.EVENT_PROPAGATE;
            const back=key===Clutter.KEY_Up||key===Clutter.KEY_ISO_Left_Tab||(key===Clutter.KEY_Tab&&Boolean(event.get_state()&Clutter.ModifierType.SHIFT_MASK));
            const stride=focus?._elvoraGrid&&(key===Clutter.KEY_Up||key===Clutter.KEY_Down)?this._grid.columns:1;
            const direction=back||key===Clutter.KEY_Left?-1:1;
            const chosen=rows[(index<0?0:(index+direction*stride+rows.length*2)%rows.length)];
            chosen?.grab_key_focus();
            if(chosen&&this._list.contains(chosen))ensureActorVisibleInScrollView(this._scroll,chosen);
            return Clutter.EVENT_STOP;
        });
    }
    _label(parent,text,style){const label=new St.Label({text,style_class:style,x_expand:true});label.clutter_text.ellipsize=Pango.EllipsizeMode.END;parent.add_child(label);return label;}
    _group(title,items){
        if(!items.length)return;
        this._label(this._list,title,'elvora-start-group');
        const grid=(title==='Apps'||title==='Favorites')&&!this._searchOnly;
        let parent=this._list;
        for(const [index,item] of items.entries()){
            if(grid&&index%this._grid.columns===0){
                parent=new St.BoxLayout({style_class:'elvora-start-grid-row'});this._list.add_child(parent);
            }
            const b=new St.Button({style_class:grid?'elvora-start-result elvora-start-grid-tile':'elvora-start-result',can_focus:true,x_expand:!grid,accessible_name:item.name});
            if(grid){b.set_width(this._grid.tile);b.set_height(82);b._elvoraGrid=true;}
            const row=new St.BoxLayout({style_class:grid?'elvora-start-grid-icon':'elvora-start-row',orientation:grid?Clutter.Orientation.VERTICAL:Clutter.Orientation.HORIZONTAL,x_align:grid?Clutter.ActorAlign.CENTER:Clutter.ActorAlign.FILL,y_align:Clutter.ActorAlign.CENTER});
            const size=grid?35:28;
            try{row.add_child(item.createIcon?.(size)??new St.Icon({gicon:item.icon??null,icon_name:item.icon?null:item.iconName??'application-x-executable-symbolic',icon_size:size,x_align:Clutter.ActorAlign.CENTER}));}
            catch(_){row.add_child(new St.Icon({icon_name:'application-x-executable-symbolic',icon_size:size,x_align:Clutter.ActorAlign.CENTER}));}
            const labels=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,x_expand:true,y_align:Clutter.ActorAlign.CENTER});
            const titleLabel=this._label(labels,item.name,grid?'elvora-start-grid-label':'elvora-start-title');
            if(grid)titleLabel.set_width(this._grid.tile-14);
            else if(item.description)this._label(labels,item.description,'elvora-start-description');
            row.add_child(labels);b.set_child(row);
            b._elvoraActivate=()=>{this.close(true);try{item.activate();}catch(e){console.warn('[Elvora Start] Activation: '+e.message);}};
            b.connect('clicked',b._elvoraActivate);parent.add_child(b);this._rows.push(b);
        }
    }
    _cancelSearch(){
        this._generation++;
        if(this._debounce){GLib.source_remove(this._debounce);this._debounce=0;}
        this._cancel?.cancel();this._cancel=null;
    }
    _queueSearch(){
        this._cancelSearch();
        const generation=this._generation,query=this._entry.get_text().trim();
        this._rows=[];this._list.destroy_all_children();
        if(this._strip)this._strip.visible=!query;
        this._scroll.vadjustment.value=0;
        this._label(this._list,'Searching…','elvora-start-status');
        this._debounce=GLib.timeout_add(GLib.PRIORITY_DEFAULT,100,()=>{
            this._debounce=0;this._search(query,generation);return GLib.SOURCE_REMOVE;
        });
    }
    async _search(query,generation){
        if(!this._open||generation!==this._generation)return;
        const cancel=new Gio.Cancellable();this._cancel=cancel;
        try{
            if(this._searchOnly&&!query){
                this._rows=[];this._list.destroy_all_children();
                this._label(this._list,'Search apps, settings and local files','elvora-start-status');return;
            }
            if(!query){
                this._rows=[];this._list.destroy_all_children();
                const items=this._tab==='Favorites'?this._backend.favorites():this._tab==='Folders'?this._backend.folders():this._tab==='Settings'?this._backend.settings(''):this._backend.applications('');
                this._group(this._tab,items);
                if(!items.length)this._label(this._list,this._tab==='Favorites'?'No pinned apps':'Nothing available','elvora-start-status');
                return;
            }
            const applications=this._backend.applications(query),settings=this._backend.settings(query);
            this._rows=[];this._list.destroy_all_children();
            this._group('Apps',applications);this._group('Settings',settings);

            const progress=this._label(this._list,'Searching files…','elvora-start-status');
            const result=await this._backend.files(query,cancel);
            if(!this._open||generation!==this._generation||cancel.is_cancelled())return;
            progress.destroy();this._group('Files & folders',result.items);
            if(result.status)this._label(this._list,result.status,'elvora-start-status');
            else if(!this._rows.length)this._label(this._list,'No results','elvora-start-status');
        }catch(e){
            if(this._open&&generation===this._generation)this._label(this._list,'Search unavailable','elvora-start-status');
            console.warn('[Elvora Start] Search: '+e.message);
        }finally{if(this._cancel===cancel)this._cancel=null;}
    }
    open(){
        if(this._open)return;
        this._onOpen();this._backend=new StartBackend();this._open=true;this._focusOnReveal=true;
        this._entry.set_text('');
        if(!this._panel.show(this.layout.spec))throw new Error('Start surface unavailable');
        this._root.set_child_above_sibling(this._content,null);this._root.set_child_above_sibling(this._button,null);
        this._button.checked=true;
        this._queueSearch();
        this._capture=global.stage.connect('captured-event',(_stage,event)=>{
            const type=event.type();
            if(type===Clutter.EventType.KEY_PRESS&&event.get_key_symbol()===Clutter.KEY_Escape){
                this.close();return Clutter.EVENT_STOP;
            }
            if(type===Clutter.EventType.BUTTON_PRESS||type===Clutter.EventType.TOUCH_BEGIN){
                const target=global.stage.get_event_actor(event);
                if(!target||(!this._content.contains(target)&&!this._button.contains(target)&&target!==this._button&&target!==this._content))this.close();
            }
            return Clutter.EVENT_PROPAGATE;
        });
    }
    close(immediate=false){
        this._open=false;this._focusOnReveal=false;this._cancelSearch();this._backend=null;
        if(this._capture){global.stage.disconnect(this._capture);this._capture=0;}
        const focus=global.stage.get_key_focus();
        if(focus&&this._content?.contains(focus))global.stage.set_key_focus(null);
        if(this._content)this._content.visible=false;
        if(this._button)this._button.checked=false;
        this._list?.destroy_all_children();this._rows=[];
        if(immediate&&this._panel){
            this._panel.reset();this._panel.prime(this.layout.spec);
            const pos=this._searchOnly?this.layout.button:startButtonPosition(this.layout,0);
            this._button.set_position(pos.x,pos.y);this._root.set_child_above_sibling(this._button,null);
        }else this._panel?.close();
    }
    setColor(color){
        this._panel?.setColor(color);
        const rgb=parseColor(color).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        const ink=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?'#101010':'#FFFFFF';
        this._button?.set_style('color: '+ink+'; background-color: transparent;');this._content?.set_style('color: '+ink+';');
    }
    destroy(){this.close(true);this._panel?.destroy();this._content?.destroy();this._button?.destroy();}
}
