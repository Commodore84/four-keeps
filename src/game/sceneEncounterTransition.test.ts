import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {beginAdventureSession,proposeAdventureEncounter,recoverWarehouseRatEncounter} from './adventureSession';
import {applyDmSceneAction,syncSceneWithCombat} from './explorationScene';
import {proposeCombatInScene} from './sceneEncounterTransition';
import {startTacticalEncounter,finishTacticalEncounter} from './tacticalCombat';
import {restorePracticeEncounter} from './practiceEncounterBridge';
import {battlefieldBlocked} from './battlefield';
import type {Campaign} from './campaign';

const now='2026-12-12T20:00:00.000Z';
function campaign():Campaign{
 const c=newCampaign('Unified warehouse', 'scene-combat-bridge',now);
 return beginAdventureSession({...c,location:'Dasahi',
  characterIdentity:{name:'Nighthawk',speciesId:'elf',backgroundId:'criminal',classId:'rogue',
   draftId:'nighthawk',pronouns:'',appearance:'',personality:'',backstory:''}},now);
}
const sceneAction={type:'show',id:'harl-warehouse',title:'Harl Mesk’s warehouse',templateId:'warehouse-vermin'};
const combatStart={enemyName:'Giant rat',templateId:'warehouse-vermin'};
describe('single physical exploration-to-combat lifecycle',()=>{
 it('creates the scene BEFORE combat in one DM response and preserves geometry and entry',()=>{
  const prior=campaign();
  const proposed=proposeCombatInScene(prior,combatStart,sceneAction,'turn-1','I enter and attack the rats.',now);
  const scene=proposed.explorationScene!;
  const encounter=proposed.adventureSession!.pendingEncounter!;
  expect(prior.explorationScene).toBeUndefined();
  expect(encounter.sceneId).toBe(scene.id);
  expect(encounter.scenario!.battlefield).toEqual(scene.battlefield);
  expect(encounter.scenario!.starts).toEqual([scene.playerPosition]);
  expect(encounter.scenario!.entryOptions?.map(x=>x.label)).toEqual(['Current explored position']);
  expect(encounter.scenario!.actors).toHaveLength(2);
  expect(isCampaign(JSON.parse(JSON.stringify(proposed)))).toBe(true);
  expect(()=>proposeCombatInScene(proposed,combatStart,undefined,'turn-1','Repeat',now)).toThrow('existing encounter');
 });
 it('honors the character’s explored square and already-open doors',()=>{
  const mapped=applyDmSceneAction(campaign(),sceneAction,now);
  const scene=mapped.explorationScene!;
  const edited={...mapped,explorationScene:{...scene,battlefield:{...scene.battlefield,
   objects:scene.battlefield.objects.map(o=>o.kind==='door'?{...o,open:true}:o)}}};
  const combat=proposeCombatInScene(edited,combatStart,undefined,'turn-2','I face the rats.',now);
  expect(combat.adventureSession?.pendingEncounter?.sceneId).toBe(scene.id);
  expect(combat.adventureSession?.pendingEncounter?.scenario?.battlefield).toEqual(edited.explorationScene.battlefield);
  const started=startTacticalEncounter(combat,scene.playerPosition,()=>12);
  expect(started.adventureSession?.encounterSceneId).toBe(scene.id);
  expect(started.companionEncounter?.phaseThree?.scenario.battlefield).toEqual(edited.explorationScene.battlefield);
  const actors=started.companionEncounter!.participants;
  const grid=edited.explorationScene.battlefield;
  const afterSquare=[{x:scene.playerPosition.x+1,y:scene.playerPosition.y},
    {x:scene.playerPosition.x,y:scene.playerPosition.y+1},scene.playerPosition]
   .find(p=>p.x>=0&&p.y>=0&&p.x<grid.width&&p.y<grid.height&&!battlefieldBlocked(grid,p)&&
    !Object.entries(actors).some(([id,a])=>id!=='nighthawk'&&a.hp>0&&a.x===p.x&&a.y===p.y))!;
  const endedFight={...started,companionEncounter:{...started.companionEncounter!,
   participants:Object.fromEntries(Object.entries(actors).map(([id,participant])=>
    [id,id==='nighthawk'?{...participant,...afterSquare}:participant.faction==='enemies'?{...participant,hp:0}:participant]))}};
  const finished=finishTacticalEncounter(endedFight,'victory');
  expect(finished.adventureSession?.status).toBe('exploring');
  expect(finished.adventureSession?.encounterSceneId).toBeUndefined();
  expect(finished.explorationScene?.playerPosition).toEqual(afterSquare);
  expect(finished.explorationScene?.battlefield).toEqual(grid);
  expect(finished.explorationScene?.title).toBe(scene.title);
  expect(isCampaign(JSON.parse(JSON.stringify(finished)))).toBe(true);
 });
 it('reuses the exact explored room in the original solo-Rogue combat interface',()=>{
  const mapped=applyDmSceneAction(campaign(),sceneAction,now);
  const proposed=proposeCombatInScene(mapped,combatStart,undefined,'rogue-fight','I confront the rats.',now);
  const classic=restorePracticeEncounter(proposed);
  expect(classic.combat?.status).toBe('awaiting-initiative');
  expect(classic.adventureSession?.encounterSceneId).toBe('harl-warehouse');
  expect(classic.combat?.battlefield).toEqual(mapped.explorationScene?.battlefield);
  expect(classic.combat?.playerPosition).toEqual(mapped.explorationScene?.playerPosition);
  expect(classic.combat?.entryOptions?.[0].label).toBe('Current explored position');
  const synced=syncSceneWithCombat(classic);
  expect(synced.explorationScene?.battlefield).toEqual(classic.explorationScene?.battlefield);
  expect(synced.explorationScene?.playerPosition).toEqual(classic.explorationScene?.playerPosition);
  const unlinked={...classic,adventureSession:{...classic.adventureSession!,encounterSceneId:'different-room'}};
  expect(syncSceneWithCombat(unlinked)).toBe(unlinked);
  expect(isCampaign(JSON.parse(JSON.stringify(classic)))).toBe(true);
 });
 it('rejects an unintended map swap without saving or mutating the original scene',()=>{
  const mapped=applyDmSceneAction(campaign(),sceneAction,now);
  const snapshot=JSON.stringify(mapped);
  expect(()=>proposeCombatInScene(mapped,{enemyName:'Giant rat',templateId:'roadside-bandit'},null,
   'turn-3','I attack the rats.',now)).toThrow('replace');
  expect(()=>proposeCombatInScene(mapped,{enemyName:'Goblin',templateId:'ruins-goblin-scouts'},null,
   'turn-4','I attack.',now)).toThrow('replace');
  expect(JSON.stringify(mapped)).toBe(snapshot);
  // A real transition out of the room is explicitly authored and validated.
  const elsewhere=proposeCombatInScene(mapped,{enemyName:'Bandit',templateId:'roadside-bandit'},
   {type:'hide'},'turn-5','I leave the warehouse and confront the bandit.',now);
  expect(elsewhere.explorationScene?.visible).toBe(false);
  expect(elsewhere.adventureSession?.pendingEncounter?.sceneId).toBeUndefined();
 });
 it('does not invent a separate seed for legacy rat fights on an existing warehouse scene',()=>{
  const mapped=applyDmSceneAction(campaign(),sceneAction,now);
  const older=proposeAdventureEncounter({...mapped,explorationScene:undefined},'Giant rat','turn-6',now);
  const legacy={...older,explorationScene:mapped.explorationScene,journal:[
   ...older.journal,{id:'warehouse-note',kind:'dm' as const,createdAt:now,text:'Rats stir in warehouse cargo.'}
  ]};
  const recovered=recoverWarehouseRatEncounter(legacy);
  expect(recovered.adventureSession?.pendingEncounter?.sceneId).toBe('harl-warehouse');
  expect(recovered.adventureSession?.pendingEncounter?.scenario?.battlefield).toEqual(mapped.explorationScene!.battlefield);
 });
 it('rejects mismatched custom geometry, accepts an identical authored physical map',()=>{
  const map={width:8,height:8,objects:[{id:'crate-1',kind:'crate',x:4,y:4,width:1,height:1}]};
  const shown=applyDmSceneAction(campaign(),{type:'show',id:'loading-room',title:'Loading room',battlefield:map},now);
  const scenario={battlefield:map,size:8,objective:'Defend the loading room',
   actors:[{id:'giant-rat-1',label:'Giant rat',profile:'giant-rat',side:'enemies',square:{x:5,y:5}}],
   starts:[{x:0,y:0}],obstacles:[],cover:[],difficult:[],exits:[{x:0,y:1}],surprised:false};
  const same=proposeCombatInScene(shown,{enemyName:'Giant rat',battlefield:scenario},null,'turn-7','I defend.',now);
  expect(same.adventureSession?.pendingEncounter?.scenario?.battlefield).toEqual(shown.explorationScene?.battlefield);
  expect(same.adventureSession?.pendingEncounter?.scenario?.starts).toEqual([shown.explorationScene?.playerPosition]);
  expect(same.adventureSession?.pendingEncounter?.sceneId).toBe('loading-room');
  expect(()=>proposeCombatInScene(shown,{enemyName:'Giant rat',battlefield:{
   ...scenario,battlefield:{...map,objects:[]}}},null,'turn-8','I defend.',now)).toThrow('existing exploration map');
 });
});
