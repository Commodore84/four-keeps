import {describe,it,expect} from 'vitest';
import {createCharacterDraft} from '../app/CharacterCreator';
import {beginAdventureSession,proposeAdventureEncounter} from './adventureSession';
import {newCampaign,type Campaign} from './campaign';
import {
 unifiedHeldWeapons,unifiedLightExtraChoices,
 endCompanionTurn
} from './companionEncounter';
import {tacticalPlayerAttack,startTacticalEncounter} from './tacticalCombat';

const dice=(faces:number)=>faces===20?15:3;
function fighter(options:{style?:boolean;feat?:boolean;nick?:boolean;daggers?:number;
 level?:number;heldMain?:string;heldOff?:string}={}):Campaign{
 const base=newCampaign('2024 Light Nick and Dual Wielder');
 const draft=createCharacterDraft();
 draft.selections.classChoices={
  'weapon-mastery':options.nick===false?['shortsword']:['scimitar','dagger'],
  'fighting-style':options.style?['Two-Weapon Fighting']:['Defense'],
 };
 const c={
  ...base,character:{...base.character!,classId:'fighter',level:options.level??5,proficiencyBonus:3,
   scores:{...base.character!.scores,str:16,dex:16},weaponProficiencies:['Simple','Martial']},
  characterIdentity:{name:'Two-hand test',classId:'fighter',speciesId:'human',backgroundId:'soldier',
   draftId:'test',pronouns:'',appearance:'',personality:'',backstory:''},
  characterBuild:draft,
  encounterLoadout:{weaponId:'shortbow'},
  inventoryLedger:{currency:{CP:0,SP:0,EP:0,GP:0,PP:0},gear:[
   {name:'Shortbow',quantity:1},{name:'Arrows',quantity:20},
   {name:'Shortsword',quantity:1},{name:'Scimitar',quantity:1},
   {name:'Dagger',quantity:options.daggers??1},{name:'Longsword',quantity:1}
  ]},
  importedEarnedFeats:options.feat?[{level:4,name:'Dual Wielder',legacyApproved:true}]:undefined,
 };
 const scenario={size:8,objective:'Defend the bridge',actors:[
  {id:'bandit',label:'Bandit',profile:'bandit',side:'enemies',square:{x:2,y:1}},
  {id:'guard',label:'Watchguard',profile:'guard',side:'allies',square:{x:6,y:6}}
 ],starts:[{x:1,y:1}],difficult:[],obstacles:[],exits:[]};
 const pending=proposeAdventureEncounter(beginAdventureSession(c),'Bandit','action',undefined,scenario);
 const initialized=startTacticalEncounter(pending,{x:1,y:1},dice);
 const battle=initialized.companionEncounter!;
 return {...initialized,companionEncounter:{...battle,
  order:['nighthawk','bandit','guard'],turnIndex:0,
  participants:{...battle.participants,bandit:{...battle.participants.bandit,hp:200,maxHp:200,armorClass:10}},
  weaponHands:{main:options.heldMain??'shortsword',off:options.heldOff??'scimitar'}}};
}
const primary=(c:Campaign,id='shortsword')=>tacticalPlayerAttack(c,'bandit',{weaponId:id,attackMode:'melee'},dice);
const followup=(c:Campaign,id:string)=>tacticalPlayerAttack(c,'bandit',
 {offhand:true,lightExtraChoiceId:id},dice);
const opts=(c:Campaign)=>unifiedLightExtraChoices(c);
const persist=(c:Campaign)=>JSON.parse(JSON.stringify(c)) as Campaign;

describe('2024 Light, Nick, Dual Wielder and Fighting Style on the actual held weapons',()=>{
 it('Nick uses one Light attack inside Attack action, while Dual Wielder provides a separate bonus strike',()=>{
  const c=primary(fighter({style:true,feat:true}));
  expect(c.encounterLoadout?.weaponId).toBe('shortbow');
  const choices=opts(c);
  expect(choices.some(x=>x.id==='nick:scimitar'&&x.handPlan.eligible)).toBe(true);
  expect(choices.some(x=>x.id==='dual-wielder:scimitar'&&x.handPlan.eligible)).toBe(true);
  expect(choices.find(x=>x.id==='nick:scimitar')?.damageModifier).toBe(3);
  const nick=followup(c,'nick:scimitar');
  expect(nick.companionEncounter?.lightAttack).toMatchObject({primaryId:'shortsword',used:true});
  expect(nick.companionEncounter?.participants.nighthawk.bonusActionUsed).toBe(false);
  expect(opts(nick).some(x=>x.kind==='nick'||x.kind==='light-bonus')).toBe(false);
  const bonus=followup(persist(nick),'dual-wielder:scimitar');
  expect(bonus.companionEncounter?.lightAttack?.dualWielderUsed).toBe(true);
  expect(bonus.companionEncounter?.participants.nighthawk.bonusActionUsed).toBe(true);
  expect(opts(bonus).some(x=>x.kind==='dual-wielder')).toBe(false);
  expect(bonus.encounterLoadout?.weaponId).toBe('shortbow');
  expect(unifiedHeldWeapons(bonus)).toEqual({main:'shortsword',off:'scimitar'});
  expect(bonus.companionEncounter?.participants.nighthawk.primaryAttacks).toBe(1);
 });
 it('without Nick, a Light bonus attack spends the Bonus Action and excludes a second feat bonus',()=>{
  const c=primary(fighter({feat:true,nick:false}));
  expect(opts(c).some(x=>x.kind==='nick')).toBe(false);
  const extra=followup(c,'light-bonus:scimitar');
  expect(extra.companionEncounter?.participants.nighthawk.bonusActionUsed).toBe(true);
  expect(extra.companionEncounter?.lightAttack?.used).toBe(true);
  expect(opts(extra).some(x=>x.kind==='dual-wielder')).toBe(false);
 });
 it('Two-Weapon Fighting style adds ability modifier only to eligible extra attacks',()=>{
  const base=primary(fighter());
  expect(opts(base).find(x=>x.id==='nick:scimitar')?.damageModifier).toBe(0);
  expect(opts(primary(fighter({style:true}))).find(x=>x.id==='nick:scimitar')?.damageModifier).toBe(3);
  const noStyle=followup(base,'nick:scimitar');
  const style=followup(primary(fighter({style:true})),'nick:scimitar');
  expect(style.companionEncounter!.participants.bandit.hp).toBeLessThan(noStyle.companionEncounter!.participants.bandit.hp);
 });
 it('Dual Wielder can use a different non-Light one-handed melee weapon without Nick',()=>{
  const first=primary(fighter({feat:true,style:true,nick:false,heldMain:'shortsword',heldOff:'longsword'}));
  const selected=opts(first).find(x=>x.id==='dual-wielder:longsword');
  expect(selected).toBeDefined();
  expect(selected?.handPlan.eligible).toBe(true);
  expect(selected?.damageDice).toBe('1d8');
  expect(selected?.damageModifier).toBe(3);
  const second=followup(first,'dual-wielder:longsword');
  expect(second.companionEncounter?.participants.nighthawk.bonusActionUsed).toBe(true);
  expect(second.companionEncounter?.lightAttack?.dualWielderUsed).toBe(true);
  expect(second.companionEncounter?.lightAttack?.used).toBeUndefined();
  expect(unifiedHeldWeapons(second)).toEqual({main:'shortsword',off:'longsword'});
 });
 it('does not offer Dual Wielder without the actually earned feat, or allow the same single weapon twice',()=>{
  const c=primary(fighter());
  expect(opts(c).some(x=>x.kind==='dual-wielder')).toBe(false);
  const one=primary(fighter({heldMain:'dagger',heldOff:'',daggers:1}),'dagger');
  expect(opts(one).some(x=>x.itemId==='dagger')).toBe(false);
  const two=primary(fighter({heldMain:'dagger',heldOff:'',daggers:2}),'dagger');
  const nick=opts(two).find(x=>x.id==='nick:dagger');
  expect(nick?.handPlan.eligible).toBe(true);
  expect(nick?.handPlan.interactions).toContain('draw Dagger (Attack interaction)');
  const resolved=followup(two,'nick:dagger');
  expect(unifiedHeldWeapons(resolved)).toEqual({main:'dagger',off:'dagger'});
  expect(resolved.inventoryLedger?.gear.find(row=>row.name==='Dagger')?.quantity).toBe(2);
 });
 it('rejects unavailable draws without modifying inventory, action or hand state',()=>{
  const first=primary(fighter({heldMain:'shortsword',heldOff:'longsword',nick:true}));
  const choice=opts(first).find(x=>x.id==='nick:scimitar');
  expect(choice).toBeDefined();
  expect(choice?.handPlan.eligible).toBe(true); // Nick may stow+draw by Attack + object interaction.
  const taken={...first,companionEncounter:{...first.companionEncounter!,weaponObjectInteractionUsed:true}};
  expect(opts(taken).find(x=>x.id==='nick:scimitar')?.handPlan.eligible).toBe(false);
  const before=JSON.stringify(taken);
  expect(()=>followup(taken,'nick:scimitar')).toThrow();
  expect(JSON.stringify(taken)).toBe(before);
 });
 it('cannot use Nick multiple times through Fighter Extra Attack or Action Surge',()=>{
  const base=primary(fighter({style:true}));
  const once=followup(base,'nick:scimitar');
  const again=tacticalPlayerAttack(once,'bandit',{weaponId:'shortsword',attackMode:'melee'},dice);
  expect(again.companionEncounter?.lightAttack?.used).toBe(true);
  expect(opts(again).some(x=>x.kind==='nick')).toBe(false);
  expect(()=>followup(again,'nick:scimitar')).toThrow();
  expect(again.companionEncounter?.participants.nighthawk.primaryAttacks).toBe(2);
 });
 it('does not restore a spent Light extra until the next player turn',()=>{
  const once=followup(primary(fighter()),'nick:scimitar');
  const ended=endCompanionTurn(once,'nighthawk');
  const afterBandit=endCompanionTurn(ended,'bandit');
  const newTurn=endCompanionTurn(afterBandit,'guard');
  expect(newTurn.companionEncounter?.lightAttack).toBeUndefined();
  expect(newTurn.companionEncounter?.participants.nighthawk.bonusActionUsed).toBe(false);
 });
 it('requires a Light Attack action before any extra attack, even with Dual Wielder',()=>{
  const c=fighter({feat:true,heldMain:'shortbow',heldOff:''});
  expect(opts(c)).toHaveLength(0);
  expect(()=>followup(c,'dual-wielder:scimitar')).toThrow();
  const afterBow=tacticalPlayerAttack(c,'bandit',{weaponId:'shortbow',attackMode:'ranged'},dice);
  expect(opts(afterBow)).toHaveLength(0);
 });
});
