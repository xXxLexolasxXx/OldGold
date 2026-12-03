'use strict';

// Runs inside the browser with the normal published sprite adapters installed.
module.exports=function worldActorsDuringZoom(){
 const saved=[R.inFrame,R.cam.z,R.zoomPending,spriteDefer];
 const options={worldStartTest:true};
 const man={type:'smelter',sx:'m',look:CAMP_VASKA_BASE_LOOK},woman={...man,sx:'f'};
 const vaska={...man,look:CAMP_VASKA_LOOK};
 const hero=HA_MAX.map(()=>-1);hero[1]=0;
 const heroCape=hero.slice();heroCape[14]=2;
 const cases=[
  ['smith',man],['woman',woman],['builder',{...man,type:'builder'}],['vaska',vaska],
  ['bag',{...vaska,carry:'stone',carryN:2}],['hero',{type:'hero',ap:hero,look:41}],
  ['cape',{type:'hero',ap:heroCape,look:41}],['injured',{...man,injury:'leg'}],
 ];
 const check=(ok,message)=>{if(!ok)throw Error('World sprites: '+message);};
 const queue=[],rows=[],sprites=[];
 try{
  R.inFrame=true;R.cam.z=1;R.zoomPending=performance.now()+10000;
  spriteDefer=(key,job)=>{queue.push(job);return true;};
  for(const [name,actor] of cases){
   const start=performance.now(),s=personSprite({...actor},'E','walk',3,options),ms=performance.now()-start;
   const pixels=s.getContext('2d').getImageData(0,0,s.width,s.height).data;
   let ink=0,hash=2166136261;
   for(let i=0;i<pixels.length;i++){if(i%4===3&&pixels[i]>64)ink++;hash=Math.imul(hash^pixels[i],16777619)>>>0;}
   check(ink>600&&!s._pendingSprite,name+' lost its body during a queued turn');
   rows.push({name,ink,hash,ms,start:!!s._fpaStart});sprites.push(s);
  }
  check(queue.length>0,'never reached the deferred world path');
  check(new Set(rows.slice(0,7).map(r=>r.hash)).size===7,'sex, profession, named smith, cargo or cape collapsed to the same artwork');
  check(sprites[0]!==sprites[7],'an injured actor reused the healthy pose key');
  const named=FantasyPublishedPortraits.namedHolder('vaska');
  check(personSprite({...named,_exactYardPose:false},'E','walk',3,options)===sprites[3],'rescued smith lost his named costume');
  // River zoom exposed this combination: a woodcutter already has a body
  // from the close camera, then needs a new direction and a carried load.
  const woodcutter={type:'woodcutter',id:49,look:22,sx:'m'};
  R.inFrame=false;R.cam.z=2;
  const previous=personSprite(woodcutter,'S','idle',0,options);
  woodcutter.carry='wood';woodcutter.carryN=2;
  R.inFrame=true;R.cam.z=1;
  let t=performance.now();
  const first=personSprite(woodcutter,'E','walk',2,options),firstMs=performance.now()-t;
  check(first.width>1&&first!==previous,'woodcutter reused an incompatible empty-handed view');
  t=performance.now();
  check(personSprite(woodcutter,'E','walk',2,options)===first,'identical woodcutter pose regenerated');
  rows.push({name:'woodcutter49',firstMs,repeatMs:performance.now()-t});
  R.inFrame=false;
  const exact=personSprite(vaska,'E','walk',3,options);
  check(exact._fantasyAppearance&&!exact._fpaStart,'reserved body entered the final animation cache');
  R.inFrame=true;
  check(personSprite(vaska,'E','walk',3,options)===exact,'ready walk failed to replace the first drawing');
  return rows;
 }finally{[R.inFrame,R.cam.z,R.zoomPending,spriteDefer]=saved;}
};
