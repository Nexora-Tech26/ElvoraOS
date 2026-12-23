import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import GioUnix from 'gi://GioUnix';
import Shell from 'gi://Shell';
import * as RemoteSearch from 'resource:///org/gnome/shell/ui/remoteSearch.js';
import {rankItems,SETTINGS_PANELS} from './start-layout.mjs';

export class StartBackend {
    constructor(){
        this._apps=Shell.AppSystem.get_default();
        this._searchSettings=Gio.Settings.new('org.gnome.desktop.search-providers');
        try{this._provider=RemoteSearch.loadRemoteSearchProviders(this._searchSettings).find(p=>p.appInfo.get_id()==='org.gnome.Nautilus.desktop');}
        catch(_){this._provider=null;}
    }
    _application(id){
        const app=this._apps.lookup_app(id);
        if(app)return {activate:()=>app.activate(),createIcon:size=>app.create_icon_texture(size)};
        let info;try{info=GioUnix.DesktopAppInfo.new(id);}catch(_){return null;}
        if(!info)return null;
        return {activate:()=>info.launch([],global.create_app_launch_context(0,-1)),icon:info.get_icon()};
    }
    applications(query){
        const items=[];
        for(const info of this._apps.get_installed()){
            if(!info.should_show())continue;
            const id=info.get_id(),name=info.get_name();
            if(!id||!name)continue;
            const app=this._application(id);
            if(!app)continue;
            items.push({...app,id,name,keywords:[info.get_description(),...(info.get_keywords?.()??[])].join(' ')});
        }
        // Empty query exposes the complete installed app list, sorted by name.
        return rankItems(items,query,query.trim()?16:items.length);
    }
    favorites(){
        const apps=new Map(this.applications('').map(item=>[item.id,item]));
        return Gio.Settings.new('org.gnome.shell').get_strv('favorite-apps').map(id=>apps.get(id)).filter(Boolean);
    }
    folders(){
        const dirs=[['Home',GLib.get_home_dir(),'user-home-symbolic']];
        for(const [name,key,icon] of [['Documents','DOCUMENTS','documents'],['Downloads','DOWNLOAD','download'],['Pictures','PICTURES','pictures'],['Music','MUSIC','music'],['Videos','VIDEOS','videos']]){
            const path=GLib.get_user_special_dir(GLib.UserDirectory['DIRECTORY_'+key]);
            if(path&&path!==dirs[0][1])dirs.push([name,path,'folder-'+icon+'-symbolic']);
        }
        return dirs.map(([name,path,iconName])=>({name,iconName,activate:()=>Gio.AppInfo.launch_default_for_uri(Gio.File.new_for_path(path).get_uri(),global.create_app_launch_context(0,-1))}));
    }
    settings(query){
        const items=[];
        for(const [name,id,keywords] of SETTINGS_PANELS){
            const app=this._application(id);
            if(app)items.push({...app,id,name,keywords});
        }
        return rankItems(items,query,query.trim()?8:items.length);
    }
    async files(query,cancellable){
        const terms=query.trim().split(/\s+/).filter(Boolean).slice(0,12);
        if(!terms.length)return {items:[],status:''};
        try{
            // GNOME's loader honors user-disabled providers. Only Files
            // receives the query; no external/web provider is queried.
            const provider=this._provider;
            const disabled=this._searchSettings.get_boolean('disable-external')||
                this._searchSettings.get_strv('disabled').includes('org.gnome.Nautilus.desktop');
            if(!provider||disabled)return {items:[],status:'File search unavailable or disabled'};
            if(cancellable.is_cancelled())return {items:[],status:''};
            // Use the native proxy directly to distinguish an actual service
            // error from an empty result (the convenience wrapper hides errors).
            const [ids]=await provider.proxy.GetInitialResultSetAsync(terms,cancellable);
            const chosen=ids.filter(id=>typeof id==='string'&&id.startsWith('file://')&&Gio.File.new_for_uri(id).is_native()).slice(0,10);
            if(!chosen.length||cancellable.is_cancelled())return {items:[],status:''};
            const [metas]=await provider.proxy.GetResultMetasAsync(chosen,cancellable);
            const allowed=new Set(chosen);
            const items=metas.map(m=>{
                const id=m.id?.deepUnpack(),name=m.name?.deepUnpack();
                if(!allowed.has(id)||typeof name!=='string')return null;
                return {id,name,description:m.description?.deepUnpack()??'',iconName:'folder-documents-symbolic',
                    activate:()=>provider.activateResult(id,terms)};
            }).filter(Boolean);
            return {items,status:''};
        }catch(e){
            if(cancellable.is_cancelled())return {items:[],status:''};
            console.warn('[Elvora Start] Files search: '+e.message);
            return {items:[],status:'File search unavailable'};
        }
    }
}
