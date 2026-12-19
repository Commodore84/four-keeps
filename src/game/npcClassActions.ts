import {companionProtectionBonus} from './companionInventory';
import {npcAbilityIncrease} from './npcClassResources';
import type {Campaign} from './campaign';
import {healCompanion,damageCompanion,attackCompanion,companionAttackRollMode} from './companionEncounter';
import {distanceFeet} from './combatScenario';
import {getMonster} from './monsterCompendium';
import {TACTICAL_PROFILES} from './combatScenario';
import {npcClassResourceCaps,type NpcClassResource} from './npcClassResources';
import type {DamageType} from './subclassCombatRules';

type Dice=(faces:number)=>number;
const roll=(random:Dice,faces:number)=>{
 const n=random(faces);
 if(!Number.isInteger(n)||n<1||n>faces)throw Error('Invalid NPC dice result.');
 return n;
};
export function performNpcClassAction(campaign:Campaign,id:string,name:string,targetId:string|undefined,
 random:Dice,points?:number):Campaign{
 const battle=campaign.companionEncounter,phase=battle?.phaseThree;
 const ally=campaign.partyAllies?.find(a=>a.id===id);
 const actor=battle?.participants[id],state=phase?.actors[id];
 if(!battle||battle.status!=='active'||!phase||battle.order[battle.turnIndex]!==id||
  !ally?.classId||!ally.level||!actor||!state||actor.hp<=0)
  throw Error('A conscious class NPC must act on its own tactical turn.');
 const cls=ally.classId,level=ally.level;
 const allowed:Record<string,string[]>={
  'Rage':['barbarian'],'Reckless Attack':['barbarian'],'Sacred Weapon':['paladin'],'Second Wind':['fighter'],'Action Surge':['fighter'],
  'Lay on Hands':['paladin'],'Healing Word':['bard','cleric','druid'],
  'Cure Wounds':['bard','cleric','druid','paladin','ranger'],
  'Fire Bolt':['wizard','sorcerer'],'Eldritch Blast':['warlock'],
  'Produce Flame':['druid'],'Sacred Flame':['cleric'],'Vicious Mockery':['bard'],
  'Hunter’s Mark':['ranger'],'Divine Smite':['paladin'],'Bardic Inspiration':['bard'],
  'Preserve Life':['cleric'], 'Land’s Aid':['druid'], 'Flurry of Blows':['monk'], 'Martial Arts':['monk'], 'Patient Defense':['monk'], 'Divine Spark':['cleric'], 'Innate Sorcery':['sorcerer']
 };
 if(!allowed[name]?.includes(cls))throw Error('Unverified NPC class action.');
 if(name==='Preserve Life'&&(level<3||ally.subclassId!=='life'))throw Error('Preserve Life requires a level-three Life Domain Cleric.');
 if(name==='Land’s Aid'&&(level<3||ally.subclassId!=='land'))throw Error('Land’s Aid requires a level-three Circle of the Land Druid.');
 if(name==='Sacred Weapon'&&(level<3||ally.subclassId!=='devotion'))throw Error('Sacred Weapon requires a level-three Oath of Devotion Paladin.');
 if(name==='Flurry of Blows'&&level<2)throw Error('Flurry of Blows requires a level-two Monk.');
 if((['Divine Smite','Action Surge','Patient Defense','Divine Spark'].includes(name))&&level<2)throw Error('This NPC class action unlocks at level two.');
 const free=name==='Reckless Attack'||name==='Sacred Weapon';
 const bonus=['Rage','Second Wind','Lay on Hands','Healing Word','Hunter’s Mark','Divine Smite','Bardic Inspiration','Martial Arts','Flurry of Blows','Patient Defense','Innate Sorcery'].includes(name);
 if(!free&&(bonus?actor.bonusActionUsed:actor.actionUsed&&name!=='Action Surge'))throw Error('This NPC already spent that action.');
 if(name==='Action Surge'&&(!actor.actionUsed||state.actionSurge))throw Error('Action Surge requires a spent action and is once per turn.');
 const cap=npcClassResourceCaps(cls,level);
 const key=({
  Rage:'Rage','Second Wind':'Second Wind','Action Surge':'Action Surge',
  'Lay on Hands':'Lay on Hands','Healing Word':'Spell Slot 1','Cure Wounds':'Spell Slot 1',
  'Hunter’s Mark':'Spell Slot 1','Divine Smite':'Spell Slot 1',
  'Bardic Inspiration':'Bardic Inspiration','Flurry of Blows':'Focus Point','Patient Defense':'Focus Point','Divine Spark':'Channel Divinity','Preserve Life':'Channel Divinity','Sacred Weapon':'Channel Divinity','Land’s Aid':'Wild Shape','Innate Sorcery':'Innate Sorcery'
 } as Record<string,NpcClassResource>)[name];
 let chosenKey=key;
 if(name==='Hunter’s Mark'&&(state.classUsed?.['Favored Enemy']??0)<(cap['Favored Enemy']??0))chosenKey='Favored Enemy';
 if(name==='Divine Smite'&&(state.classUsed?.['Divine Smite Free']??0)<(cap['Divine Smite Free']??0))chosenKey='Divine Smite Free';
 const cost=name==='Lay on Hands'?(points??5):1;
 if(name==='Lay on Hands'&&(!Number.isInteger(cost)||cost<1||cost>5*level))throw Error('Invalid Lay on Hands points.');
 if(chosenKey&&(!cap[chosenKey]||(state.classUsed?.[chosenKey]??0)+cost>cap[chosenKey]!))throw Error('NPC resource unavailable.');
 if(chosenKey==='Spell Slot 1'||chosenKey==='Spell Slot 2'){
  if(state.spellSlotExpendedThisTurn)throw Error('Only one NPC spell slot may be expended per turn.');
 }
 const target=targetId?battle.participants[targetId]:undefined;
 const allied=targetId==='nighthawk'||!!target&&target.faction===actor.faction;
 const inRange=(feet:number)=>!!target&&distanceFeet(actor,target)<=feet;
 if(['Healing Word','Cure Wounds','Lay on Hands','Bardic Inspiration','Preserve Life'].includes(name)&&
  (!target||!allied||!inRange(name==='Healing Word'||name==='Bardic Inspiration'?60:5)))
  throw Error('Choose a legal allied target in range.');
 if(name==='Bardic Inspiration'&&(targetId==='nighthawk'||targetId===id||target?.hp===0))
  throw Error('Player Bardic Inspiration resolution is not yet supported.');
 if(['Fire Bolt','Eldritch Blast','Produce Flame','Sacred Flame','Vicious Mockery','Hunter’s Mark','Land’s Aid'].includes(name)&&
  (!target||allied||target.hp<=0||!inRange(name==='Hunter’s Mark'?90:name==='Produce Flame'||name==='Sacred Flame'||name==='Vicious Mockery'||name==='Land’s Aid'?60:120)))
  throw Error('Choose a living enemy in range.');
 if(name==='Rage'&&state.rageActive)throw Error('This Barbarian is already raging.');
 if(name==='Reckless Attack'&&(state.recklessAttack||actor.actionUsed||state.attacksThisTurn||!state.rageActive))throw Error('Reckless Attack must be declared before the first attack while raging.');
 if(name==='Sacred Weapon'&&(state.sacredWeapon||actor.actionUsed||(state.attacksThisTurn??0)>0))throw Error('Sacred Weapon must be activated with the next Attack action.');
 if(name==='Divine Smite'&&(!target||allied||!phase.lastRoll?.hit||
  phase.lastRoll.actor!==id||phase.lastRoll.target!==targetId||!inRange(5)||state.divineSmiteUsed))
  throw Error('Divine Smite requires the Paladin’s latest successful melee hit.');
 if(name==='Second Wind'&&targetId!==undefined&&targetId!==id)throw Error('Second Wind only heals its user.');
 if(name==='Preserve Life'&&(!target||target.hp<=0||!allied||!inRange(30)||target.hp>=Math.ceil(target.maxHp/2)))throw Error('Preserve Life requires a bloodied ally within 30 feet.');
 if(name==='Divine Spark'&&(!target||!inRange(30)||target.hp<=0))
  throw Error('Divine Spark needs a creature in range.');
 if(name==='Innate Sorcery'&&state.innateSorcery)throw Error('Innate Sorcery is already active.');

 if((name==='Martial Arts'||name==='Flurry of Blows')&&(!target||allied||!inRange(5)||target.hp<=0))
  throw Error('Martial Arts requires a living hostile target within 5 feet.');
 let next=campaign;
 if(name==='Second Wind')next=healCompanion(next,id,roll(random,10)+level);
 else if(name==='Lay on Hands')next=healCompanion(next,targetId!,cost);
 else if(name==='Preserve Life')next=healCompanion(next,targetId!,Math.min(5*level,Math.max(0,Math.ceil(target!.maxHp/2)-target!.hp)));
 else if(name==='Healing Word')next=healCompanion(next,targetId!,roll(random,4)+roll(random,4)+3+(ally.subclassId==='life'?3:0));
 else if(name==='Cure Wounds')next=healCompanion(next,targetId!,roll(random,8)+roll(random,8)+3+(ally.subclassId==='life'?3:0));
 else if(name==='Land’s Aid'){
  // Simplified target-centered choice: affect the chosen foe, and heal the most
  // injured conscious ally inside the same 10-foot sphere.
  const foe=phase.scenario.actors.find(a=>a.id===targetId);
  const con=foe?Math.floor(((getMonster(foe.profile)?.abilities.con??10)-10)/2):0;
  const necrotic=roll(random,6)+roll(random,6);
  const saved=roll(random,20)+con+companionProtectionBonus(campaign.partyAllies?.find(a=>a.id===targetId))>=13;
  next=damageCompanion(next,targetId!,saved?Math.floor(necrotic/2):necrotic,'Necrotic');
  const candidates=Object.entries(battle.participants).filter(([,member])=>
   member.faction===actor.faction&&member.hp>0&&member.hp<member.maxHp&&distanceFeet(member,target!)<=10);
  candidates.sort((a,b)=>(b[1].maxHp-b[1].hp)-(a[1].maxHp-a[1].hp));
  if(candidates.length)next=healCompanion(next,candidates[0][0],roll(random,6)+roll(random,6));
 }
 else if(name==='Divine Smite')next=damageCompanion(next,targetId!,roll(random,8)+roll(random,8),'Radiant');
 else if(name==='Divine Spark'){
  const amount=roll(random,8)+3;
  if(allied)next=healCompanion(next,targetId!,amount);
  else{
   const foe=phase.scenario.actors.find(a=>a.id===targetId);
   const modifier=foe?Math.floor(((getMonster(foe.profile)?.abilities.con??10)-10)/2):0;
   if(roll(random,20)+modifier+companionProtectionBonus(campaign.partyAllies?.find(a=>a.id===targetId))<13)next=damageCompanion(next,targetId!,amount,'Radiant');
   else next=damageCompanion(next,targetId!,Math.floor(amount/2),'Radiant');
  }
 }
 else if(name==='Reckless Attack'||name==='Sacred Weapon'){
  // Status is recorded below; combat attack resolution consumes the effect.
 }
 else if(name==='Innate Sorcery'){
  // The first-wave effect is stored on the combat actor; no spell or damage is invented.
 }
 else if(name==='Patient Defense'){
  const b=next.companionEncounter!,self=b.participants[id];
  next={...next,companionEncounter:{...b,participants:{...b.participants,
   [id]:{...self,disengaged:true,dodging:true}}}};
 }

 else if(name==='Flurry of Blows'){
  const before=next.companionEncounter!,original=before.participants[id];
  for(let strike=0;strike<2;strike++){
   const current=next.companionEncounter!,foe=current.participants[targetId!];
   if(!foe||foe.hp<=0)break;
   const allowed={...next,companionEncounter:{...current,participants:{...current.participants,
    [id]:{...current.participants[id],actionUsed:false}}}};
   const mode=companionAttackRollMode(allowed,id,targetId!);
   const first=roll(random,20),second=mode.attackAdvantage!==mode.attackDisadvantage?roll(random,20):undefined;
   const kept=second===undefined?first:mode.attackAdvantage?Math.max(first,second):Math.min(first,second);
   next=attackCompanion(allowed,id,targetId!,first,5,foe.armorClass??10,
    roll(random,6)+(kept===20?roll(random,6):0),3,'Bludgeoning',5,second);
   const hit=!!next.companionEncounter?.phaseThree?.lastRoll?.hit;
   if(hit&&ally.subclassId==='open-hand'&&
      !next.companionEncounter!.participants[targetId!].conditions.includes('Prone')){
    const dex=phase.scenario.actors.find(a=>a.id===targetId);
    const modifier=dex?Math.floor(((getMonster(dex.profile)?.abilities.dex??10)-10)/2):0;
    if(roll(random,20)+modifier+companionProtectionBonus(campaign.partyAllies?.find(a=>a.id===targetId))<13){
     const battle2=next.companionEncounter!,victim=battle2.participants[targetId!];
     next={...next,companionEncounter:{...battle2,participants:{...battle2.participants,
      [targetId!]:{...victim,conditions:[...victim.conditions,'Prone']}}}};
    }
   }
  }
  const after=next.companionEncounter!;
  next={...next,companionEncounter:{...after,participants:{...after.participants,
   [id]:{...after.participants[id],actionUsed:original.actionUsed}}}};
 }
 else if(name==='Martial Arts'){
  const before=next.companionEncounter!,old=before.participants[id];
  // Allow a distinct Unarmed Strike as a Bonus Action via the existing hit
  // resolver while preserving the previously spent Action afterward.
  const permitted={...next,companionEncounter:{...before,participants:{...before.participants,
   [id]:{...old,actionUsed:false}}}};
  const mode=companionAttackRollMode(permitted,id,targetId!);
  const a=roll(random,20),second=mode.attackAdvantage!==mode.attackDisadvantage?roll(random,20):undefined;
  const kept=second===undefined?a:mode.attackAdvantage?Math.max(a,second):Math.min(a,second);
  next=attackCompanion(permitted,id,targetId!,a,5,target!.armorClass??10,
   roll(random,6)+(kept===20?roll(random,6):0),3,'Bludgeoning',5,second);
  const updated=next.companionEncounter!;
  next={...next,companionEncounter:{...updated,participants:{...updated.participants,
   [id]:{...updated.participants[id],actionUsed:old.actionUsed}}}};
 }
 else if(name==='Rage'){
  const b=next.companionEncounter!,a=b.participants[id];
  next={...next,companionEncounter:{...b,participants:{...b.participants,[id]:{...a,
   damageResistances:[...new Set<DamageType>([...(a.damageResistances??[]),'Bludgeoning','Piercing','Slashing'])]}}}};
 }else if(name==='Action Surge'){
  const b=next.companionEncounter!;
  next={...next,companionEncounter:{...b,participants:{...b.participants,
   [id]:{...b.participants[id],actionUsed:false}}}};
 }else if(name==='Hunter’s Mark'){
  const b=next.companionEncounter!;
  next={...next,companionEncounter:{...b,participants:{...b.participants,
   [id]:{...b.participants[id],concentratingOn:'Hunter’s Mark'}}}};
 }else if(name==='Bardic Inspiration'){
  if(phase.actors[targetId!]?.inspiration)throw Error('This ally already has Bardic Inspiration.');
  next={...next,companionEncounter:{...battle,phaseThree:{...phase,actors:{...phase.actors,
   [targetId!]:{...phase.actors[targetId!],inspiration:1}}}}};
 }else{
  if(name==='Sacred Flame'||name==='Vicious Mockery'){
   const targetProfile=phase.scenario.actors.find(a=>a.id===targetId);
   const scores=targetProfile?(npcAbilityForSave(targetProfile.profile)):{dex:0,wis:0};
   const npc=campaign.partyAllies?.find(a=>a.id===targetId);
   const save=roll(random,20)+(name==='Sacred Flame'?scores.dex+(npc?.classId?npcAbilityIncrease(npc.classId,npc.level??1,'dex'):0):scores.wis)+companionProtectionBonus(npc);
   if(save<13){
    next=damageCompanion(next,targetId!,roll(random,name==='Sacred Flame'?8:6),
     name==='Sacred Flame'?'Radiant':'Psychic');
    if(name==='Vicious Mockery'){
     const b2=next.companionEncounter!,p=b2.phaseThree!;
     next={...next,companionEncounter:{...b2,phaseThree:{...p,actors:{...p.actors,
      [targetId!]:{...p.actors[targetId!],mocked:true}}}}};
    }
   }
  }else{
   const mode=companionAttackRollMode(next,id,targetId!);
   const magicAdvantage=!!state.innateSorcery&&cls==='sorcerer'&&battle.round<=(state.innateExpiresRound??0);
   const advantage=mode.attackAdvantage||magicAdvantage;
   const a=roll(random,20),second=advantage!==mode.attackDisadvantage?roll(random,20):undefined;
   const kept=second===undefined?a:advantage?Math.max(a,second):Math.min(a,second);
   const faces=name==='Produce Flame'?8:10;
   const cantripDamage=roll(random,faces)+(kept===20?roll(random,faces):0);
   next=attackCompanion(next,id,targetId!,a,5,target!.armorClass??10,
    cantripDamage,0,name==='Eldritch Blast'?'Force':'Fire',
    name==='Produce Flame'?60:120,second);
   // 2024 Evoker Potent Cantrip (level 3): missed damaging cantrips still deal half.
   if(ally.subclassId==='evoker'&&level>=3&&
      !next.companionEncounter?.phaseThree?.lastRoll?.hit)
    next=damageCompanion(next,targetId!,Math.floor(cantripDamage/2),'Fire');
  }
 }
 const updated=next.companionEncounter!,current=updated.phaseThree!,used=current.actors[id];
 return {...next,companionEncounter:{...updated,
  participants:{...updated.participants,[id]:{...updated.participants[id],
   ...(free?{}:bonus?{bonusActionUsed:true}:{actionUsed:name==='Action Surge'?false:true})}},
  phaseThree:{...current,actors:{...current.actors,[id]:{
   ...used,
   ...(chosenKey?{classUsed:{...used.classUsed,[chosenKey]:(used.classUsed?.[chosenKey]??0)+cost}}:{}),
   ...(name==='Hunter’s Mark'?{markedTarget:targetId}:{}),
   ...(name==='Rage'?{rageActive:true}:{}),
   ...(name==='Reckless Attack'?{recklessAttack:true}:{}),
   ...(name==='Sacred Weapon'?{sacredWeapon:true}:{}),
   ...(name==='Innate Sorcery'?{innateSorcery:true,innateExpiresRound:updated.round+9}:{}),
   ...((chosenKey==='Spell Slot 1'||chosenKey==='Spell Slot 2')?{spellSlotExpendedThisTurn:true}:{}),
   ...(name==='Action Surge'?{actionSurge:true,attacksThisTurn:0}:{}),
   ...(name==='Divine Smite'?{divineSmiteUsed:true}:{}),
  }}},
  log:[...updated.log,id+' uses '+name+'.']}};
}
function npcAbilityForSave(profile:string):{dex:number;wis:number}{
 const p=(TACTICAL_PROFILES as Record<string,{dex?:number}>)[profile];
 return {dex:p?.dex??0,wis:Math.floor((((getMonster(profile as Parameters<typeof getMonster>[0])?.abilities.wis)??10)-10)/2)};
}
