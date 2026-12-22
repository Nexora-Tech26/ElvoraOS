// Shared in-process capability registry. No settings or global Shell mutations.
// Only successfully reserved frames advertise a dock lane.
let entries=[], signature='';
const subscribers=new Set();
export function publishFrameLanes(lanes){
    const next=lanes.map(l=>Object.freeze({...l}));
    const key=JSON.stringify(next);
    if(key===signature)return;
    entries=next;signature=key;
    for(const fn of [...subscribers]){try{fn();}catch(error){console.warn('[Elvora Frame] Lane subscriber: '+error.message);}}
}
export function frameLane(monitor){
    return entries.find(e=>e.index===monitor?.index&&e.x===monitor.x&&e.y===monitor.y&&
        e.width===monitor.width&&e.height===monitor.height)??null;
}
export function subscribeFrameLanes(fn){subscribers.add(fn);return ()=>subscribers.delete(fn);}

// Single shared transient-surface owner. Hover previews may not cover an
// already open frame panel; explicit keyboard activation can close it.
const panelReaders=new Set(),previewClosers=new Set();
export function registerFramePanelAccess(isOpen,close){
    const record={isOpen,close};panelReaders.add(record);return ()=>panelReaders.delete(record);
}
export function framePanelOpen(){return [...panelReaders].some(record=>record.isOpen());}
export function closeFramePanels(){for(const record of [...panelReaders])record.close();}
export function registerPreviewCloser(close){previewClosers.add(close);return ()=>previewClosers.delete(close);}
export function closeTaskbarPreviews(){for(const close of [...previewClosers])close();}
