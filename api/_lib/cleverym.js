const bucket='cleverym-saves';
const maxBytes=1024*1024;
function reject(status){throw Object.assign(new Error('profile'),{status});}
function validProfile(profile){
  if(!profile||typeof profile!=='object'||Array.isArray(profile))return false;
  return Object.entries(profile).every(([key,value])=>{
    if(typeof value!=='string'||key.length>80)return false;
    if(/^grades\d{4}-\d\d-\d\d$/.test(key))
      return value.length%8===0 && !value.match(/[^a-zA-Z0-9]/) &&
        (value.match(/.{8}/g)||[]).every(x=>/^(?:[0-9a-bM-Z][0-7]|[c-zA-L][0-3])(01|04|08|12){3}$/.test(x));
    if(/^vocab\.\d{1,2}$/.test(key))return /^[012]{100}$/.test(value);
    return /^(?:stars|total|wins|seconds|language|daily\.(?:brain|english|zh|ja)|praiseOff|assistant|englishMode|scale|musicOff|readOff|mute|still|(?:cheers|conversation)\.\d|(?:runs|hits|best|level)\d{1,2}|(?:n|visit\.|topics\.|wordsDone\.|wordRoute\.|route\.|englishRoute\.|zhRoute\.|jaRoute\.|quest\.|study\.)?\d{4}-\d\d-\d\d(?:\.(?:\d{1,2}|size))?)$/.test(key)&&/^-?\d{1,15}$/.test(value);
  });
}
async function supabase(path,method='GET',body,extra={}){
  const url=process.env.SUPABASE_URL?.replace(/\/$/,'');
  const key=process.env.SUPABASE_SERVICE_KEY;
  if(!key||!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url))reject(503);
  const headers={apikey:key,'Content-Type':'application/json','Cache-Control':'no-store'};
  if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
  return fetch(url+path,{method,headers:{...headers,...extra},redirect:'error',
    body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(6000)});
}
const storage=(path,...args)=>supabase('/storage/v1/object/'+path,...args);

async function latest(folder){
  const list=await storage('list/'+bucket,'POST',{prefix:folder+'/',sortBy:{column:'name',order:'desc'},limit:10});
  if(!list.ok)reject(502);
  const files=(await list.json()).map(f=>f.name).filter(n=>/^\d{12}\.json$/.test(n));
  return {files,revision:files.length?Number(files[0].slice(0,12)):0};
}

// Only the authenticated hub supplies uid. Match Cleverym's immutable revision format.
export async function cleverym(uid,body,json){
 try{
    if(!Number.isSafeInteger(uid)||uid<=0)reject(401);
    const folder='tg/'+uid,{profile,revision}=body||{};
    if(body?.uid!==undefined&&body.uid!==uid)reject(403);
    const res={status:code=>({json:data=>json(code,{...data,uid})})};
    if(profile!==undefined && (!Number.isSafeInteger(revision)||!validProfile(profile)))reject(400);
    const {files,revision:current}=await latest(folder);
    if(profile===undefined){
      if(!current)return res.status(200).json({revision:0,profile:{}});
      const download=await storage(bucket+'/'+folder+'/'+files[0]);
      if(!download.ok)reject(502);
      const data=await download.json();
      if(!validProfile(data))reject(502);
      return res.status(200).json({revision:current,profile:data});
    }
    if(current!==revision)reject(409);
    if(Buffer.byteLength(JSON.stringify(profile))>maxBytes)reject(413);
    // Create only. Two concurrent requests cannot overwrite the same revision.
    const next=revision+1;
    const path=folder+'/'+String(next).padStart(12,'0')+'.json';
    const upload=await storage(bucket+'/'+path,'POST',profile);
    if(!upload.ok){
      if(upload.status===409||/duplicate|already exists/i.test(await upload.text()))reject(409);
      reject(502);
    }
    // Retain the preceding snapshot for recovery. Only touch this player's files.
    if(files.length>1)await storage(bucket,'DELETE',{prefixes:files.slice(1).map(n=>folder+'/'+n)}).catch(()=>{});
    return res.status(200).json({revision:next});

 }catch(e){return json(e.status||502,{error:"sync_unavailable"})}
}
