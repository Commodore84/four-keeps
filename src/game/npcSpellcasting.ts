import {companionProtectionBonus} from './companionInventory';
import {npcAbilityIncrease} from './npcClassResources';
import type {Campaign} from './campaign';
import {damageCompanion,attackCompanion,companionAttackRollMode,companionCanSee} from './companionEncounter';
import {distanceFeet} from './combatScenario';
import {battlefieldBlocked} from './battlefield';
import {getMonster} from './monsterCompendium';
import {NPC_CLASS_KITS} from './npcClassKits';
import {savingThrowModifier} from './checks';
import {statsWithTemporaryEffects} from './temporaryEffects';
import {npcClassResourceCaps,type NpcClassResource} from './npcClassResources';
import type {NpcClassId} from './npcClassKits';

type Random=(sides:number)=>number;
const die=(random:Random,sides:number)=>{
 const value=random(sides);
 if(!Number.isInteger(value)||value<1||value>sides)throw Error('Invalid actual spell die.');
 return value;
};
const damage=(random:Random,count:number,sides:number)=>Array.from({length:count},()=>die(random,sides)).reduce((a,b)=>a+b,0);
const spells:Record<string,{classes:NpcClassId[];rank:1|2;range:number;bonus?:boolean}>={
 'Magic Missile':{classes:['wizard','sorcerer'],rank:1,range:120},
 'Guiding Bolt':{classes:['cleric'],rank:1,range:120},
 'Shatter':{classes:['bard','sorcerer','wizard','warlock'],rank:2,range:60},
 'Lesser Restoration':{classes:['bard','cleric','druid'],rank:2,range:5,bonus:true},
 'Misty Step':{classes:['sorcerer','warlock','wizard'],rank:2,range:30,bonus:true},
};
export const NPC_VERIFIED_SPELLS=Object.freeze(Object.keys(spells));
/** A small, truthful, fixed NPC spell repertoire. No arbitrary DM-generated spells. */
export function castNpcVerifiedSpell(campaign:Campaign,id:string,spell:string,
 targetId:string|undefined,random:Random,location?:{x:number;y:number}):Campaign{
 const encounter=campaign.companionEncounter,state=encounter?.phaseThree;
 const actor=encounter?.participants[id],ally=campaign.partyAllies?.find(a=>a.id===id);
 if(!encounter||encounter.status!=='active'||!state||encounter.order[encounter.turnIndex]!==id||
  !actor||actor.hp<=0||actor.conditions.some(c=>['Unconscious','Stunned','Incapacitated','Paralyzed'].includes(c))||
  !ally?.classId||!ally.level)throw Error('Only the active, conscious NPC spellcaster can cast.');
 const definition=spells[spell];
 if(!definition||!definition.classes.includes(ally.classId)||ally.level<3&&definition.rank===2)
  throw Error('NPC does not have this verified spell at its current class level.');
 if(definition.bonus?actor.bonusActionUsed:actor.actionUsed)
  throw Error('A spell requires an unused action of its casting type.');
 const resource=state.actors[id],caps=npcClassResourceCaps(ally.classId,ally.level);
 const warlock=ally.classId==='warlock';
 const innate=ally.classId==='sorcerer'&&!!resource?.innateSorcery&&encounter.round<=(resource.innateExpiresRound??0);
 const key:NpcClassResource=warlock?'Pact Slot':definition.rank===2?'Spell Slot 2':'Spell Slot 1';
 if(!resource||resource.spellSlotExpendedThisTurn||!caps[key]||(resource.classUsed?.[key]??0)>=caps[key]!)
  throw Error('Insufficient verified NPC spell slots.');
 const target=targetId?encounter.participants[targetId]:undefined;
 const allied=!!target&&target.faction===actor.faction;
 if(spell==='Misty Step'){
  if(!location||!Number.isInteger(location.x)||!Number.isInteger(location.y)||
    distanceFeet(actor,location)>30||!companionCanSee(encounter,actor,location)||
    encounter.obstacles?.some(p=>p.x===location.x&&p.y===location.y)||
    (state.scenario.battlefield?battlefieldBlocked(state.scenario.battlefield,location):
      location.x<0||location.y<0||location.x>=state.scenario.size||location.y>=state.scenario.size)||
    Object.values(encounter.participants).some(p=>p.hp>0&&p.x===location.x&&p.y===location.y))
    throw Error('Misty Step requires a visible, free landing square within 30 feet.');
 }else{
  if(!target||target.hp<=0||!companionCanSee(encounter,actor,target)||
    distanceFeet(actor,target)>definition.range||
    (spell==='Lesser Restoration'?!allied:allied))
    throw Error('NPC spell requires a visible, living, legal target within range.');
 }
 let next=campaign;
 if(spell==='Magic Missile'){
  for(let dart=0;dart<3;dart++)next=damageCompanion(next,targetId!,die(random,4)+1,'Force');
 }else if(spell==='Guiding Bolt'){
  const mode=companionAttackRollMode(next,id,targetId!);
  const first=die(random,20),second=mode.attackAdvantage!==mode.attackDisadvantage?die(random,20):undefined;
  const kept=second===undefined?first:mode.attackAdvantage?Math.max(first,second):Math.min(first,second);
  next=attackCompanion(next,id,targetId!,first,5,target!.armorClass??10,
    damage(random,kept===20?8:4,6),0,'Radiant',120,second);
  if(next.companionEncounter?.phaseThree?.lastRoll?.hit){
   const b=next.companionEncounter!,p=b.phaseThree!;
   next={...next,companionEncounter:{...b,phaseThree:{...p,
    guidedTarget:{id:targetId!,expiresRound:b.round+1,source:id}}}};
  }
 }else if(spell==='Shatter'){
  // A sphere centered on the selected enemy indiscriminately hits friends and foes.
  const center={x:target!.x,y:target!.y};
  const baseDamage=damage(random,3,8);
  const entries=Object.entries(encounter.participants).filter(([,p])=>p.hp>0&&distanceFeet(center,p)<=10);
  const results:{id:string;save:number;damage:number}[]=[];
  for(const [victimId] of entries){
   const profile=state.scenario.actors.find(a=>a.id===victimId);
   const con=profile?getMonster(profile.profile)?.abilities.con:undefined;
   const npc=campaign.partyAllies?.find(a=>a.id===victimId);
   const player=victimId==='nighthawk'?statsWithTemporaryEffects(campaign):undefined;
   const modifier=player?savingThrowModifier(player,'con'):
    npc?.classId?NPC_CLASS_KITS[npc.classId].con+npcAbilityIncrease(npc.classId,npc.level??1,'con')+companionProtectionBonus(npc):
    typeof con==='number'?Math.floor((con-10)/2):0;
   const save=die(random,20)+modifier;
   const applied=save>=13+(innate?1:0)?Math.floor(baseDamage/2):baseDamage;
   results.push({id:victimId,save,damage:applied});
  }
  for(const result of results)if(result.damage>0)next=damageCompanion(next,result.id,result.damage,'Thunder');
  const b=next.companionEncounter!;
  next={...next,companionEncounter:{...b,log:[...b.log,
   'Shatter: '+results.map(r=>r.id+' CON '+r.save+' vs DC 13, '+r.damage+' thunder').join('; ')]}};
 }else if(spell==='Lesser Restoration'){
  const removable=['Blinded','Deafened','Paralyzed','Poisoned'] as const;
  const condition=removable.find(c=>target!.conditions.includes(c));
  if(!condition)throw Error('Lesser Restoration requires a qualifying condition.');
  const b=next.companionEncounter!;
  next={...next,companionEncounter:{...b,participants:{...b.participants,
   [targetId!]:{...b.participants[targetId!],
    conditions:b.participants[targetId!].conditions.filter(c=>c!==condition)}}}};
 }else if(spell==='Misty Step'){
  const b=next.companionEncounter!;
  next={...next,companionEncounter:{...b,participants:{...b.participants,
   [id]:{...b.participants[id],x:location!.x,y:location!.y}}}};
 }
 const b=next.companionEncounter!,phase=b.phaseThree!,previous=phase.actors[id];
 return {...next,companionEncounter:{...b,participants:{...b.participants,[id]:{
  ...b.participants[id],...(definition.bonus?{bonusActionUsed:true}:{actionUsed:true})}},
  phaseThree:{...phase,actors:{...phase.actors,[id]:{
   ...previous,spellSlotExpendedThisTurn:true,classUsed:{...previous.classUsed,[key]:(previous.classUsed?.[key]??0)+1}}}},
  log:[...b.log,id+' casts '+spell+'.']}};
}
