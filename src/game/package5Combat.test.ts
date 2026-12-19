import {describe,it,expect} from 'vitest';
import {createCharacterDraft} from '../app/CharacterCreator';
import {campaignFromCharacterDraft} from './characterImport';
import {awardExperience,xpThresholds,type Campaign} from './campaign';
import {applyRestedLevelUp} from './restedLevelUp';
import type {ImportedLevelChoice} from './importedLevelUp';
import {completePlayerRest,playerLongRestWaitMinutes} from './playerRecovery';
import {recruitPartyAlly,advancePartyAlly,restoreTravelingCompanions} from './partyAllies';
import {beginAdventureSession,proposeAdventureEncounter} from './adventureSession';
import {startTacticalEncounter,tacticalPlayerSpell,tacticalPlayerAttack,tacticalEndTurn,executeDmTactics,finishTacticalEncounter} from './tacticalCombat';
import {createBackup,parseBackup} from './backup';
import {commitPostCombatFollowUp} from './postCombatFollowUp';
import {awardVerifiedAdventureLoot} from './adventureLoot';
import {magicProtectionBonus,wearMagicItem} from './magicEquipment';
import {nighthawkEquippedDefense} from './companionEncounter';

const now='2026-12-18T20:00:00Z',reload=(c:Campaign)=>parseBackup(JSON.stringify(createBackup(c)));
const roll=(faces:number)=>faces;
const rest=(c:Campaign)=>restoreTravelingCompanions(completePlayerRest(c,'long',{confirmedSafe:true,waitMinutes:playerLongRestWaitMinutes(c)},now),'long',true);
// Use the accepted Package 2 build and advancement choices as combat fixture setup.
function build(level:number){
 const d=createCharacterDraft();
 d.identity.name='Raven';d.selections.speciesId='elf';d.selections.lineageId='wood-elf';d.selections.backgroundId='criminal';d.selections.classId='rogue';d.selections.toolReplacement='Herbalism Kit';
 d.selections.classChoices={'class-skills':['Perception','Acrobatics','Investigation','Deception'],'expertise':['Perception','Acrobatics'],'weapon-mastery':['Dagger','Shortbow']};
 d.selections.abilities={method:'standard',base:{Str:8,Dex:15,Con:14,Int:13,Wis:12,Cha:10},bonusMode:'two-one',bonuses:{Dex:2,Int:1},rolls:[],rollDice:[]};
 d.selections.equipment={classPackage:0,backgroundPackage:0,purchases:{},equipped:{weapons:[]}};
 let c=campaignFromCharacterDraft(d,'Combat acceptance','combat-acceptance',now);
 if(level>1){
  c=recruitPartyAlly(c,{id:'ally-fighter',name:'Tess',classId:'fighter'},true,now);
  c=recruitPartyAlly(c,{id:'ally-rogue',name:'Kell',classId:'rogue'},true,now);
 }
 for(let next=2;next<=level;next++){
  const choice:ImportedLevelChoice={hpGain:next===11?8:7,confirm:true};
  if(next===3)Object.assign(choice,{subclassId:'rogue-arcane-trickster',arcaneCantrips:['Minor Illusion','Message'],arcaneSpells:['Shield','Magic Missile','Disguise Self']});
  if(next===4)Object.assign(choice,{featPlan:'Skill Expert',featAbility:'Dex',skillProficiency:'Arcana',skillExpertise:'Arcana',arcaneSpells:['Sleep']});
  if(next===6)choice.rogueExpertise=c.character!.proficientSkills.filter(s=>!c.character!.expertiseSkills?.includes(s)).slice(0,2);
  if(next===7)choice.arcaneSpells=['Hold Person'];
  if(next===8)Object.assign(choice,{featPlan:'Ability Score Improvement',abilityIncreases:{Dex:2},arcaneSpells:['Charm Person']});
  if(next===10)Object.assign(choice,{featPlan:'Ability Score Improvement',abilityIncreases:{Con:2},arcaneSpells:['Detect Magic'],arcaneCantrips:['Fire Bolt']});
  if(next===11)choice.arcaneSpells=['Feather Fall'];
  c=applyRestedLevelUp(rest(awardExperience(c,xpThresholds[next-1]-(c.xp??0),'Adventure XP','earned-'+next,'quest',now)),choice,now);
  if(next===3){c=advancePartyAlly(c,'ally-fighter',true,'champion');c=advancePartyAlly(c,'ally-rogue',true,'thief');}
 }
 c={...c,encounterLoadout:{weaponId:'shortbow',armorId:'leather-armor'}};
 if(level===11){
  c={...c,inventoryLedger:{...c.inventoryLedger!,gear:[...c.inventoryLedger!.gear,{name:'Cloak of Protection',quantity:1}]}};
  c=wearMagicItem(c,'cloak-of-protection',true);
  c=completePlayerRest(c,'short',{confirmedSafe:true,attunement:{itemId:'cloak-of-protection'}},now);
 }
 return beginAdventureSession(c,now);
}
const arrows=(c:Campaign)=>c.inventoryLedger!.gear.find(g=>g.name==='Arrows')?.quantity??0;
describe('Package 5 representative combat acceptance',()=>{
 it.each([1,5,11])('level %i: tactical turns, rewards, interrupted save and recovery',level=>{
  const base=build(level),count=level===1?1:4;
  const scene={size:8,objective:'Defeat the bandits',starts:[{x:1,y:1}],obstacles:[],difficult:[],cover:[],exits:[{x:0,y:1}],
   actors:Array.from({length:count},(_,i)=>({id:'bandit-'+i,label:'Bandit '+i,profile:'bandit' as const,side:'enemies' as const,square:{x:5+i%2,y:1+Math.floor(i/2)*2}}))};
  let c=reload(startTacticalEncounter(proposeAdventureEncounter(base,'Bandits','combat-acceptance',now,scene),scene.starts[0],roll));
  if(level===11){
   expect(magicProtectionBonus(c)).toBe(1);
   expect(c.companionEncounter!.participants.nighthawk.armorClass).toBe(nighthawkEquippedDefense(c)?.armorClass);
  }
  let playerShots=0,spellCasts=0,fighterAttacks=0,thiefAttacks=0;
  const enemyAlive=()=>c.companionEncounter!.order.filter(id=>id.startsWith('bandit-')&&c.companionEncounter!.participants[id].hp>0);
  for(let turn=0;turn<20&&enemyAlive().length;turn++){
   const b=c.companionEncounter!,id=b.order[b.turnIndex];
   if(id==='nighthawk'){
    const target=enemyAlive()[0];
    if(level>1&&!spellCasts){c=tacticalPlayerSpell(c,'Magic Missile',target,roll);spellCasts++;}
    else {c=tacticalPlayerAttack(c,target,{},roll);playerShots++;}
    c=reload(c);
    if(enemyAlive().length)c=tacticalEndTurn(c,roll);
   }else if(id==='ally-fighter'||id==='ally-rogue'){
    if(id==='ally-fighter'&&!fighterAttacks)c=executeDmTactics(c,[{kind:'class-action',actor:id,name:'Action Surge'}],roll);
    c=executeDmTactics(c,[{kind:'attack',actor:id,target:enemyAlive()[0],weaponName:id==='ally-fighter'?'Longbow':'Shortbow'}],roll);
    if(id==='ally-fighter')fighterAttacks++;else thiefAttacks++;
    if(enemyAlive().length)c=executeDmTactics(c,[{kind:'end',actor:id}],roll);
   }else c=executeDmTactics(c,[{kind:'end',actor:id}],roll);
  }
  expect(enemyAlive()).toEqual([]);
  expect(playerShots).toBeGreaterThan(0);
  expect(arrows(c)).toBe(arrows(base)-playerShots);
  if(level>1){expect(fighterAttacks).toBeGreaterThan(0);expect(thiefAttacks).toBeGreaterThan(0);expect(c.character?.spellSlots?.usedLevel1).toBe(1);}
  const ended=reload(finishTacticalEncounter(c,'victory'));
  expect(ended.xp).toBe((base.xp??0)+25*count);
  expect(ended.postCombatFollowUp?.outcome).toBe('victory');
  const id=ended.postCombatFollowUp!.id;
  const after=commitPostCombatFollowUp(ended,id,'The bandits are defeated.');
  const loot={source:'combat',sourceId:'victory',itemName:'Potion of Healing'};
  const rewarded=reload(awardVerifiedAdventureLoot(ended,after,id,loot));
  expect(rewarded.lootAwards).toHaveLength(1);
  expect(awardVerifiedAdventureLoot(ended,rewarded,id,loot)).toBe(rewarded);
  if(level>1){
   expect(rewarded.partyAllies?.map(a=>[a.level,a.xp])).toEqual([[level,rewarded.xp],[level,rewarded.xp]]);
   expect(rewarded.partyAllies?.find(a=>a.id==='ally-fighter')?.resourceUsed?.['Action Surge']).toBe(1);
  }
  const recovered=reload(rest(rewarded));
  expect(recovered.character?.currentHitPoints).toBe(recovered.character?.maxHitPoints);
  expect(arrows(recovered)).toBe(arrows(c));
  expect(recovered.xp).toBe(rewarded.xp);
  if(level>1){
   expect(recovered.character?.spellSlots?.usedLevel1).toBe(0);
   expect(recovered.partyAllies?.find(a=>a.id==='ally-fighter')?.resourceUsed?.['Action Surge']??0).toBe(0);
  }
  if(level===11)expect(magicProtectionBonus(recovered)).toBe(1);
 });
});
