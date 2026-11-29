import {describe,it,expect} from 'vitest';
import {newCampaign,type Campaign} from './campaign';
import {createCharacterDraft} from '../app/CharacterCreator';
import {beginAdventureSession,proposeAdventureEncounter} from './adventureSession';
import {startTacticalEncounter,tacticalPlayerAttack} from './tacticalCombat';
import {
 quickDrawUnifiedWeapons,unifiedHeldWeapons,unifiedLightExtraChoices,recoverImprovisedThrownAtLocation
} from './companionEncounter';

const roll=(faces:number)=>faces===20?15:faces===6?4:2;
type Setup={rogue?:boolean;feat?:boolean;daggers?:number;hands?:{main?:string;off?:string};enemyX?:number;style?:boolean};
function setup(opts:Setup={}):Campaign{
 const base=newCampaign('2024 weapon extensions');
 const draft=createCharacterDraft();
 draft.selections.classChoices={'weapon-mastery':['dagger'],
  'fighting-style':opts.style?['Two-Weapon Fighting']:['Defense']};
 const klass=opts.rogue?'rogue':'fighter';
 const c={...base,character:{...base.character!,classId:klass,level:5,proficiencyBonus:3,
  scores:{...base.character!.scores,str:16,dex:16},weaponProficiencies:['Simple','Martial']},
  characterIdentity:{name:'Combat tester',classId:klass,speciesId:'human',backgroundId:'soldier',
   draftId:'test',pronouns:'',appearance:'',personality:'',backstory:''},
  characterBuild:draft,
  encounterLoadout:{weaponId:'shortsword'},
  importedEarnedFeats:opts.feat?[{name:'Dual Wielder',level:4,legacyApproved:true}]:undefined,
  inventoryLedger:{currency:{CP:0,SP:0,EP:0,GP:0,PP:0},gear:[
   {name:'Shortsword',quantity:1},{name:'Dagger',quantity:opts.daggers??2},
   {name:'Scimitar',quantity:1},{name:'Longsword',quantity:1},{name:'Longbow',quantity:1},
   {name:'Arrows',quantity:20}]},
 };
 const scenario={size:12,objective:'Protect the clearing',actors:[
  {id:'bandit',label:'Bandit',profile:'bandit',side:'enemies',square:{x:opts.enemyX??2,y:1}},
  {id:'guard',label:'Guard',profile:'guard',side:'allies',square:{x:opts.enemyX??2,y:2}}
 ],starts:[{x:1,y:1}],difficult:[],obstacles:[],exits:[]};
 const b=startTacticalEncounter(proposeAdventureEncounter(beginAdventureSession(c),
  'Clearing','action',undefined,scenario),{x:1,y:1},roll).companionEncounter!;
 return {...c,companionEncounter:{...b,order:['nighthawk','bandit','guard'],turnIndex:0,
  weaponHands:opts.hands??{main:'shortsword',off:'dagger'},
  participants:{...b.participants,
   bandit:{...b.participants.bandit,hp:100,maxHp:100,armorClass:10},
   guard:{...b.participants.guard,x:opts.enemyX??2,y:2}}}};
}
const snap=(c:Campaign)=>JSON.parse(JSON.stringify(c)) as Campaign;
const attack=(c:Campaign,id='shortsword')=>tacticalPlayerAttack(c,'bandit',
 {weaponId:id,attackMode:'melee'},roll);
const extra=(c:Campaign,id:string,sneak=false)=>tacticalPlayerAttack(c,'bandit',
 {offhand:true,lightExtraChoiceId:id,sneak},roll);

describe('2024 Dual Wielder Quick Draw',()=>{
 it('draws two physical one-handed weapons for one object interaction and survives reload',()=>{
  const c=setup({feat:true,hands:{}});
  const drawn=quickDrawUnifiedWeapons(c,{kind:'draw',weapons:['shortsword','dagger']});
  expect(unifiedHeldWeapons(drawn)).toEqual({main:'shortsword',off:'dagger'});
  expect(drawn.companionEncounter?.weaponObjectInteractionUsed).toBe(true);
  expect(drawn.companionEncounter?.participants.nighthawk.actionUsed).toBe(false);
  expect(drawn.encounterLoadout?.weaponId).toBe('shortsword');
  expect(unifiedHeldWeapons(snap(drawn))).toEqual({main:'shortsword',off:'dagger'});
  expect(()=>quickDrawUnifiedWeapons(drawn,{kind:'stow'})).toThrow('already spent');
  expect(unifiedHeldWeapons(c)).toEqual({});
 });
 it('stows two weapons without a second free interaction and never removes carried inventory',()=>{
  const c=setup({feat:true});
  const next=quickDrawUnifiedWeapons(c,{kind:'stow'});
  expect(unifiedHeldWeapons(next)).toEqual({});
  expect(next.companionEncounter?.weaponObjectInteractionUsed).toBe(true);
  expect(next.inventoryLedger?.gear).toEqual(c.inventoryLedger?.gear);
  expect(next.companionEncounter?.participants.nighthawk.actionUsed).toBe(false);
 });
 it('rejects a nonexistent feat, shield, heavy weapon or a fabricated second copy',()=>{
  const c=setup({hands:{},feat:false});
  expect(()=>quickDrawUnifiedWeapons(c,{kind:'draw',weapons:['shortsword','dagger']})).toThrow('earned');
  const feat=setup({feat:true,hands:{},daggers:1});
  expect(()=>quickDrawUnifiedWeapons(feat,{kind:'draw',weapons:['dagger','dagger']})).toThrow('copies');
  expect(()=>quickDrawUnifiedWeapons(feat,{kind:'draw',weapons:['longbow','dagger']})).toThrow('two-handed');
  const shield={...feat,encounterLoadout:{...feat.encounterLoadout,shieldId:'shield'}};
  expect(()=>quickDrawUnifiedWeapons(shield,{kind:'draw',weapons:['shortsword','dagger']})).toThrow('Both hands');
  expect(JSON.stringify(feat)).toBe(JSON.stringify(snap(feat)));
 });
 it('uses the paired stow capability during a two-handed Attack without spending the object interaction',()=>{
  const c=setup({feat:true});
  const ranged=tacticalPlayerAttack(c,'bandit',{weaponId:'longbow',attackMode:'ranged'},roll);
  expect(unifiedHeldWeapons(ranged)).toEqual({main:'longbow'});
  expect(ranged.companionEncounter?.weaponObjectInteractionUsed).toBe(true); // A second interaction is still required to draw the bow.
  expect(ranged.companionEncounter?.log.some(l=>l.includes('Quick Draw'))).toBe(true);
 });
});

describe('Dual Wielder paired Attack-action draw',()=>{
 it('draws two owned weapons using only one Attack interaction and preserves the free object interaction',()=>{
  const c=setup({feat:true,hands:{}});
  const result=tacticalPlayerAttack(c,'bandit',{
   weaponId:'shortsword',attackMode:'melee',pairedDrawWeaponId:'dagger'
  },roll);
  expect(unifiedHeldWeapons(result)).toEqual({main:'shortsword',off:'dagger'});
  expect(result.companionEncounter?.weaponObjectInteractionUsed).toBe(false);
  expect(result.companionEncounter?.participants.nighthawk.actionUsed).toBe(true);
  expect(result.companionEncounter?.log.some(line=>line.includes('Quick Draw Attack interaction'))).toBe(true);
  expect(result.encounterLoadout?.weaponId).toBe('shortsword');
  expect(result.inventoryLedger?.gear).toEqual(c.inventoryLedger?.gear);
  expect(unifiedHeldWeapons(snap(result))).toEqual({main:'shortsword',off:'dagger'});
 });
 it('allows two copies of the same weapon only when owned, and never conjures a weapon or ignores a shield',()=>{
  const twin=setup({feat:true,hands:{},daggers:2});
  const valid=tacticalPlayerAttack(twin,'bandit',{
   weaponId:'dagger',attackMode:'melee',pairedDrawWeaponId:'dagger'
  },roll);
  expect(unifiedHeldWeapons(valid)).toEqual({main:'dagger',off:'dagger'});
  for(const c of [setup({feat:true,hands:{},daggers:1}),
    setup({feat:false,hands:{},daggers:2})]){
   const before=JSON.stringify(c);
   expect(()=>tacticalPlayerAttack(c,'bandit',{
    weaponId:'dagger',attackMode:'melee',pairedDrawWeaponId:'dagger'
   },roll)).toThrow();
   expect(JSON.stringify(c)).toBe(before);
  }
  const occupied=setup({feat:true});
  expect(()=>tacticalPlayerAttack(occupied,'bandit',{
   weaponId:'shortsword',attackMode:'melee',pairedDrawWeaponId:'dagger'
  },roll)).toThrow('two free hands');
  const shield={...twin,encounterLoadout:{...twin.encounterLoadout,shieldId:'shield'}};
  expect(()=>tacticalPlayerAttack(shield,'bandit',{
   weaponId:'shortsword',attackMode:'melee',pairedDrawWeaponId:'dagger'
  },roll)).toThrow('two free hands');
 });
});

describe('Physical recovery of ordinary thrown weapons',()=>{
 it('records the landing square and recovers only at reach for one object interaction',()=>{
  const c=setup({enemyX:5,hands:{main:'dagger'},daggers:2});
  const thrown=tacticalPlayerAttack(c,'bandit',{weaponId:'dagger',attackMode:'thrown'},roll);
  const drops=Object.entries(thrown.companionEncounter?.improvisedThrownLocations??{})
   .filter(([key])=>key.startsWith('ordinary:'));
  expect(drops).toHaveLength(1);
  const [key,drop]=drops[0];
  expect(drop).toMatchObject({name:'Dagger',itemId:'dagger',x:5,y:1});
  expect(thrown.inventoryLedger?.gear.find(i=>i.name==='Dagger')?.quantity).toBe(1);
  expect(thrown.companionEncounter?.thrownWeaponsPendingRecovery?.Dagger).toBe(1);
  expect(()=>recoverImprovisedThrownAtLocation(thrown,key)).toThrow('Move within 5 feet');
  const b=thrown.companionEncounter!;
  const near={...thrown,companionEncounter:{...b,participants:{...b.participants,
   nighthawk:{...b.participants.nighthawk,x:4,y:1}}}};
  const recovered=recoverImprovisedThrownAtLocation(snap(near),key);
  expect(recovered.inventoryLedger?.gear.find(i=>i.name==='Dagger')?.quantity).toBe(2);
  expect(recovered.companionEncounter?.thrownWeaponsPendingRecovery?.Dagger).toBe(0);
  expect(recovered.companionEncounter?.improvisedThrownLocations?.[key].recovered).toBe(true);
  expect(recovered.companionEncounter?.weaponObjectInteractionUsed).toBe(true);
  expect(()=>recoverImprovisedThrownAtLocation(recovered,key)).toThrow();
 });
});
describe('2024 Light and Nick with Thrown melee weapons',()=>{
 it('throws a held Nick dagger at 20 feet, tracking ammo and hand occupancy without Bonus Action',()=>{
  // The original Light Attack was made while the opponent was adjacent.
  const melee=setup({enemyX:2,hands:{main:'shortsword',off:'dagger'}});
  const first=attack(melee);
  const positioned={...first,companionEncounter:{...first.companionEncounter!,
   participants:{...first.companionEncounter!.participants,bandit:{...first.companionEncounter!.participants.bandit,x:5,y:1}}}};
  expect(unifiedLightExtraChoices(positioned).find(p=>p.id==='nick:dagger:thrown')?.handPlan.eligible).toBe(true);
  const result=extra(positioned,'nick:dagger:thrown');
  expect(result.companionEncounter?.lightAttack?.used).toBe(true);
  expect(result.companionEncounter?.participants.nighthawk.bonusActionUsed).toBe(false);
  expect(result.inventoryLedger?.gear.find(i=>i.name==='Dagger')?.quantity).toBe(1);
  expect(result.companionEncounter?.thrownWeaponsPendingRecovery?.Dagger).toBe(1);
  expect(unifiedHeldWeapons(result)).toEqual({main:'shortsword',off:undefined});
  expect(unifiedHeldWeapons(snap(result))).toEqual({main:'shortsword',off:undefined});
  expect(result.encounterLoadout?.weaponId).toBe('shortsword');
  expect(()=>extra(result,'nick:dagger:thrown')).toThrow();
 });
 it('supports 20/60 feet at disadvantage and rejects a throw beyond 60 feet',()=>{
  const first=attack(setup({enemyX:2}));
  const at40={...first,companionEncounter:{...first.companionEncounter!,
   participants:{...first.companionEncounter!.participants,bandit:{...first.companionEncounter!.participants.bandit,x:9,y:1}}}};
  const thrown=extra(at40,'nick:dagger:thrown');
  expect(thrown.companionEncounter?.phaseThree?.lastRoll?.mode).toBe('disadvantage');
  const tooFar={...first,companionEncounter:{...first.companionEncounter!,
   participants:{...first.companionEncounter!.participants,bandit:{...first.companionEncounter!.participants.bandit,x:15,y:1}}}};
  const before=JSON.stringify(tooFar);
  expect(()=>extra(tooFar,'nick:dagger:thrown')).toThrow('outside');
  expect(JSON.stringify(tooFar)).toBe(before);
 });
 it('throws a second physical dagger without consuming the first held dagger',()=>{
  const first=attack(setup({daggers:2,hands:{main:'dagger',off:'dagger'}}),'dagger');
  const thrown=extra(first,'nick:dagger:thrown');
  expect(unifiedHeldWeapons(thrown)).toEqual({main:'dagger',off:undefined});
  expect(thrown.inventoryLedger?.gear.find(i=>i.name==='Dagger')?.quantity).toBe(1);
 });
 it('throws two physically distinct daggers in the same Attack action, without inventing a third',()=>{
  const initial=setup({daggers:2,hands:{main:'dagger',off:'dagger'}});
  const first=tacticalPlayerAttack(initial,'bandit',{weaponId:'dagger',attackMode:'thrown'},roll);
  expect(first.companionEncounter?.lightAttack).toMatchObject({primaryId:'dagger',primaryThrown:true});
  expect(first.inventoryLedger?.gear.find(i=>i.name==='Dagger')?.quantity).toBe(1);
  expect(unifiedHeldWeapons(first)).toEqual({main:'dagger',off:undefined});
  const follow=unifiedLightExtraChoices(first).find(choice=>choice.id==='nick:dagger:thrown');
  expect(follow?.handPlan.eligible).toBe(true);
  const second=extra(first,'nick:dagger:thrown');
  expect(second.inventoryLedger?.gear.find(i=>i.name==='Dagger')?.quantity).toBe(0);
  expect(second.companionEncounter?.thrownWeaponsPendingRecovery?.Dagger).toBe(2);
  expect(unifiedHeldWeapons(second)).toEqual({main:undefined,off:undefined});
  expect(second.companionEncounter?.participants.nighthawk.bonusActionUsed).toBe(false);
  expect(()=>extra(second,'nick:dagger:thrown')).toThrow();
 });
 it('a Bonus Action Light throw still spends the Bonus Action and a single recovered weapon',()=>{
  const first=attack(setup({daggers:2,hands:{main:'shortsword',off:'dagger'}}));
  const thrown=extra(first,'light-bonus:dagger:thrown');
  expect(thrown.companionEncounter?.participants.nighthawk.bonusActionUsed).toBe(true);
  expect(thrown.companionEncounter?.lightAttack?.used).toBe(true);
  expect(thrown.companionEncounter?.thrownWeaponsPendingRecovery?.Dagger).toBe(1);
 });
});

describe('Rogue Sneak Attack on the physically selected Light extra',()=>{
 it('allows a held dagger Nick attack to deliver Sneak Attack once and retain fighting-style rules',()=>{
  const first=attack(setup({rogue:true}));
  const result=extra(first,'nick:dagger',true);
  expect(result.companionEncounter?.participants.nighthawk.rogueSneakUsed).toBe(true);
  expect(result.companionEncounter?.lightAttack?.used).toBe(true);
  expect(result.companionEncounter?.participants.nighthawk.bonusActionUsed).toBe(false);
  expect(result.encounterLoadout?.weaponId).toBe('shortsword');
  expect(unifiedHeldWeapons(result)).toEqual({main:'shortsword',off:'dagger'});
  expect(()=>extra(result,'nick:dagger',true)).toThrow();
 });
 it('Rogue can deliver Sneak Attack on a thrown Light extra without free imaginary weapons',()=>{
  const first=attack(setup({rogue:true,daggers:1}));
  // Throw from 10 feet: throwing adjacent to a hostile would impose Disadvantage.
  const b=first.companionEncounter!;
  const positioned={...first,companionEncounter:{...b,participants:{...b.participants,
   bandit:{...b.participants.bandit,x:3,y:1},guard:{...b.participants.guard,x:3,y:2}}}};
  const thrown=extra(positioned,'nick:dagger:thrown',true);
  expect(thrown.companionEncounter?.participants.nighthawk.rogueSneakUsed).toBe(true);
  expect(thrown.companionEncounter?.thrownWeaponsPendingRecovery?.Dagger).toBe(1);
  expect(thrown.inventoryLedger?.gear.find(i=>i.name==='Dagger')?.quantity).toBe(0);
  expect(unifiedHeldWeapons(thrown).off).toBeUndefined();
 });
 it('rejects unearned Sneak Attack without an eligible ally or advantage, leaving state unchanged',()=>{
  const first=attack(setup({rogue:true}));
  const b=first.companionEncounter!;
  const noAlly={...first,companionEncounter:{...b,
   participants:{...b.participants,guard:{...b.participants.guard,x:9,y:9}}}};
  const before=JSON.stringify(noAlly);
  expect(()=>extra(noAlly,'nick:dagger',true)).toThrow('advantage or an adjacent eligible ally');
  expect(JSON.stringify(noAlly)).toBe(before);
 });
});
