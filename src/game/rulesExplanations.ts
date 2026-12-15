import type {Campaign} from './campaign';
import {abilityModifier,skillAbility,skillModifier,type Skill} from './checks';

export interface RulesExplanation {
 id:string;
 title:string;
 summary:string;
 facts:string[];
}
/** Read-only audit of deterministic evidence already committed to a campaign.
 * No random rolls, DM calls, rule changes, hidden AC/DC guesses, or state mutation.
 * Missing historical dice provenance is reported rather than reconstructed. */
export function rulesExplanations(campaign:Campaign):RulesExplanation[] {
 const result:RulesExplanation[]=[];
 // Snapshots come from the live deterministic resolver, not parsed DM prose.
 for(const entry of (campaign.combatCalculations??[]).slice(-8).reverse()){
  const dice=entry.dice.join(' / ');
  const used=entry.selected!==undefined?' → selected '+entry.selected:'';
  const sum=entry.modifier===undefined?' = '+entry.total:' '+signed(entry.modifier)+' = '+entry.total;
  const facts=[
   'Saved dice: '+dice+used+sum+'.',
   ...(entry.components??[]).filter(c=>c.value!==0||entry.kind==='saving-throw').map(c=>c.label+': '+signed(c.value)+'.'),
   ...(entry.dc===undefined?[]:['Recorded DC: '+entry.dc+'.']),
   ...(entry.outcome?['Engine result: '+entry.outcome+'.']:[]),
   ...(entry.kind==='attack'?['Enemy Armor Class remains hidden.']:[]),
   'Recorded during the actual action; this explanation never rerolls or changes the result.'
  ];
  result.push({id:'calculation-'+entry.id,title:entry.kind==='attack'?'Recorded attack':entry.kind==='damage'?'Recorded damage':'Recorded saving throw',summary:entry.label+' · '+entry.total,facts});
 }
 const p=campaign.pendingCheck,ch=campaign.character;
 if(p) {
  const skill=Object.prototype.hasOwnProperty.call(skillAbility,p.skill)?p.skill as Skill:null;
  const ability=skill?skillAbility[skill]:null;
  const facts:string[]=['The target DC and success/failure are not available until adjudication.'];
  if(skill&&ability&&ch&&!campaign.pendingSceneCheck?.npcId) {
   const abilityBonus=abilityModifier(ch.scores[ability]);
   const training=ch.expertiseSkills?.includes(skill)?2*ch.proficiencyBonus:ch.proficientSkills.includes(skill)?ch.proficiencyBonus:0;
   facts.unshift(ability.toUpperCase()+' modifier '+signed(abilityBonus)+' + '+(training===2*ch.proficiencyBonus&&training!==0?'expertise':training?'proficiency':'no proficiency')+' '+signed(training)+' = '+signed(skillModifier(ch,skill))+'.');
  }else facts.unshift('The modifier breakdown is not recorded for this actor/check.');
  if(p.dice?.length) {
   const used=p.dice.length===1?p.dice[0]:p.mode==='advantage'?Math.max(...p.dice):p.mode==='disadvantage'?Math.min(...p.dice):undefined;
   if(used!==undefined)facts.unshift('Stored dice: '+p.dice.join(' / ')+'. '+(p.mode==='advantage'?'Higher die selected.':p.mode==='disadvantage'?'Lower die selected.':'Single d20 selected.')+(p.inspirationUsed?' Heroic Inspiration reroll recorded.':''));
   else facts.unshift('Stored dice: '+p.dice.join(' / ')+'. Mode after Lucky is resolved by the check engine.');
  }else facts.unshift('No dice rolled yet.');
  result.push({id:'check',title:'Pending ability check',summary:p.skill+' · '+p.mode+(p.dice?' · dice saved':''),facts});
 }
 // Older successful/unsuccessful checks and manual saving throws only store the
 // final equation as journal text. Reproduce that evidence, without inferring
 // whether it met an undisclosed target or reconstructing historical training.
 const latestRoll=campaign.journal.slice().reverse().find(entry=>
  (entry.kind==='system'||entry.kind==='player')&&
  /(?:saving throw|[A-Za-z ]+):\s*\d+.*[+−-]\d+\s*=\s*\d+/.test(entry.text));
 if(latestRoll){
  result.push({id:'roll',title:'Last recorded check or saving throw',
    summary:'Saved roll equation',facts:[latestRoll.text,
     'This saved equation is the recorded result; its historical bonus components and target DC are not available unless separately recorded.',
     'Success or failure must come from an actual adjudication, not an inferred DC.']});
 }
 const a=campaign.combat?.attack;
 if(a&&(a.total!==undefined||a.damage!==undefined)) {
  const facts:string[]=[];
  const w=a.weaponSnapshot;
  const d20=a.d20;
  if(a.total!==undefined) {
   if(d20!==undefined&&w&&d20+w.attackBonus===a.total)
     facts.push('Attack: saved d20 '+d20+' + recorded attack bonus '+signed(w.attackBonus)+' = '+a.total+'.');
   else facts.push('Recorded attack total: '+a.total+'. Full dice/bonus provenance is not saved for this action.');
   if(a.firstD20!==undefined&&a.secondD20!==undefined)facts.push('Two d20 results recorded: '+a.firstD20+' / '+a.secondD20+'. '+(a.advantage&&a.disadvantage?'Advantage and disadvantage cancel.':a.advantage?'Advantage applied.':a.disadvantage?'Disadvantage applied.':'Selection mode not recorded; no assumption made.'));
  }
  if(a.hit!==undefined)facts.push((a.hit?'Engine recorded a hit.':'Engine recorded a miss.')+' The target AC is not disclosed here.');
  if(a.critical)facts.push('Critical hit recorded by the engine.');
  if(a.damage!==undefined) {
   const weapon=a.weaponDamageRolls??[],sneak=a.sneakAttackRolls??[];
   const subtotal=[...weapon,...sneak].reduce((n,v)=>n+v,0);
   if(weapon.length&&w&&subtotal+w.damageModifier===a.damage){
    facts.push('Damage: weapon dice '+weapon.join(' + ')+(sneak.length?' + Sneak Attack '+sneak.join(' + '):'')+' + modifier '+signed(w.damageModifier)+' = '+a.damage+'.');
   }else facts.push('Recorded damage: '+a.damage+'. Full dice/modifier breakdown is not preserved for this action.');
  }
  result.push({id:'attack',title:'Last attack',summary:(w?.name??a.weapon??'Attack')+' · '+(a.hit===undefined?'in progress':a.hit?'hit':'miss')+(a.damage===undefined?'':' · '+a.damage+' damage'),facts});
 }
 const save=campaign.combat?.lastSpellSave;
 if(save){
  result.push({id:'spell-save',title:'Spell saving throw',summary:save.spell+' · '+(save.success?'saved':'failed'),facts:[
   'Recorded d20 '+save.roll+'; total '+save.total+' vs recorded DC '+save.dc+'.',
   'Result: '+(save.success?'successful save':'failed save')+'.',
   ...(save.damage===undefined?['No resolved damage recorded for this saving throw.']:['Resolved damage: '+save.damage+'.']),
   'The enemy modifier is not separately recorded; no modifier is inferred.'
  ]});
 }
 const effects=campaign.spellEffects??[];
 const concentration=campaign.concentration;
 if(effects.length||concentration||ch?.spellSlots){
  const last=effects.at(-1),slots=ch?.spellSlots;
  const facts=[
   ...(last?['Latest saved effect: '+last.spell+' · '+(last.status==='awaiting-adjudication'?'awaiting DM adjudication':'active')+'.']:[]),
   ...(concentration?['Currently concentrating on '+concentration.spell+'.']:[]),
   ...(slots?['Level 1 slots: '+slots.usedLevel1+' expended of '+slots.level1+' recorded.']:[]),
   'Spell descriptions and recorded resource use do not imply that a target failed a save or that an effect succeeded.'
  ];
  result.push({id:'magic',title:'Spellcasting and resources',summary:last?.spell??concentration?.spell??'Spell-slot record',facts});
 }
 if((campaign.xpAwards?.length??0)>0){
  const last=campaign.xpAwards!.at(-1)!;
  result.push({id:'xp',title:'Earned experience',summary:'+'+last.amount+' XP · '+last.reason,facts:[
   'Recorded award: '+last.amount+' XP — '+last.reason+'.',
   'Total campaign XP: '+(campaign.xp??0)+'.',
   'The award is a persisted engine record, not a DM-estimated reward. Repeated award IDs are ignored by the awarding engine.'
  ]});
 }
 return result;
}
const signed=(n:number)=>n>=0?'+'+n:'−'+Math.abs(n);
