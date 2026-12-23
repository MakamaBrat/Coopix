(()=>{
  const progressKey=/^(?:stars|total|wins|seconds|language|daily\.(?:brain|english|zh|ja)|praiseOff|assistant|englishMode|scale|musicOff|readOff|mute|still|(?:cheers|conversation)\.\d|(?:runs|hits|best|level)\d{1,2}|vocab\.\d{1,2}|(?:grades|n|visit\.|topics\.|wordsDone\.|wordRoute\.|route\.|englishRoute\.|zhRoute\.|jaRoute\.|quest\.|study\.)?\d{4}-\d\d-\d\d(?:\.(?:\d{1,2}|size))?)$/;
  function merge(base,local,remote,conflict=false){
    const result={...remote};
    for(const [key,value] of Object.entries(local)){
      const before=base[key],other=remote[key];
      // A rejected revision proves that the other writer committed independently.
      if(conflict&&other!==undefined&&value!==before){
        if(/^(total|wins|stars|seconds|hits|runs|n\d|cheers\.)/.test(key)){
          result[key]=String(+other+Math.max(0,+value-Number(before||0)));continue;
        }
        if(key.startsWith('grades')&&value.startsWith(before||'')&&other.startsWith(before||'')){
          result[key]=other+value.slice((before||'').length);continue;
        }
      }
      if(value===other||(value===before&&other!==undefined))continue;
      if(other===undefined||other===before){result[key]=value;continue}
      if(/^(study\.|topics\.|\d{4}-)/.test(key)){
        result[key]=String(Number(value)|Number(other));
      }else if(key.startsWith('grades')){
        const common=before||'';
        if(value.startsWith(other))result[key]=value;
        else if(!other.startsWith(value))result[key]=other+value.slice(value.startsWith(common)?common.length:0);
      }else if(key.startsWith('vocab.')){
        result[key]=Array.from(value,(v,i)=>v==='0'||v===before?.[i]?other[i]:v).join('');
      }else if(/^(total|wins|stars|seconds|hits|runs|n\d|cheers\.)/.test(key)){
        result[key]=String(before===undefined?Math.max(+value,+other):+other+Math.max(0,+value-Number(before)));
      }else if(key.startsWith('best')||key.startsWith('quest.'))result[key]=String(Math.max(+value,+other));
      else if(before!==undefined)result[key]=value;
    }
    return result;
  }
 const clean=o=>Object.fromEntries(Object.entries(o||{}).filter(([k,v])=>progressKey.test(k)&&v!=null).map(([k,v])=>[k,String(v)]));
 const read=k=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch{return {}}};
 const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
 const same=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>a[k]===b[k]);
 let current;
 async function call(s,body){
   const text=JSON.stringify({...body,uid:s.uid});
   const r=await fetch('/api/hub?r=cleverym',{method:'POST',headers:{'Content-Type':'application/json','X-Tg-Init':s.init},
     body:text,cache:'no-store',keepalive:text.length<55000,signal:AbortSignal.timeout(8000)});
   if(!r.ok)throw Object.assign(Error('sync'),{status:r.status});
   const data=await r.json();
   if(!Number.isSafeInteger(data.uid)||data.uid<=0||(s.uid!==undefined&&data.uid!==s.uid)||!Number.isSafeInteger(data.revision))throw Error('wrong profile');
   return data;
 }
 function legacy(w){
   return new Promise(resolve=>{
     const t=setTimeout(()=>resolve({}),1500);
     try{w.CloudStorage.getItem('gs_cleverym',(err,v)=>{
       clearTimeout(t);try{resolve(err?{}:clean(JSON.parse(v)))}catch{resolve({})}
     })}catch{clearTimeout(t);resolve({})}
   });
 }
 function persist(s){write(s.key,{base:s.base,local:s.local,retryImport:s.retryImport})}
 async function flush(s){
   if(!s?.uid||s.running||same(s.base,s.local))return s?.running;
   clearTimeout(s.timer);
   s.running=(async()=>{
     const snapshot=s.local;
     try{
       const r=s.remote||await call(s,{});
       const merged=merge(s.base,snapshot,r.profile,s.conflict);
       s.conflict=false;
       const rev=same(merged,r.profile)?r.revision:(await call(s,{profile:merged,revision:r.revision})).revision;
       s.remote={profile:merged,revision:rev};
       s.base=snapshot;
       persist(s);
       s.delay=0;
     }catch(e){
       if(e.status===409)s.conflict=true;
       s.remote=null;
       s.delay=e.status===409?120:Math.min(30000,(s.delay||1000)*2);
     }finally{
       s.running=null;
       if(!same(s.base,s.local)&&current===s)s.timer=setTimeout(()=>flush(s),s.delay||100);
     }
   })();
   return s.running;
 }
 async function open(init,w){
   const old=current;
   if(old)await flush(old);
   let uid,verified;
   try{uid=JSON.parse(new URLSearchParams(init).get('user')).id}catch{}
   if(init&&(!Number.isSafeInteger(uid)||uid<=0)){
     try{verified=await call({init},{});uid=verified.uid}
     catch{current=null;throw Error('Не удалось подтвердить вход в Cleverym. Открой Купикс заново.')}
   }
   if(!Number.isSafeInteger(uid)||uid<=0){
     current={key:'am.gs.cleverym.guest'};
     return clean(read(current.key));
   }
   const key='am.gs.cleverym.tg.'+uid;
   const saved=read(key),first=!saved.local||saved.retryImport;
   const s=current={uid,key,init,base:clean(saved.base),local:clean(saved.local)};
   const previous=first?legacy(w):{};
   try{s.remote=verified||await call(s,{})}catch(e){
     if([401,403].includes(e.status)){current=null;throw Error("Повтори вход через Telegram")}
   }
   if(first){
     s.retryImport=!s.remote;
     const pending=s.local;
     const cloud=await previous,owner=read('am.gs.cleverym.owner');
     if(s.remote&&(!owner.uid||owner.uid===uid)){
       const local=clean(read('am.gs.cleverym'));
       const claimed=owner.uid===uid||(!owner.uid&&Object.keys(local).length>0&&
         typeof window.confirm==='function'&&window.confirm('На устройстве найден старый прогресс Cleverym без привязки к аккаунту. Это твои тренировки? Объединить их с текущим профилем Telegram?'));
       s.local=claimed?merge({},cloud,local):cloud;
       if(claimed)write('am.gs.cleverym.owner',{uid});
     }else s.local=cloud;
     s.local=merge({},s.local,pending);
   }
   if(s.remote){
     s.local=merge(s.base,s.local,s.remote.profile);
     s.base=s.remote.profile;
   }
   persist(s);void flush(s);
   return {...s.local};
 }
 function save(data){
   const s=current;if(!s)return;
   if(!s.uid){write(s.key,clean(data));return}
   s.local={...s.local,...clean(data)};persist(s);
   clearTimeout(s.timer);s.timer=setTimeout(()=>flush(s),180);
 }
 window.clevSync={open,save};
 for(const name of ['pagehide','online'])window.addEventListener(name,()=>flush(current));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush(current)});
})();

