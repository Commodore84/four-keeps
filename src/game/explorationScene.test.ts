import {createCharacterDraft} from '../app/CharacterCreator';
import {luckPoints} from './rogueFeats';
import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {recruitPartyAlly,setPartyAllyActive} from './partyAllies';
import {beginAdventureSession,travelAdventure,proposeAdventureEncounter} from './adventureSession';
import {adventureMemory,prepareAdventureAction,commitAdventureAction} from './adventureOrchestrator';
import {applyDmSceneAction,explorationRoute,sceneCheckRequest,resolveSceneCheck,normalizeExplorationScene,syncSceneWithCombat,pendingTrapEffect,pendingTrapRoll,pendingTrapValid,resolvePendingTrap} from './explorationScene';
import {battlefieldBlocked,type Battlefield} from './battlefield';
import type {Campaign} from './campaign';

const now='2026-11-26T21:00:00.000Z';
const campaign=():Campaign=>beginAdventureSession({...newCampaign('Scene game','scene-campaign',now),
 characterIdentity:{name:'Hero',speciesId:'human',backgroundId:'guard',classId:'rogue',draftId:'draft',pronouns:'',appearance:'',personality:'',backstory:''}},now);
const show={type:'show',id:'dockside-warehouse',title:'The Dockside Warehouse',templateId:'warehouse-vermin'};
describe('physical presence of the four-member party',()=>{
 it('reuses stable world identities, spawns three conscious travelers on legal squares and follows the PC',()=>{
  let c=campaign();
  for(const [id,name,cls] of [['ally-12345','Kell','fighter'],['ally-23456','Mara','cleric'],['ally-34567','Tess','ranger']] as const){
   c=recruitPartyAlly(c,{id,name,classId:cls},true,now);
  }
  expect(c.world?.npcs.map(n=>n.name)).toEqual(['Kell','Mara','Tess']);
  const first=applyDmSceneAction(c,show,now),scene=first.explorationScene!;
  expect(scene.npcs).toHaveLength(3);
  expect(scene.npcs?.every(n=>n.following)).toBe(true);
  expect(new Set(scene.npcs?.map(n=>n.npcId)).size).toBe(3);
  const coords=[scene.playerPosition,...scene.npcs!.map(n=>n.position)];
  expect(new Set(coords.map(p=>p.x+','+p.y)).size).toBe(4);
  for(const n of scene.npcs!)expect(scene.battlefield.objects.some(o=>o.x===n.position.x&&o.y===n.position.y&&battlefieldBlocked(scene.battlefield,n.position))).toBe(false);
  expect(isCampaign(JSON.parse(JSON.stringify(first)))).toBe(true);
  const target={x:scene.playerPosition.x+1,y:scene.playerPosition.y};
  if(!battlefieldBlocked(scene.battlefield,target)&&!scene.npcs?.some(n=>n.position.x===target.x&&n.position.y===target.y)){
   const moved=applyDmSceneAction(first,{type:'move',id:show.id,...target},now,'I move there');
   expect(moved.explorationScene?.npcs).toHaveLength(3);
   expect(moved.explorationScene?.npcs?.every(n=>n.following)).toBe(true);
  }
 });
 it('keeps reserves out of automatic scene placement and preserves an existing world identity',()=>{
  let c=campaign();
  c={...c,world:{...c.world!,npcs:[{id:'mara',name:'Mara',role:'Existing guide',location:c.location,
   relationship:'Trusted',notes:['Knows the road']}]}};
  c=recruitPartyAlly(c,{id:'ally-12345',name:'Mara',classId:'cleric'},true,now);
  c=recruitPartyAlly(c,{id:'ally-23456',name:'Kell',classId:'fighter'},true,now);
  expect(c.world?.npcs.find(n=>n.name==='Mara')?.role).toBe('Existing guide');
  const reserve=setPartyAllyActive(c,'ally-23456',false);
  const scene=applyDmSceneAction(reserve,show,now).explorationScene!;
  expect(scene.npcs?.map(n=>n.npcId)).toEqual(['mara']);
  expect(isCampaign(JSON.parse(JSON.stringify(reserve)))).toBe(true);
 });
});
describe('conversation-primary scene authority',()=>{
 it('requires an explicit DM command; ordinary narration never displays a map',()=>{
  const c=campaign();
  const pending=prepareAdventureAction(c,'I enter the warehouse.','turn-a',now);
  const narrated=commitAdventureAction(pending,'turn-a','You step into a cold warehouse.',now);
  expect(narrated.explorationScene).toBeUndefined();
  expect(applyDmSceneAction(narrated,null)).toBe(narrated);
 });
 it('persists a single seeded physical map, no encounter tokens, and reuses it across narration',()=>{
  const c=campaign();
  const mapped=applyDmSceneAction(c,show,now),scene=mapped.explorationScene!;
  expect(scene.visible).toBe(true);
  expect(scene.title).toBe('The Dockside Warehouse');
  expect(scene.battlefield.width).toBe(40);
  expect(scene.battlefield.objects.length).toBeGreaterThan(0);
  expect(battlefieldBlocked(scene.battlefield,scene.playerPosition)).toBe(false);
  expect(normalizeExplorationScene(scene)).toEqual(scene);
  expect(isCampaign(mapped)).toBe(true);
  const persisted=JSON.parse(JSON.stringify(mapped)) as Campaign;
  const repeated=applyDmSceneAction(persisted,show,now);
  expect(repeated.explorationScene?.battlefield).toEqual(scene.battlefield);
  expect(adventureMemory(repeated).scene).toMatchObject({id:show.id,visible:true,playerPosition:scene.playerPosition});
  expect('actors' in scene.battlefield).toBe(false);
 });
 it('preserves geometry through a matching DM combat handoff, without starting initiative from a map',()=>{
  const c=applyDmSceneAction(campaign(),show,now),scene=c.explorationScene!;
  expect(c.combat).toBeUndefined();
  expect(c.adventureSession?.pendingEncounter).toBeUndefined();
  const proposed=proposeAdventureEncounter(c,'Giant Rat','fight-a',now,undefined,'warehouse-vermin');
  expect(proposed.adventureSession?.pendingEncounter?.scenario?.battlefield).toEqual(scene.battlefield);
  expect(proposed.adventureSession?.pendingEncounter?.scenario?.starts[0]).toEqual(scene.playerPosition);
  const started={...c,combat:{status:'awaiting-initiative' as const,enemyName:'Giant Rat',
   enemyInitiative:0,round:0,turnIndex:0,battlefield:{...scene.battlefield,objects:scene.battlefield.objects.map(o=>
    o.kind==='door'?{...o,open:true}:o)},classicAdventure:{
     origin:'dm' as const,scenarioLocation:c.location,first:{id:'rat',name:'Giant Rat',hp:7,maxHp:7,speed:30,attackBonus:4,damageDice:'1d4',damageModifier:2,ac:12}
    }}};
  expect(syncSceneWithCombat(started).explorationScene?.battlefield).toEqual(started.combat.battlefield);
 });
 it('unlocked openings update saved map; locked doors and fabricated object actions cannot bypass checks',()=>{
  const c=campaign();
  const map={width:12,height:10,objects:[
   {id:'gate',kind:'door',x:4,y:4,width:1,height:1},
   {id:'sealed',kind:'door',x:6,y:4,width:1,height:1,locked:true,lockDC:15},
   {id:'wall',kind:'wall',x:8,y:2,width:1,height:5}]};
  const shown=applyDmSceneAction(c,{type:'show',id:'tower-room',title:'Tower Room',battlefield:map},now);
  expect(()=>applyDmSceneAction(shown,{type:'open',id:'tower-room',objectId:'gate'})).toThrow('reach');
  const nearby={...shown,explorationScene:{...shown.explorationScene!,playerPosition:{x:3,y:4}}};
  const opened=applyDmSceneAction(nearby,{type:'open',id:'tower-room',objectId:'gate'},now);
  expect(opened.explorationScene?.battlefield.objects.find(o=>o.id==='gate')?.open).toBe(true);
  expect(shown.explorationScene?.battlefield.objects.find(o=>o.id==='gate')?.open).toBeUndefined();
  expect(()=>applyDmSceneAction(shown,{type:'open',id:'tower-room',objectId:'sealed'})).toThrow();
  expect(()=>applyDmSceneAction(shown,{type:'open',id:'other-room',objectId:'gate'})).toThrow();
  expect(()=>applyDmSceneAction(shown,{type:'open',id:'tower-room',objectId:'wall'})).toThrow();
  expect(()=>applyDmSceneAction(opened,{type:'show',id:'tower-room',title:'Tower Room',battlefield:map})).toThrow();
 });
 it('hides when the DM dismisses a scene or a verified travel changes locations',()=>{
  const shown=applyDmSceneAction(campaign(),show,now);
  const hidden=applyDmSceneAction(shown,{type:'hide'},now);
  expect(hidden.explorationScene?.visible).toBe(false);
  expect(hidden.explorationScene?.battlefield).toEqual(shown.explorationScene?.battlefield);
  const travelled=travelAdventure(shown,'crossroads',now);
  expect(travelled.explorationScene?.visible).toBe(false);
  expect(travelled.location).not.toBe(shown.explorationScene?.location);
  expect(isCampaign(travelled)).toBe(true);
 });
 it('rejects maps beyond the mobile budget and never mutates a pending fight',()=>{
  const c=campaign();
  expect(()=>applyDmSceneAction(c,{type:'show',id:'oversize-scene',title:'Oversized',battlefield:{width:100,height:100,objects:[]}})).toThrow('budget');
  const fighting=proposeAdventureEncounter(c,'Giant Rat','battle');
  expect(fighting.adventureSession?.pendingEncounter).toBeDefined();
  expect(()=>applyDmSceneAction({...c,adventureSession:{...c.adventureSession!,status:'encounter'}},show)).toThrow('exploration');
 });

 it('routes over five-foot squares using difficult terrain and refuses corner-cutting or closed walls',()=>{
  const water:Battlefield={width:3,height:1,objects:[{id:'pool',kind:'water',x:1,y:0,width:1,height:1}]};
  expect(explorationRoute(water,{x:0,y:0},{x:2,y:0})?.distanceFeet).toBe(15);
  const sealed:Battlefield={width:3,height:3,objects:[
   {id:'right',kind:'wall',x:1,y:0,width:1,height:1},
   {id:'below',kind:'wall',x:0,y:1,width:1,height:1}
  ]};
  expect(explorationRoute(sealed,{x:0,y:0},{x:1,y:1})).toBeUndefined();
  expect(explorationRoute(sealed,{x:0,y:0},{x:2,y:2})).toBeUndefined();
  const corridor:Battlefield={width:3,height:1,objects:[{id:'door',kind:'door',x:1,y:0,width:1,height:1,locked:true}]};
  expect(explorationRoute(corridor,{x:0,y:0},{x:2,y:0})).toBeUndefined();
  expect(explorationRoute({...corridor,objects:[{...corridor.objects[0],locked:false,open:true}]},{x:0,y:0},{x:2,y:0})?.distanceFeet).toBe(10);
 });
 it('moves only in response to explicit player movement intent, and saves the authoritative square',()=>{
  const shown=applyDmSceneAction(campaign(),{type:'show',id:'small-room',title:'Room',battlefield:{
   width:4,height:3,objects:[{id:'seam',kind:'door',x:2,y:1,width:1,height:1,locked:true}]}},now);
  expect(()=>applyDmSceneAction(shown,{type:'move',id:'small-room',x:1,y:1},now)).toThrow('player');
  expect(()=>applyDmSceneAction(shown,{type:'move',id:'small-room',x:8,y:1},now,'I move there.')).toThrow('route');
  expect(()=>applyDmSceneAction(shown,{type:'move',id:'small-room',x:2,y:1},now,'I move there.')).toThrow('route');
  const moved=applyDmSceneAction(shown,{type:'move',id:'small-room',x:1,y:1},now,'I carefully walk toward the crates.');
  expect(moved.explorationScene?.playerPosition).toEqual({x:1,y:1});
  expect(shown.explorationScene?.playerPosition).toEqual({x:0,y:0});
  expect(isCampaign(moved)).toBe(true);
 });
 it('preserves discovered features and never accepts a DM rewrite on revisiting a map',()=>{
  const shown=applyDmSceneAction(campaign(),{type:'show',id:'puzzle-room',title:'Puzzle Room',battlefield:{
   width:6,height:5,objects:[]},features:[
   {id:'hidden-note',kind:'clue',label:'Hidden note',position:{x:2,y:2},dc:15,skill:'Investigation'},
   {id:'needle',kind:'trap',label:'Needle mechanism',position:{x:3,y:3},dc:10,skill:'Perception'}
  ]},now);
  expect(shown.explorationScene?.features?.every(f=>!f.discovered)).toBe(true);
  expect(isCampaign(shown)).toBe(true);
  expect(normalizeExplorationScene(JSON.parse(JSON.stringify(shown.explorationScene)))).toEqual(shown.explorationScene);
  expect(()=>applyDmSceneAction(shown,{type:'show',id:'puzzle-room',title:'Puzzle Room',features:[]})).toThrow('rewrite');
  expect(()=>applyDmSceneAction(campaign(),{type:'show',id:'bad-puzzle',title:'Puzzle',battlefield:{width:3,height:3,objects:[]},
   features:[{id:'wrong',kind:'trap',label:'Hidden',position:{x:99,y:1},dc:15,skill:'Perception'}]})).toThrow('feature');
 });
 it('binds discoveries to a verified check token, revealing nothing on failure',()=>{
  let shown=applyDmSceneAction(campaign(),{type:'show',id:'study',title:'Study',battlefield:{
   width:5,height:5,objects:[]},features:[{id:'ledger',kind:'clue',label:'Smuggler ledger',
   position:{x:1,y:2},dc:15,skill:'Investigation'}]},now);
  const check={token:'sealed-token',skill:'Investigation'};
  const intent={sceneId:'study',featureId:'ledger',goal:'discover'};
  expect(sceneCheckRequest(shown,intent,check)).toEqual({...intent,token:'sealed-token'});
  expect(sceneCheckRequest(shown,intent,{...check,skill:'Perception'})).toBeUndefined();
  expect(sceneCheckRequest(shown,{...intent,featureId:'ghost'},check)).toBeUndefined();
  const bound={...shown,pendingSceneCheck:sceneCheckRequest(shown,intent,check)};
  expect(resolveSceneCheck(bound,'other-token',true)).toBe(bound);
  const failed=resolveSceneCheck(bound,'sealed-token',false);
  expect(failed.explorationScene?.features?.[0].discovered).toBe(false);
  expect(failed.pendingSceneCheck).toBeUndefined();
  const revealed=resolveSceneCheck(bound,'sealed-token',true);
  expect(revealed.explorationScene?.features?.[0].discovered).toBe(true);
  expect(revealed.pendingSceneCheck).toBeUndefined();
  expect(resolveSceneCheck(revealed,'sealed-token',true)).toBe(revealed);
  expect(isCampaign(revealed)).toBe(true);
  shown=revealed;
  expect(sceneCheckRequest(shown,intent,check)).toBeUndefined();
 });
 it('disarming traps requires a discovered adjacent feature and owned Thieves Tools',()=>{
  const shown=applyDmSceneAction(campaign(),{type:'show',id:'cellar',title:'Cellar',
   battlefield:{width:6,height:4,objects:[]},features:[{id:'snare',kind:'trap',label:'Snare',
   position:{x:1,y:1},dc:15,skill:'Perception'}]},now);
  const detection={sceneId:'cellar',featureId:'snare',goal:'discover'};
  const detected=resolveSceneCheck({...shown,pendingSceneCheck:sceneCheckRequest(shown,detection,{skill:'Perception',token:'detect'})},'detect',true);
  const disarm={sceneId:'cellar',featureId:'snare',goal:'disarm'};
  const check={skill:'Sleight of Hand',tool:'Thieves’ Tools',token:'disarm'};
  expect(sceneCheckRequest(detected,disarm,check)).toBeUndefined();
  const equipped={...detected,inventoryLedger:{currency:{CP:0,SP:0,EP:0,GP:0,PP:0},gear:[{name:'Thieves’ Tools',quantity:1}]}};
  const bound=sceneCheckRequest(equipped,disarm,check)!;
  expect(bound).toMatchObject(disarm);
  const safe=resolveSceneCheck({...equipped,pendingSceneCheck:bound},'disarm',true);
  expect(safe.explorationScene?.features?.[0].disarmed).toBe(true);
  expect(sceneCheckRequest(safe,disarm,check)).toBeUndefined();
  const far={...equipped,explorationScene:{...equipped.explorationScene!,playerPosition:{x:5,y:3}}};
  expect(sceneCheckRequest(far,disarm,check)).toBeUndefined();
 });
 it('carries the explored player position into the verified combat entry',()=>{
  const shown=applyDmSceneAction(campaign(),show,now);
  const position={x:1,y:15};
  const map=shown.explorationScene!.battlefield;
  expect(explorationRoute(map,shown.explorationScene!.playerPosition,position)).toBeTruthy();
  const moved=applyDmSceneAction(shown,{type:'move',id:show.id,...position},now,'I walk through the warehouse.');
  const fight=proposeAdventureEncounter(moved,'Giant Rat','battle-2',now,undefined,'warehouse-vermin');
  const scenario=fight.adventureSession?.pendingEncounter?.scenario;
  expect(scenario?.starts[0]).toEqual(position);
  expect(scenario?.entryOptions?.[0].square).toEqual(position);
  expect(scenario?.battlefield).toEqual(moved.explorationScene?.battlefield);
 });

 const dangerous={saveAbility:'dex',saveDC:15,damageDice:'2d6',damageType:'piercing',onSave:'half'} as const;
 function trapped(){
  return applyDmSceneAction(campaign(),{type:'show',id:'trap-corridor',title:'Old corridor',
   battlefield:{width:7,height:1,objects:[]},
   features:[{id:'spike-plate',kind:'trap',label:'Pressure plate',position:{x:3,y:0},
    dc:15,skill:'Perception',trapEffect:dangerous}]},now);
 }
 it('uses a real Lucky point once for an environmental save, preserves both dice and picks the higher result',()=>{
  const draft=createCharacterDraft();draft.selections.backgroundId='wayfarer';
  const step=applyDmSceneAction(trapped(),{type:'move',id:'trap-corridor',x:6,y:0},now,'Walk to the gate.');
  const learned={...step,characterBuild:draft,characterIdentity:{...step.characterIdentity!,backgroundId:'wayfarer',speciesId:'elf'}};
  const rolled=pendingTrapRoll(learned,3,[4,6],19,true);
  expect(luckPoints(rolled)).toMatchObject({used:1,remaining:1});
  expect(luckPoints(learned).remaining).toBe(2);
  expect(rolled.pendingTrapSave).toMatchObject({die:3,secondDie:19,luckyUsed:true});
  expect(pendingTrapValid(JSON.parse(JSON.stringify(rolled.pendingTrapSave)))).toBe(true);
  expect(isCampaign({...rolled,characterBuild:undefined})).toBe(true);
  expect(pendingTrapRoll(rolled,3,[4,6],19,true)).toBe(rolled);
  expect(()=>pendingTrapRoll(rolled,3,[4,6],17,true)).toThrow('cannot be rerolled');
  const safe=resolvePendingTrap(rolled,0,now);
  expect(safe.character?.currentHitPoints).toBe((learned.character?.currentHitPoints??0)-5);
  expect(safe.journal.at(-1)?.text).toContain('Lucky=19');
  expect(()=>pendingTrapRoll(step,3,[4,6],19,true)).toThrow('earned Lucky');
 });
 it('interrupts path movement at first armed trap and does not secretly reach the destination',()=>{
  const initial=trapped();
  expect(isCampaign(initial)).toBe(true);
  const triggered=applyDmSceneAction(initial,{type:'move',id:'trap-corridor',x:6,y:0},now,'I walk to the far doorway.');
  expect(triggered.explorationScene?.playerPosition).toEqual({x:3,y:0});
  expect(triggered.pendingTrapSave).toEqual({sceneId:'trap-corridor',featureId:'spike-plate',stage:'hazard'});
  expect(triggered.explorationScene?.features?.[0]).toMatchObject({discovered:true,triggered:true,trapEffect:dangerous});
  expect(triggered.character?.currentHitPoints).toBe(initial.character?.currentHitPoints);
  expect(triggered.journal.at(-1)?.text).toContain('Movement stops');
  expect(isCampaign(JSON.parse(JSON.stringify(triggered)))).toBe(true);
  expect(()=>applyDmSceneAction(triggered,{type:'move',id:'trap-corridor',x:6,y:0},now,'I walk on.')).toThrow('Resolve');
  expect(pendingTrapEffect(triggered)).toEqual(dangerous);
 });
 it('uses saved d20 and damage dice, enforces the save DC, and applies temporary HP before HP',()=>{
  const triggered=applyDmSceneAction(trapped(),{type:'move',id:'trap-corridor',x:6,y:0},now,'I walk ahead.');
  const character={...triggered.character!,currentHitPoints:10,maxHitPoints:10,temporaryHitPoints:3};
  const withTemp={...triggered,character};
  const saved=pendingTrapRoll(withTemp,17,[4,6]);
  expect(pendingTrapRoll(saved,17,[4,6])).toBe(saved);
  expect(()=>pendingTrapRoll(saved,18,[4,6])).toThrow('cannot be rerolled');
  expect(()=>pendingTrapRoll(withTemp,17,[7,1])).toThrow('Invalid');
  expect(()=>pendingTrapRoll({...saved,pendingTrapSave:{...saved.pendingTrapSave!,damageDice:[7,1]}},17,[7,1])).toThrow('Invalid');
  expect(()=>resolvePendingTrap({...saved,pendingTrapSave:{...saved.pendingTrapSave!,damageDice:[7,1]}},0,now)).toThrow('invalid');
  expect(isCampaign(JSON.parse(JSON.stringify(saved)))).toBe(true);
  const resolved=resolvePendingTrap(saved,0,now);
  expect(resolved.pendingTrapSave).toBeUndefined();
  expect(resolved.character?.temporaryHitPoints).toBe(0);
  expect(resolved.character?.currentHitPoints).toBe(8); // 10 raw, 5 half, 3 temp absorb
  expect(resolved.journal.at(-1)?.text).toContain('deals 5 piercing damage');
  expect(()=>resolvePendingTrap(resolved,0,now)).toThrow('required');
  const next=applyDmSceneAction(resolved,{type:'move',id:'trap-corridor',x:6,y:0},now,'I continue to the far end.');
  expect(next.pendingTrapSave).toBeUndefined();
  expect(next.explorationScene?.playerPosition).toEqual({x:6,y:0});
 });
 it('a save with no damage on success leaves HP and concentration unchanged',()=>{
  const base=trapped();
  const harmless={...base,explorationScene:{...base.explorationScene!,
   features:base.explorationScene!.features!.map(f=>({...f,
    trapEffect:{...dangerous,onSave:'none' as const}}))}};
  const trap=applyDmSceneAction(harmless,{type:'move',id:'trap-corridor',x:6,y:0},now,'I walk across.');
  const result=resolvePendingTrap(pendingTrapRoll(trap,19,[4,5]),0,now);
  expect(result.character?.currentHitPoints).toBe(trap.character?.currentHitPoints);
  expect(result.pendingTrapSave).toBeUndefined();
  expect(result.journal.at(-1)?.text).toContain('deals no damage');
 });
 it('handles failed trap saves and zero HP without allowing repeated trap damage',()=>{
  const triggered=applyDmSceneAction(trapped(),{type:'move',id:'trap-corridor',x:6,y:0},now,'I run across.');
  const character={...triggered.character!,currentHitPoints:4,maxHitPoints:10};
  const saved=pendingTrapRoll({...triggered,character},2,[5,4]);
  const failed=resolvePendingTrap(saved,1,now);
  expect(failed.character?.currentHitPoints).toBe(0);
  expect(failed.character?.conditions).toContain('Unconscious');
  expect(failed.character?.deathSaves).toEqual({successes:0,failures:0,stable:false,dead:false});
  expect(failed.explorationScene?.features?.[0].triggered).toBe(true);
  expect(failed.pendingTrapSave).toBeUndefined();
  expect(()=>applyDmSceneAction(failed,{type:'move',id:'trap-corridor',x:4,y:0},now,'I stagger forward.')).toThrow('unconscious');
  expect(isCampaign(JSON.parse(JSON.stringify(failed)))).toBe(true);
  // If an exceptionally powerful hit leaves at least max HP remaining after
  // reaching 0, the 2024 massive-damage rule is instant death.
  const nearDeath={...triggered,character:{...triggered.character!,currentHitPoints:1,maxHitPoints:10}};
  const massive=resolvePendingTrap(pendingTrapRoll(nearDeath,1,[6,6]),0,now);
  expect(massive.character?.deathSaves?.dead).toBe(true);
  expect(massive.journal.at(-1)?.text).toContain('Instant death');
 });
 it('requires a separate saved Constitution check after trap damage while concentrating',()=>{
  const triggered=applyDmSceneAction(trapped(),{type:'move',id:'trap-corridor',x:6,y:0},now,'I go forward.');
  const active={...triggered,concentration:{spell:'Fog Cloud',startedAt:now},
   spellEffects:[{id:'fog-1',spell:'Fog Cloud',status:'active' as const,createdAt:now}]};
  const impact=resolvePendingTrap(pendingTrapRoll(active,1,[3,3]),0,now);
  expect(impact.character?.currentHitPoints).toBe((active.character?.currentHitPoints??0)-6);
  expect(impact.pendingTrapSave).toEqual({sceneId:'trap-corridor',featureId:'spike-plate',stage:'concentration',concentrationDC:10});
  expect(()=>pendingTrapRoll(impact,4,[2])).toThrow('does not deal damage');
  const locked=pendingTrapRoll(impact,6);
  expect(isCampaign(JSON.parse(JSON.stringify(locked)))).toBe(true);
  const lost=resolvePendingTrap(locked,0,now);
  expect(lost.concentration).toBeUndefined();
  expect(lost.spellEffects).toEqual([]);
  expect(lost.pendingTrapSave).toBeUndefined();
  const preserved=resolvePendingTrap(pendingTrapRoll(impact,19),0,now);
  expect(preserved.concentration?.spell).toBe('Fog Cloud');
  expect(preserved.pendingTrapSave).toBeUndefined();
 });
 it('does not trigger disarmed traps or invent damaging effects for older saved traps',()=>{
  const corridor=trapped();
  const disarmed={...corridor,explorationScene:{...corridor.explorationScene!,
    features:corridor.explorationScene!.features!.map(f=>({...f,discovered:true,disarmed:true}))}};
  const safe=applyDmSceneAction(disarmed,{type:'move',id:'trap-corridor',x:6,y:0},now,'I cross the room.');
  expect(safe.pendingTrapSave).toBeUndefined();
  expect(safe.explorationScene?.playerPosition).toEqual({x:6,y:0});
  const old=applyDmSceneAction(campaign(),{type:'show',id:'old-room',title:'Old room',
    battlefield:{width:3,height:1,objects:[]},
    features:[{id:'alarm',kind:'trap',label:'Old bell',position:{x:1,y:0},dc:10,skill:'Perception'}]},now);
  const crossed=applyDmSceneAction(old,{type:'move',id:'old-room',x:2,y:0},now,'I walk by.');
  expect(crossed.pendingTrapSave).toBeUndefined();
  expect(crossed.explorationScene?.playerPosition).toEqual({x:2,y:0});
  expect(()=>applyDmSceneAction(campaign(),{type:'show',id:'bad-trap',title:'Bad trap',
    battlefield:{width:3,height:1,objects:[]},
    features:[{id:'bad',kind:'trap',label:'Overpowered',position:{x:1,y:0},dc:10,skill:'Perception',
      trapEffect:{...dangerous,damageDice:'99d20'}}]})).toThrow('feature');
 });


 const doorPuzzle={type:'show',id:'clockwork-chamber',title:'Clockwork chamber',
  battlefield:{width:8,height:3,objects:[
   {id:'bronze-door',kind:'door',x:5,y:1,width:1,height:1,locked:true,lockDC:15}
  ]},
  features:[
   {id:'rune-key',kind:'clue',label:'Runic sequence',position:{x:1,y:1},dc:15,skill:'Investigation'},
   {id:'brass-wheel',kind:'mechanism',label:'Brass wheel',position:{x:2,y:0},dc:10,
    skill:'Investigation',linkedObjectId:'bronze-door',requiresFeatureId:'rune-key'},
   {id:'hinge-needle',kind:'trap',label:'Poisoned hinge needle',position:{x:5,y:1},
    dc:15,skill:'Perception',targetObjectId:'bronze-door',trapEffect:
     {saveAbility:'dex',saveDC:15,damageDice:'1d6',damageType:'poison',onSave:'half'}}
  ]};
 const thieves=(input:Campaign):Campaign=>({...input,inventoryLedger:{
   currency:{CP:0,SP:0,EP:0,GP:0,PP:0},gear:[{name:'Thieves’ Tools',quantity:1}]}});
 it('treats puzzle geometry, mechanisms and door-mounted traps as persistent validated data',()=>{
  const shown=applyDmSceneAction(campaign(),doorPuzzle,now);
  expect(shown.explorationScene?.features?.map(f=>f.discovered)).toEqual([false,true,false]);
  expect(normalizeExplorationScene(JSON.parse(JSON.stringify(shown.explorationScene)))).toEqual(shown.explorationScene);
  expect(isCampaign(shown)).toBe(true);
  expect(()=>applyDmSceneAction(shown,{type:'show',id:doorPuzzle.id,title:doorPuzzle.title,features:[]})).toThrow('rewrite');
  expect(()=>applyDmSceneAction(campaign(),{...doorPuzzle,id:'invalid-door',
    features:[{...doorPuzzle.features[2],targetObjectId:'nonexistent'}]},now)).toThrow('feature');
  expect(()=>applyDmSceneAction(campaign(),{...doorPuzzle,id:'invalid-requirement',
    features:[doorPuzzle.features[0],{...doorPuzzle.features[1],requiresFeatureId:'missing'}]},now)).toThrow('prerequisites');
  expect(()=>applyDmSceneAction(campaign(),{...doorPuzzle,id:'duplicate-traps',
    features:[doorPuzzle.features[2],{...doorPuzzle.features[2],id:'second-trap'}]},now)).toThrow('one');
 });
 it('requires clue discovery and reach before a one-shot wheel releases the locked door',()=>{
  let shown=applyDmSceneAction(campaign(),doorPuzzle,now);
  expect(()=>applyDmSceneAction(shown,{type:'activate',id:doorPuzzle.id,featureId:'brass-wheel'},now,'I turn the brass wheel.')).toThrow('not accessible');
  shown=applyDmSceneAction(shown,{type:'move',id:doorPuzzle.id,x:1,y:0},now,'I move closer to the wheel.');
  expect(()=>applyDmSceneAction(shown,{type:'activate',id:doorPuzzle.id,featureId:'brass-wheel'},now,'I turn the wheel.')).toThrow('prerequisite');
  const request={sceneId:doorPuzzle.id,featureId:'rune-key',goal:'discover'};
  const bound=sceneCheckRequest(shown,request,{skill:'Investigation',token:'clue-roll'});
  expect(bound).toBeTruthy();
  const discovered=resolveSceneCheck({...shown,pendingSceneCheck:bound},'clue-roll',true);
  expect(discovered.explorationScene!.features![0].discovered).toBe(true);
  expect(()=>applyDmSceneAction(discovered,{type:'activate',id:doorPuzzle.id,featureId:'brass-wheel'},now,'I inspect the wheel.')).toThrow('explicit');
  const released=applyDmSceneAction(discovered,{type:'activate',id:doorPuzzle.id,featureId:'brass-wheel'},now,'I turn the brass wheel.');
  expect(released.explorationScene?.features?.[1]).toMatchObject({activated:true});
  expect(released.explorationScene?.battlefield.objects[0]).toMatchObject({locked:false});
  expect(()=>applyDmSceneAction(released,{type:'activate',id:doorPuzzle.id,featureId:'brass-wheel'},now,'I turn it again.')).toThrow('not accessible');
  expect(isCampaign(JSON.parse(JSON.stringify(released)))).toBe(true);
 });
 it('supports a verified Thieves Tools unlock check on locked doors, without opening them',()=>{
  let shown=applyDmSceneAction(campaign(),doorPuzzle,now);
  shown=applyDmSceneAction(shown,{type:'move',id:doorPuzzle.id,x:4,y:0},now,'I walk toward the bronze door.');
  // A closed door is opaque to its own center, but a nearby rogue must
  // still be able to notice a mounted trap on the accessible door face.
  const doorSearch=sceneCheckRequest(shown,{sceneId:doorPuzzle.id,featureId:'hinge-needle',goal:'discover'},
    {skill:'Perception',token:'search-door'});
  expect(doorSearch).toBeTruthy();
  const requested={sceneId:doorPuzzle.id,featureId:'bronze-door',goal:'unlock'};
  const check={skill:'Sleight of Hand',tool:'Thieves’ Tools',token:'lock-token'};
  expect(sceneCheckRequest(shown,requested,check)).toBeUndefined();
  const owned=thieves(shown);
  const bound=sceneCheckRequest(owned,requested,check)!;
  expect(bound).toEqual({...requested,token:'lock-token'});
  expect(isCampaign({...owned,pendingSceneCheck:bound})).toBe(true);
  expect(sceneCheckRequest(owned,requested,{...check,skill:'Athletics'})).toBeUndefined();
  const failed=resolveSceneCheck({...owned,pendingSceneCheck:bound},'lock-token',false);
  expect(failed.explorationScene?.battlefield.objects[0].locked).toBe(true);
  const unlocked=resolveSceneCheck({...owned,pendingSceneCheck:bound},'lock-token',true);
  expect(unlocked.explorationScene?.battlefield.objects[0]).toMatchObject({locked:false});
  expect(isCampaign(unlocked)).toBe(true);
  expect(sceneCheckRequest(unlocked,requested,check)).toBeUndefined();
 });
 it('opening an unlocked trapped door stops the interaction before any door state change',()=>{
  let shown=applyDmSceneAction(campaign(),doorPuzzle,now);
  shown=applyDmSceneAction(shown,{type:'move',id:doorPuzzle.id,x:4,y:0},now,'I move to the door.');
  const unlocked={...shown,explorationScene:{...shown.explorationScene!,battlefield:{
   ...shown.explorationScene!.battlefield,objects:shown.explorationScene!.battlefield.objects.map(o=>({...o,locked:false}))
  }}};
  const action={type:'open',id:doorPuzzle.id,objectId:'bronze-door'};
  const triggered=applyDmSceneAction(unlocked,action,now,'I open the bronze door.');
  expect(triggered.pendingTrapSave).toMatchObject({featureId:'hinge-needle',stage:'hazard'});
  expect(triggered.explorationScene?.battlefield.objects[0].open).toBeUndefined();
  expect(triggered.explorationScene?.features?.[2]).toMatchObject({triggered:true,discovered:true});
  expect(()=>applyDmSceneAction(triggered,action,now,'I open it.')).toThrow('Resolve');
  const resolved=resolvePendingTrap(pendingTrapRoll(triggered,19,[3]),1,now);
  const opened=applyDmSceneAction(resolved,action,now,'I open the bronze door.');
  expect(opened.explorationScene?.battlefield.objects[0].open).toBe(true);
  expect(opened.pendingTrapSave).toBeUndefined();
  expect(isCampaign(opened)).toBe(true);
 });
 it('a failed verified disarm springs an armed dangerous trap exactly once, without free narrated damage',()=>{
  let shown=applyDmSceneAction(campaign(),doorPuzzle,now);
  shown=applyDmSceneAction(shown,{type:'move',id:doorPuzzle.id,x:4,y:0},now,'I approach the door.');
  const discovered={...shown,explorationScene:{...shown.explorationScene!,
   features:shown.explorationScene!.features!.map(f=>f.id==='hinge-needle'?{...f,discovered:true}:f)}};
  const owned=thieves(discovered);
  const request={sceneId:doorPuzzle.id,featureId:'hinge-needle',goal:'disarm'};
  const bound=sceneCheckRequest(owned,request,{skill:'Sleight of Hand',tool:'Thieves’ Tools',token:'disarm-attempt'})!;
  expect(bound).toBeTruthy();
  const failed=resolveSceneCheck({...owned,pendingSceneCheck:bound},'disarm-attempt',false);
  expect(failed.pendingTrapSave?.featureId).toBe('hinge-needle');
  expect(failed.explorationScene?.features?.[2]).toMatchObject({triggered:true,disarmed:undefined});
  expect(failed.character?.currentHitPoints).toBe(owned.character?.currentHitPoints);
  expect(sceneCheckRequest(failed,request,{skill:'Sleight of Hand',tool:'Thieves’ Tools',token:'again'})).toBeUndefined();
  expect(isCampaign(failed)).toBe(true);
  const once=resolveSceneCheck(failed,'disarm-attempt',false);
  expect(once).toBe(failed);
  const resolved=resolvePendingTrap(pendingTrapRoll(failed,20,[4]),0,now);
  expect(resolved.pendingTrapSave).toBeUndefined();
  expect(resolved.journal.filter(j=>j.id==='trap-disarm-'+doorPuzzle.id+'-hinge-needle')).toHaveLength(1);
  const successful=resolveSceneCheck({...owned,pendingSceneCheck:bound},'disarm-attempt',true);
  expect(successful.explorationScene?.features?.[2]).toMatchObject({disarmed:true,triggered:undefined});
 });


 it('moves a small crate only to a reachable adjacent free cell with matching player direction',()=>{
  const scene=applyDmSceneAction(campaign(),{type:'show',id:'crate-room',title:'Storage room',
   battlefield:{width:5,height:3,objects:[
    {id:'small-crate',kind:'crate',x:1,y:0,width:1,height:1},
    {id:'stone-pillar',kind:'pillar',x:2,y:0,width:1,height:1}]}
  },now);
  expect(()=>applyDmSceneAction(scene,{type:'shift',id:'crate-room',objectId:'small-crate',x:1,y:1},now,
    'I inspect the crate.')).toThrow('explicit');
  expect(()=>applyDmSceneAction(scene,{type:'shift',id:'crate-room',objectId:'small-crate',x:2,y:0},now,
    'I push the crate east.')).toThrow('blocked');
  expect(()=>applyDmSceneAction(scene,{type:'shift',id:'crate-room',objectId:'small-crate',x:0,y:0},now,
    'I pull the crate west.')).toThrow('occupied');
  expect(()=>applyDmSceneAction(scene,{type:'shift',id:'crate-room',objectId:'small-crate',x:1,y:1},now,
    'I push the crate east.')).toThrow('direction');
  expect(()=>applyDmSceneAction(scene,{type:'shift',id:'crate-room',objectId:'stone-pillar',x:3,y:0},now,
    'I push the pillar east.')).toThrow('cannot be shifted');
  const moved=applyDmSceneAction(scene,{type:'shift',id:'crate-room',objectId:'small-crate',x:1,y:1},now,
    'I push the crate south.');
  expect(moved.explorationScene?.battlefield.objects[0]).toMatchObject({x:1,y:1});
  expect(scene.explorationScene?.battlefield.objects[0]).toMatchObject({x:1,y:0});
  expect(moved.explorationScene?.playerPosition).toEqual({x:0,y:0});
  expect(isCampaign(moved)).toBe(true);
  expect(normalizeExplorationScene(JSON.parse(JSON.stringify(moved.explorationScene)))).toEqual(moved.explorationScene);
 });
 it('cannot shift an object onto an armed floor trap or another object',()=>{
  const scene=applyDmSceneAction(campaign(),{type:'show',id:'trapped-storage',title:'Storage',
   battlefield:{width:4,height:3,objects:[{id:'crate',kind:'crate',x:1,y:0,width:1,height:1}]},
   features:[{id:'pressure',kind:'trap',label:'Pressure plate',position:{x:1,y:1},
    dc:15,skill:'Perception',trapEffect:dangerous}]},now);
  expect(()=>applyDmSceneAction(scene,{type:'shift',id:'trapped-storage',objectId:'crate',x:1,y:1},now,
    'I push the crate south.')).toThrow('unsafe');
 });

});
