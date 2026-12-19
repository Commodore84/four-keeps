import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {buildSoloEncounter} from './encounterDirector';
import {startTacticalEncounter,finishTacticalEncounter} from './tacticalCombat';
import {recruitPartyAlly,dismissPartyAlly,setPartyAllyActive,updatePartyAllyHp,withPartyAllies,validPartyAllies,advancePartyAlly,restorePartyAllyShortRest,restorePartyAllyResources} from './partyAllies';

import {npcClassResourceCaps} from './npcClassResources';
import {createBackup,parseBackup} from './backup';

const make=()=>newCampaign('Disposable party','party-trial','2026-11-29T00:00:00Z');
const ally=(id:string,name:string,profile:'guard'|'scout'|'bandit'='guard')=>({id,name,profile});
const recruit=(c:ReturnType<typeof make>,id:string,name:string,profile:'guard'|'scout'|'bandit'='guard')=>
 recruitPartyAlly(c,ally(id,name,profile),true,'2026-11-29T01:00:00Z');
describe('DM-confirmed optional NPC companions',()=>{
 it('recruits up to three real saved named NPCs, requiring consent and unique identity',()=>{
  const c=make();
  expect(()=>recruitPartyAlly(c,ally('ally-12345','Tess'),false)).toThrow('DM-confirmed');
  const a=recruit(c,'ally-12345','Tess'),b=recruit(a,'ally-23456','Mara','scout');
  const d=recruit(b,'ally-34567','Kell','bandit');
  expect(d.partyAllies).toHaveLength(3);
  expect(d.partyAllies?.map(x=>x.maxHp)).toEqual([11,16,11]);
  expect(validPartyAllies(d.partyAllies)).toBe(true);
  expect(isCampaign(JSON.parse(JSON.stringify(d)))).toBe(true);
  expect(()=>recruit(d,'ally-45678','Fourth')).toThrow('party slot');
  expect(()=>recruit(b,'ally-12345','Other')).toThrow('unique');
  expect(()=>recruit(b,'ally-45678','Tess')).toThrow('unique');
  expect(isCampaign({...d,partyAllies:[...d.partyAllies!,d.partyAllies![0]]})).toBe(false);
  expect(c.partyAllies).toBeUndefined();
 });
 it('tracks activity, healing and departure only outside encounters',()=>{
  const a=recruit(make(),'ally-12345','Tess');
  const inactive=setPartyAllyActive(a,'ally-12345',false);
  expect(inactive.partyAllies?.[0].active).toBe(false);
  expect(()=>updatePartyAllyHp(a,'ally-12345',0,false)).toThrow('DM confirmation');
  const fallen=updatePartyAllyHp(a,'ally-12345',0,true);
  expect(()=>setPartyAllyActive(fallen,'ally-12345',true)).toThrow('recovery');
  const healed=updatePartyAllyHp(fallen,'ally-12345',11,true);
  expect(healed.partyAllies?.[0].currentHp).toBe(11);
  expect(()=>dismissPartyAlly(a,'ally-12345',false)).toThrow('Confirm');
  expect(dismissPartyAlly(a,'ally-12345',true).partyAllies).toEqual([]);
  expect(()=>dismissPartyAlly({...a,adventureSession:{status:'encounter',site:'frontier',characterSource:'campaign-character',visited:['frontier'],interactions:[]}},'ally-12345',true)).toThrow('combat');
 });
 it('recovers a Champion’s actual short-rest uses and preserves availability through backup',()=>{
  const id='ally-12345';
  let c=recruitPartyAlly(make(),{id,name:'Kell',classId:'fighter',membership:'temporary'},true);
  c=advancePartyAlly(advancePartyAlly(c,id,true),id,true,'champion');
  const available=(campaign:typeof c)=>{
   const ally=campaign.partyAllies![0],caps=npcClassResourceCaps('fighter',3);
   return [caps['Second Wind']!-(ally.resourceUsed?.['Second Wind']??0),caps['Action Surge']!-(ally.resourceUsed?.['Action Surge']??0)];
  };
  expect(available(c)).toEqual([2,1]);
  const fresh=restorePartyAllyShortRest(c,id,true);
  expect(fresh.partyAllies![0].resourceUsed).toEqual({'Action Surge':0});
  expect(available(fresh)).toEqual(available(c));
  const spent={...c,partyAllies:[{...c.partyAllies![0],resourceUsed:{'Second Wind':2,'Action Surge':1}}]};
  expect(available(spent)).toEqual([0,0]);
  const recovered=restorePartyAllyShortRest(spent,id,true);
  expect(recovered.partyAllies![0].resourceUsed).toEqual({'Second Wind':1,'Action Surge':0});
  const restored=parseBackup(JSON.stringify(createBackup(recovered)));
  expect(available(restored)).toEqual([1,1]);
  expect(available(restorePartyAllyResources(restored,id,true))).toEqual([2,1]);
 });
 it('joins the existing tactical turn order and keeps independent HP after victory',()=>{
  let c=recruit(make(),'ally-12345','Tess');
  c=recruit(c,'ally-23456','Mara','scout');
  const scenario=buildSoloEncounter('warehouse-vermin','dasahi','party-encounter').scenario;
  const deployment=withPartyAllies(c,scenario,scenario.starts[0]);
  expect(deployment.actors.filter(a=>a.side==='allies')).toHaveLength(2);
  expect(new Set(deployment.actors.map(a=>a.square.x+','+a.square.y)).size).toBe(deployment.actors.length);
  const camp={...c,adventureSession:{status:'exploring' as const,site:'frontier' as const,
   characterSource:'campaign-character' as const,visited:['frontier' as const],interactions:[],
   pendingEncounter:{enemyName:'Warehouse rats',actionId:'encounter-01',scenario}}};
  const battle=startTacticalEncounter(camp,scenario.starts[0]);
  expect(battle.companionEncounter?.phaseThree?.scenario.actors.filter(a=>a.side==='allies')).toHaveLength(2);
  expect(battle.companionEncounter?.participants['ally-12345']).toMatchObject({
   hp:11,maxHp:11,actorKind:'party',faction:'allies'});
  expect(battle.companionEncounter?.order).toContain('ally-23456');
  const participants=Object.fromEntries(Object.entries(battle.companionEncounter!.participants).map(([id,p])=>[
   id,{...p,hp:id==='ally-12345'?3:p.faction==='enemies'?0:p.hp}
  ]));
  const beaten={...battle,companionEncounter:{...battle.companionEncounter!,participants}};
  const ended=finishTacticalEncounter(beaten,'victory');
  expect(ended.partyAllies?.find(a=>a.id==='ally-12345')?.currentHp).toBe(3);
  expect(ended.partyAllies?.find(a=>a.id==='ally-23456')?.currentHp).toBe(16);
  expect(ended.xp).toBeGreaterThanOrEqual(c.xp??0);
  expect(isCampaign(JSON.parse(JSON.stringify(ended)))).toBe(true);
 });
});

