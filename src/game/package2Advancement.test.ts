import {describe,it,expect} from 'vitest';
import {createCharacterDraft} from '../app/CharacterCreator';
import {campaignFromCharacterDraft} from './characterImport';
import {awardExperience,isCampaign,xpThresholds} from './campaign';
import {applyRestedLevelUp,restedLevelUpIssues} from './restedLevelUp';
import type {ImportedLevelChoice} from './importedLevelUp';
import {advancementStatus} from './advancementEligibility';
import {completePlayerRest,playerLongRestWaitMinutes} from './playerRecovery';
import {resolveCheck} from './checks';
import {rogueSheetReference} from './creationProgression';
import {recruitPartyAlly,advancePartyAlly,restoreTravelingCompanions,dismissPartyAlly,restorePartyAllyShortRest} from './partyAllies';
import {createBackup,parseBackup} from './backup';
import {npcLevelHp,npcClassResourceCaps} from './npcClassResources';

const now='2026-12-18T20:00:00Z';
function campaign(){
 const d=createCharacterDraft();
 d.identity.name='Raven';
 d.selections.speciesId='elf';d.selections.lineageId='wood-elf';d.selections.backgroundId='criminal';d.selections.classId='rogue';d.selections.toolReplacement='Herbalism Kit';
 d.selections.classChoices={'class-skills':['Perception','Acrobatics','Investigation','Deception'],'expertise':['Perception','Acrobatics'],'weapon-mastery':['Dagger','Shortbow']};
 d.selections.abilities={method:'standard',base:{Str:8,Dex:15,Con:14,Int:13,Wis:12,Cha:10},bonusMode:'two-one',bonuses:{Dex:2,Int:1},rolls:[],rollDice:[]};
 d.selections.equipment={classPackage:0,backgroundPackage:0,purchases:{},equipped:{weapons:[]}};
 return campaignFromCharacterDraft(d,'Advancement acceptance','advancement-acceptance',now);
}
describe('Package 2 integrated Rogue and companion advancement',()=>{
 it('earns each level 2–11, rests, validates choices and preserves saved party and mechanics',()=>{
  let c=campaign();
  c=recruitPartyAlly(c,{id:'ally-fighter',name:'Tess',classId:'fighter'},true,now);
  c=recruitPartyAlly(c,{id:'ally-rogue',name:'Kell',classId:'rogue'},true,now);
  c=recruitPartyAlly(c,{id:'ally-escort',name:'Escort',profile:'guard',membership:'escort'},true,now);
  const initialIdentity=c.characterIdentity,build=c.characterBuild,escort=c.partyAllies![2];
  for(let level=2;level<=11;level++){
   const choice:ImportedLevelChoice={hpGain:level===11?8:7,confirm:true};
   if(level===3)Object.assign(choice,{subclassId:'rogue-arcane-trickster',arcaneCantrips:['Minor Illusion','Message'],arcaneSpells:['Shield','Magic Missile','Disguise Self']});
   if(level===4)Object.assign(choice,{featPlan:'Skill Expert',featAbility:'Dex',skillProficiency:'Arcana',skillExpertise:'Arcana',arcaneSpells:['Sleep']});
   if(level===6)choice.rogueExpertise=c.character!.proficientSkills.filter(s=>!c.character!.expertiseSkills?.includes(s)).slice(0,2);
   if(level===7)choice.arcaneSpells=['Hold Person'];
   if(level===8)Object.assign(choice,{featPlan:'Ability Score Improvement',abilityIncreases:{Dex:2},arcaneSpells:['Charm Person']});
   if(level===10)Object.assign(choice,{featPlan:'Ability Score Improvement',abilityIncreases:{Con:2},arcaneSpells:['Detect Magic'],arcaneCantrips:['Fire Bolt']});
   if(level===11)choice.arcaneSpells=['Feather Fall'];
   const threshold=xpThresholds[level-1];
   expect(()=>applyRestedLevelUp({...c,xp:threshold-1},choice,now)).toThrow();
   c=awardExperience(c,threshold-(c.xp??0),'Earned adventure XP','earned-'+level,'quest',now);
   expect(advancementStatus(c)).toMatchObject({level:level-1,target:level,eligible:true,rested:false});
   expect(restedLevelUpIssues(c,choice).join(' ')).toContain('safe Long Rest');
   // Simulate spent hit dice, injured player and a used spell before the safe rest.
   c={...c,hitDiceRemaining:0,character:{...c.character!,currentHitPoints:1,
    ...(c.character!.spellSlots?{spellSlots:{...c.character!.spellSlots,usedLevel1:1}}:{})}};
   c=restoreTravelingCompanions(completePlayerRest(c,'long',{confirmedSafe:true,waitMinutes:playerLongRestWaitMinutes(c)},now),'long',true);
   expect(c.hitDiceRemaining).toBe(level-1);
   expect(c.character?.currentHitPoints).toBe(c.character?.maxHitPoints);
   if(c.character?.spellSlots)expect(c.character.spellSlots.usedLevel1).toBe(0);
   expect(advancementStatus(c).rested).toBe(true);
   expect(()=>applyRestedLevelUp(c,{...choice,confirm:false},now)).toThrow();
   const inventory=c.inventoryLedger,priorHp=c.character!.maxHitPoints!;
   c=applyRestedLevelUp(c,choice,now);
   if(level===3){
    expect(c.partyAllies!.slice(0,2).map(a=>a.level)).toEqual([2,2]);
    c=advancePartyAlly(c,'ally-fighter',true,'champion');
    c=advancePartyAlly(c,'ally-rogue',true,'thief');
   }
   expect(c.character).toMatchObject({level,proficiencyBonus:Math.ceil(level/4)+1,maxHitPoints:priorHp+choice.hpGain+(level===10?10:0)});
   expect(c.hitDiceRemaining).toBe(level);
   expect(rogueSheetReference(level).sneakAttack).toBe(Math.ceil(level/2)+'d6');
   expect(c.partyAllies!.slice(0,2).map(a=>[a.level,a.xp,a.mechanicsPending,a.maxHp])).toEqual([
    [level,threshold,false,npcLevelHp('fighter',level)],[level,threshold,false,npcLevelHp('rogue',level)]]);
   expect(c.partyAllies![2]).toEqual(escort);
   expect(c.inventoryLedger).toEqual(inventory);
   expect(c.characterIdentity).toEqual(initialIdentity);
   expect(c.characterBuild).toEqual(build);
   expect(isCampaign(c)).toBe(true);
   c=parseBackup(JSON.stringify(createBackup(c)));
   expect(c.character!.level).toBe(level);
   expect(c.xp).toBe(threshold);
   expect(c.partyAllies![0].level).toBe(level);
  }
  expect(c.character!.scores).toMatchObject({dex:20,con:16});
  expect(c.character!.expertiseSkills).toHaveLength(5);
  expect(c.character!.preparedSpells).toHaveLength(8);
  expect(c.character!.cantrips).toEqual(expect.arrayContaining(['Mage Hand','Minor Illusion','Message','Fire Bolt']));
  expect(c.character!.spellSlots).toMatchObject({level1:4,level2:3,usedLevel1:0,usedLevel2:0});
  expect(resolveCheck(c.character!,'Perception','normal',[1]).selected).toBe(10);
  expect(resolveCheck(c.character!,'Religion','normal',[1]).selected).toBe(1);
  expect(rogueSheetReference(11)).toMatchObject({cunningEffectsPerHit:2,hasEvasion:true,hasUncannyDodge:true,hasReliableTalent:true});
  expect(npcClassResourceCaps('fighter',11)).toEqual({'Second Wind':4,'Action Surge':1});
  c={...c,partyAllies:c.partyAllies!.map(a=>a.id==='ally-fighter'?{...a,currentHp:a.maxHp-9,resourceUsed:{'Second Wind':2,'Action Surge':1}}:a)};
  const previous=c.partyAllies![0];c=dismissPartyAlly(c,previous.id,true);
  c=parseBackup(JSON.stringify(createBackup(c)));
  c=recruitPartyAlly(c,{id:'ally-return',name:'Tess',classId:'fighter'},true,now);
  expect(c.partyAllies!.find(a=>a.id===previous.id)).toEqual(previous);
  expect(restorePartyAllyShortRest(c,previous.id,true).partyAllies!.find(a=>a.id===previous.id)?.resourceUsed).toEqual({'Second Wind':1,'Action Surge':0});
 });
});
