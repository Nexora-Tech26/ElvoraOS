export const kinds=['clock','date','system','battery','disk','network','uptime','weather','music','note','photo','apps'];
export function arrange(keys,saved,cols,rows,first=null){
 const result={},used=new Set();
 const order=[...new Set(keys)].filter(k=>kinds.includes(k));
 order.sort((a,b)=>Number(b===first)-Number(a===first)||Number(Number.isInteger(saved[b]?.x))-Number(Number.isInteger(saved[a]?.x)));
 for(const k of order){
  const pos=saved[k]??{},size=['1x1','2x1','2x2'].includes(pos.size)?pos.size:'1x1';
  const [w,h]=size.split('x').map(Number);
  const cells=[];
  for(let y=0;y<=rows-h;y++)for(let x=0;x<=cols-w;x++)cells.push({x,y});
  if(Number.isInteger(pos.x)&&Number.isInteger(pos.y)){
   const distance=c=>(c.x-pos.x)**2+(c.y-pos.y)**2;
   cells.sort((a,b)=>distance(a)-distance(b));
  }
  for(const {x,y} of cells){
   const ids=Array.from({length:w*h},(_,i)=>(y+Math.floor(i/w))*cols+x+i%w);
   if(ids.some(id=>used.has(id)))continue;
   ids.forEach(id=>used.add(id));result[k]={x,y,size,w,h};break;
  }
 }
 return result;
}
