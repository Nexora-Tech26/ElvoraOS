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

// A second paired wallpaper. Curves share coordinates so switching themes
// preserves the horizon and focal point even when GNOME crops the edges.
for (const mode of ['light','dark']) {
 const [sky,haze,mint,blue,base]=mode==='dark'
   ? ['#071621','#123849','#45b5aa','#246084','#06111f']
   : ['#d7eff8','#bfe6ed','#74cfc3','#8dbedb','#f4f9fe'];
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="3840" height="2160" viewBox="0 0 1600 900">
 <defs>
 <radialGradient id="sky" cx="68%" cy="40%" r="80%"><stop stop-color="${haze}"/><stop offset="1" stop-color="${sky}"/></radialGradient>
 <linearGradient id="veil" x2=".28" y2="1"><stop stop-color="${mint}"/><stop offset=".54" stop-color="${blue}"/><stop offset="1" stop-color="${base}"/></linearGradient>
 <linearGradient id="ridge" x2=".1" y2="1"><stop stop-color="${blue}"/><stop offset="1" stop-color="${base}"/></linearGradient>
 </defs>
 <rect width="1600" height="900" fill="url(#sky)"/>
 <circle cx="1080" cy="359" r="205" fill="${mint}" opacity=".28"/>
 <path fill="url(#veil)" opacity=".55" d="M-50 250 C480 115 620 820 1290 310 Q1470 158 1660 60 V960 H-50Z"/>
 <path fill="url(#veil)" d="M-50 590 C480 826 910 105 1650 411 V960 H-50Z"/>
 <path fill="url(#ridge)" d="M-50 485 C530 380 730 1010 1650 420 V960 H-50Z"/>
 <path fill="${base}" opacity=".64" d="M-50 805 Q380 518 935 738 T1650 570 V960 H-50Z"/>
 </svg>`;
 writeFileSync(process.argv[2]+'/lagoon-'+mode+'.svg',svg);
}
