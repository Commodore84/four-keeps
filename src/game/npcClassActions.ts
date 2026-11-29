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
  'Rage':['barbarian'],'Second Wind':['fighter'],'Action Surge':['fighter'],
  'Lay on Hands':['paladin'],'Healing Word':['bard','cleric','druid'],
  'Cure Wounds':['bard','cleric','druid','paladin','ranger'],
  'Fire Bolt':['wizard','sorcerer'],'Eldritch Blast':['warlock'],
  'Produce Flame':['druid'],'Sacred Flame':['cleric'],'Vicious Mockery':['bard'],
  'Hunter’s Mark':['ranger'],'Divine Smite':['paladin'],'Bardic Inspiration':['bard'],
  'Martial Arts':['monk'], 'Patient Defense':['monk'], 'Divine Spark':['cleric'], 'Innate Sorcery':['sorcerer']
 };
 if(!allowed[name]?.includes(cls))throw Error('Unverified NPC class action.');
 if((['Divine Smite','Action Surge','Patient Defense','Divine Spark'].includes(name))&&level<2)throw Error('This NPC class action unlocks at level two.');
 const bonus=['Rage','Second Wind','Lay on Hands','Healing Word','Hunter’s Mark','Divine Smite','Bardic Inspiration','Martial Arts','Patient Defense','Innate Sorcery'].includes(name);
 if(bonus?actor.bonusActionUsed:actor.actionUsed&&name!=='Action Surge')throw Error('This NPC already spent that action.');
 if(name==='Action Surge'&&(!actor.actionUsed||state.actionSurge))throw Error('Action Surge requires a spent action and is once per turn.');
 const cap=npcClassResourceCaps(cls,level);
 const key=({
  Rage:'Rage','Second Wind':'Second Wind','Action Surge':'Action Surge',
  'Lay on Hands':'Lay on Hands','Healing Word':'Spell Slot 1','Cure Wounds':'Spell Slot 1',
  'Hunter’s Mark':'Spell Slot 1','Divine Smite':'Spell Slot 1',
  'Bardic Inspiration':'Bardic Inspiration','Patient Defense':'Focus Point','Divine Spark':'Channel Divinity','Innate Sorcery':'Innate Sorcery'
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
 if(['Healing Word','Cure Wounds','Lay on Hands','Bardic Inspiration'].includes(name)&&
  (!target||!allied||!inRange(name==='Healing Word'||name==='Bardic Inspiration'?60:5)))
  throw Error('Choose a legal allied target in range.');
 if(name==='Bardic Inspiration'&&(targetId==='nighthawk'||targetId===id||target?.hp===0))
  throw Error('Player Bardic Inspiration resolution is not yet supported.');
 if(['Fire Bolt','Eldritch Blast','Produce Flame','Sacred Flame','Vicious Mockery','Hunter’s Mark'].includes(name)&&
  (!target||allied||target.hp<=0||!inRange(name==='Hunter’s Mark'?90:name==='Produce Flame'||name==='Sacred Flame'||name==='Vicious Mockery'?60:120)))
  throw Error('Choose a living enemy in range.');
 if(name==='Rage'&&state.rageActive)throw Error('This Barbarian is already raging.');
 if(name==='Divine Smite'&&(!target||allied||!phase.lastRoll?.hit||
  phase.lastRoll.actor!==id||phase.lastRoll.target!==targetId||!inRange(5)||state.divineSmiteUsed))
  throw Error('Divine Smite requires the Paladin’s latest successful melee hit.');
 if(name==='Second Wind'&&targetId!==undefined&&targetId!==id)throw Error('Second Wind only heals its user.');
 if(name==='Divine Spark'&&(!target||!inRange(30)||target.hp<=0))
  throw Error('Divine Spark needs a creature in range.');
 if(name==='Innate Sorcery'&&state.innateSorcery)throw Error('Innate Sorcery is already active.');

 if(name==='Martial Arts'&&(!target||allied||!inRange(5)||target.hp<=0))
  throw Error('Martial Arts requires a living hostile target within 5 feet.');
 let next=campaign;
 if(name==='Second Wind')next=healCompanion(next,id,roll(random,10)+level);
 else if(name==='Lay on Hands')next=healCompanion(next,targetId!,cost);
 else if(name==='Healing Word')next=healCompanion(next,targetId!,roll(random,4)+roll(random,4)+3);
 else if(name==='Cure Wounds')next=healCompanion(next,targetId!,roll(random,8)+roll(random,8)+3);
 else if(name==='Divine Smite')next=damageCompanion(next,targetId!,roll(random,8)+roll(random,8),'Radiant');
 else if(name==='Divine Spark'){
  const amount=roll(random,8)+3;
  if(allied)next=healCompanion(next,targetId!,amount);
  else{
   const foe=phase.scenario.actors.find(a=>a.id===targetId);
   const modifier=foe?Math.floor(((getMonster(foe.profile)?.abilities.con??10)-10)/2):0;
   if(roll(random,20)+modifier<13)next=damageCompanion(next,targetId!,amount,'Radiant');
   else next=damageCompanion(next,targetId!,Math.floor(amount/2),'Radiant');
  }
 }
 else if(name==='Innate Sorcery'){
  // The first-wave effect is stored on the combat actor; no spell or damage is invented.
 }
 else if(name==='Patient Defense'){
  const b=next.companionEncounter!,self=b.participants[id];
  next={...next,companionEncounter:{...b,participants:{...b.participants,
   [id]:{...self,disengaged:true,dodging:true}}}};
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
   const save=roll(random,20)+(name==='Sacred Flame'?scores.dex:scores.wis);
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
   next=attackCompanion(next,id,targetId!,a,5,target!.armorClass??10,
    roll(random,faces)+(kept===20?roll(random,faces):0),0,
    name==='Eldritch Blast'?'Force':'Fire',name==='Produce Flame'?60:120,second);
  }
 }
 const updated=next.companionEncounter!,current=updated.phaseThree!,used=current.actors[id];
 return {...next,companionEncounter:{...updated,
  participants:{...updated.participants,[id]:{...updated.participants[id],
   ...(bonus?{bonusActionUsed:true}:{actionUsed:name==='Action Surge'?false:true})}},
  phaseThree:{...current,actors:{...current.actors,[id]:{
   ...used,
   ...(chosenKey?{classUsed:{...used.classUsed,[chosenKey]:(used.classUsed?.[chosenKey]??0)+cost}}:{}),
   ...(name==='Hunter’s Mark'?{markedTarget:targetId}:{}),
   ...(name==='Rage'?{rageActive:true}:{}),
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
