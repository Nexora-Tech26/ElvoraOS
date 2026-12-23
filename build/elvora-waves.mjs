import {writeFileSync} from 'node:fs';
for(const dark of [true,false]){
 const palette=dark?['#191326','#372544','#795796','#bd98dc','#30223e','#22172e']:['#ebe3fa','#d3c3ed','#b5a1dd','#fff8ff','#e4d8f6','#b6a4d3'];
 const gradient=(id,colors)=>'<linearGradient id="'+id+'" x1="0" y1="0" x2=".28" y2="1">'+colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+palette[c]+'"/>').join('')+'</linearGradient>';
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="3840" height="2160" viewBox="0 0 1600 900"><defs>'+gradient('sky',[0,1,2])+gradient('silk',[3,2,1,4,5])+gradient('fold',[2,1,4,5])+'</defs><rect width="1600" height="900" fill="url(#sky)"/>';
 for(let i=0;i<7;i++){
  const y=390+i*90;
  svg+='<path d="M-200 '+y+' C420 '+(y+280-i*45)+' 620 '+(y-560+i*28)+' 1050 '+(y-340)+' S1600 '+(y-650+i*36)+' 1900 '+(y-490)+' V1300 H-200Z" fill="url(#'+(i%3===1?'silk':'fold')+')" opacity="'+(.43+i*.08)+'"/>';
 }
 writeFileSync(process.argv[2]+'/waves-'+(dark?'dark':'light')+'.svg',svg+'</svg>');
}
