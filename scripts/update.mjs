import fs from "node:fs";
const K=process.env.YT_API_KEY;if(!K){console.error("YT_API_KEY missing");process.exit(1)}
const rd=(f,d)=>{try{return JSON.parse(fs.readFileSync(f,"utf8"))}catch{return d}};
const src=rd("data/sources.json",{}),old=rd("data/courses.json",{courses:[]}),oldX=rd("data/external.json",{courses:[]});
const prev=Object.fromEntries(old.courses.map(c=>[c.pl,c])),today=new Date().toISOString().slice(0,10);
const yt=async(p,q)=>{const r=await fetch(`https://www.googleapis.com/youtube/v3/${p}?`+new URLSearchParams({...q,key:K}));if(!r.ok)throw new Error(`${p} ${r.status} ${await r.text()}`);return r.json()};
async function vids(id){const o=[];let t;do{const j=await yt("playlistItems",{part:"snippet",playlistId:id,maxResults:50,...(t?{pageToken:t}:{})});for(const i of j.items){const s=i.snippet;if(s.title==="Private video"||s.title==="Deleted video")continue;o.push({v:s.resourceId.videoId,t:s.title})}t=j.nextPageToken}while(t);return o}
const found=new Map();
for(const p of src.playlists||[])found.set(p.pl,p);
for(const s of src.searches||[]){try{const j=await yt("search",{part:"snippet",type:"playlist",q:s.q,maxResults:"1"});const i=j.items?.[0];if(i&&!found.has(i.id.playlistId))found.set(i.id.playlistId,{...s,pl:i.id.playlistId})}catch(e){console.error(s.q,e.message)}}
for(const ch of src.channels||[]){try{const c=await yt("channels",{part:"id",forHandle:ch.handle});const cid=c.items?.[0]?.id;if(!cid)continue;let t;do{const j=await yt("playlists",{part:"snippet,contentDetails",channelId:cid,maxResults:50,...(t?{pageToken:t}:{})});for(const i of j.items){if(i.contentDetails.itemCount<(ch.min||5)||found.has(i.id))continue;found.set(i.id,{id:"y"+i.id.slice(-10),pl:i.id,t:i.snippet.title,by:ch.by,cat:ch.cat,lang:ch.lang||"—",lvl:ch.lvl||"مبتدئ"})}t=j.nextPageToken}while(t)}catch(e){console.error(ch.handle,e.message)}}
const courses=[];
for(const [pl,m] of found){const o=prev[pl];try{const v=await vids(pl);if(!v.length)throw new Error("empty");courses.push({id:m.id||"y"+pl.slice(-10),cat:m.cat,t:m.t,by:m.by,lang:m.lang||"—",lvl:m.lvl||"مبتدئ",pl,v,added:o?.added||(old.courses.length?today:"2000-01-01"),upd:o&&o.v.length!==v.length?today:(o?.upd||o?.added||"2000-01-01")})}catch(e){console.error(pl,e.message);if(o)courses.push(o)}}
fs.writeFileSync("data/courses.json",JSON.stringify({updated:today,courses}));
const ext=[...(src.manual||[])];
for(const q of src.coursera||[]){try{const r=await fetch("https://api.coursera.org/api/courses.v1?"+new URLSearchParams({q:"search",query:q,fields:"name,slug,photoUrl,primaryLanguages",limit:"25"}));if(r.ok)for(const e of(await r.json()).elements||[])ext.push({t:e.name,p:"Coursera",u:"https://www.coursera.org/learn/"+e.slug,i:e.photoUrl,l:(e.primaryLanguages||[])[0]||""})}catch(e){console.error("coursera",e.message)}}
if(process.env.UDEMY_ID&&process.env.UDEMY_SECRET)for(const q of src.udemy||[]){try{const r=await fetch("https://www.udemy.com/api-2.0/courses/?"+new URLSearchParams({search:q,price:"price-free",page_size:"50"}),{headers:{Authorization:"Basic "+Buffer.from(process.env.UDEMY_ID+":"+process.env.UDEMY_SECRET).toString("base64")}});if(r.ok)for(const e of(await r.json()).results||[])ext.push({t:e.title,p:"Udemy",u:"https://www.udemy.com"+e.url,i:e.image_480x270,l:""})}catch(e){console.error("udemy",e.message)}}
const seen=new Set(),out=ext.filter(x=>x.u&&!seen.has(x.u)&&seen.add(x.u));
fs.writeFileSync("data/external.json",JSON.stringify({updated:today,courses:out.length>(src.manual||[]).length?out:(oldX.courses.length?oldX.courses:out)}));
console.log("courses",courses.length,"external",out.length);
