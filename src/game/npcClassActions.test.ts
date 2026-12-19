import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {beginAdventureSession,proposeAdventureEncounter} from './adventureSession';
import {recruitPartyAlly,advancePartyAlly,restorePartyAllyResources} from './partyAllies';
import {npcClassResourceCaps,npcLevelHp} from './npcClassResources';
import {npcSubclassForClass} from './npcSubclasses';
import {executeDmTactics,finishTacticalEncounter,startTacticalEncounter,tacticalEndTurn,tacticalAction} from './tacticalCombat';
import {performNpcClassAction} from './npcClassActions';
import {npcDecisionBrief} from './partyAutonomy';
import {damageCompanion,companionAttackRollMode} from './companionEncounter';
const now='2026-11-29T14:00:00Z',dice=(faces:number)=>Math.min(12,faces);
function setup(cls:'fighter'|'cleric'|'bard'|'barbarian'|'ranger'|'paladin'|'warlock'|'rogue'|'monk'|'wizard'|'sorcerer'|'druid'|'ranger',level=1){
 const c=newCampaign('NPC mechanics','npc-mechanics',now);
 const named={...c,...(level>3?{character:{...c.character!,level}}:{}),characterIdentity:{name:'Nighthawk',classId:'rogue',speciesId:'elf',backgroundId:'wayfarer',draftId:'draft',pronouns:'',appearance:'',personality:'',backstory:''}};
 let party=recruitPartyAlly(named,{id:'ally-12345',name:'Mara',classId:cls,membership:level>3?'permanent':'temporary'},true,now);
 if(level>3)party=advancePartyAlly(party,'ally-12345',true,npcSubclassForClass(cls)[0].id);
 else for(let i=1;i<level;i++)party=advancePartyAlly(party,'ally-12345',true,i===2?npcSubclassForClass(cls)[0].id:undefined);
 const scene={size:8,objective:'NPC testing',starts:[{x:1,y:1}],obstacles:[],difficult:[],cover:[],exits:[{x:0,y:1}],
  actors:[{id:'rat',label:'Giant rat',profile:'giant-rat' as const,side:'enemies' as const,square:{x:5,y:1}}]};
 const ready=proposeAdventureEncounter(beginAdventureSession(party,now),'Giant rat','npc-test',now,scene);
 let active=startTacticalEncounter(ready,{x:1,y:1},dice);
 for(let i=0;i<3&&active.companionEncounter!.order[active.companionEncounter!.turnIndex]!=='ally-12345';i++){
  const a=active.companionEncounter!.order[active.companionEncounter!.turnIndex];
  active=a==='nighthawk'?tacticalEndTurn(active,dice):executeDmTactics(active,[{kind:'end',actor:a}],dice);
 }
 expect(active.companionEncounter!.order[active.companionEncounter!.turnIndex]).toBe('ally-12345');
 return active;
}
describe('level 1–3 NPC class actions and resources',()=>{
 it('advances to levels 2 and 3 with 2024 hit die gains, no overflow, and validates saves',()=>{
  const c=setup('fighter');
  const base=c.partyAllies![0];
  expect(base.level).toBe(1);
  expect(npcLevelHp('fighter',2)).toBe(base.maxHp+8);
  expect(npcClassResourceCaps('fighter',1)).toEqual({'Second Wind':2});
  const unstarted=newCampaign('New','any');
  expect(()=>advancePartyAlly(unstarted,'missing',true)).toThrow();
  const level2=advancePartyAlly({...c,companionEncounter:undefined,adventureSession:undefined},base.id,true);
  expect(level2.partyAllies?.[0].level).toBe(2);
  const level3=advancePartyAlly(level2,base.id,true,'champion');
  expect(level3.partyAllies?.[0].level).toBe(3);
  expect(isCampaign(JSON.parse(JSON.stringify(level3)))).toBe(true);
  expect(()=>advancePartyAlly(level3,base.id,true)).toThrow();
 });
 it('Fighter Second Wind consumes bonus action and uses; Action Surge unlocks at level two',()=>{
  const c=setup('fighter');
  const first=performNpcClassAction(c,'ally-12345','Second Wind',undefined,dice);
  expect(first.companionEncounter!.participants['ally-12345'].bonusActionUsed).toBe(true);
  expect(first.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Second Wind']).toBe(1);
  expect(()=>performNpcClassAction(first,'ally-12345','Second Wind',undefined,dice)).toThrow();
  expect(()=>performNpcClassAction(c,'ally-12345','Action Surge',undefined,dice)).toThrow();
 });
 it('Cleric Healing Word spends a slot and heals within 60 feet without spending the Action',()=>{
  const c=setup('cleric');
  const battle=c.companionEncounter!;
  const lowered={...c,companionEncounter:{...battle,participants:{...battle.participants,nighthawk:{...battle.participants.nighthawk,hp:5}}}};
  const healed=executeDmTactics(lowered,[{kind:'class-action',actor:'ally-12345',name:'Healing Word',target:'nighthawk'}],dice);
  expect(healed.companionEncounter!.participants.nighthawk.hp).toBeGreaterThan(5);
  expect(healed.companionEncounter!.participants['ally-12345'].bonusActionUsed).toBe(true);
  expect(healed.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Spell Slot 1']).toBe(1);
  expect(()=>executeDmTactics(healed,[{kind:'class-action',actor:'ally-12345',name:'Healing Word',target:'nighthawk'}],dice)).toThrow();
 });
 it('Barbarian Rage spends a use, grants physical resistance, and never heals the player',()=>{
  const c=setup('barbarian');
  const rage=executeDmTactics(c,[{kind:'class-action',actor:'ally-12345',name:'Rage'}],dice);
  expect(rage.companionEncounter!.participants['ally-12345'].damageResistances).toEqual(expect.arrayContaining(['Bludgeoning','Slashing','Piercing']));
  expect(rage.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.Rage).toBe(1);
 });
 it('Warlock cantrip deals actual typed damage via the shared attack resolution',()=>{
  const c=setup('warlock');
  const attack=executeDmTactics(c,[{kind:'class-action',actor:'ally-12345',name:'Eldritch Blast',target:'rat'}],dice);
  expect(attack.companionEncounter!.participants.rat.hp).toBeLessThan(c.companionEncounter!.participants.rat.hp);
  expect(attack.companionEncounter!.participants['ally-12345'].actionUsed).toBe(true);
  expect(()=>executeDmTactics(attack,[{kind:'class-action',actor:'ally-12345',name:'Eldritch Blast',target:'rat'}],dice)).toThrow();
 });
 it('Paladin Lay on Hands has a bounded pool; remaining resources survive the encounter',()=>{
  const c=setup('paladin');
  const healed=performNpcClassAction(c,'ally-12345','Lay on Hands','ally-12345',dice,3);
  expect(healed.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Lay on Hands']).toBe(3);
  const over={...healed,companionEncounter:{...healed.companionEncounter!,participants:{...healed.companionEncounter!.participants,rat:{...healed.companionEncounter!.participants.rat,hp:0}}}};
  const end=finishTacticalEncounter(over,'victory');
  expect(end.partyAllies?.[0].resourceUsed?.['Lay on Hands']).toBe(3);
  const rest=restorePartyAllyResources(end,'ally-12345',true);
  expect(rest.partyAllies?.[0].resourceUsed).toEqual({});
 });
 it('Ranger receives two free 2024 Favored Enemy marks before spending spell slots',()=>{
  const c=setup('ranger');
  const marked=executeDmTactics(c,[{kind:'class-action',actor:'ally-12345',name:'Hunter’s Mark',target:'rat'}],dice);
  expect(marked.companionEncounter?.phaseThree?.actors['ally-12345'].classUsed?.['Favored Enemy']).toBe(1);
  expect(marked.companionEncounter?.phaseThree?.actors['ally-12345'].classUsed?.['Spell Slot 1']).toBeUndefined();
  const attacked=executeDmTactics(marked,[{kind:'attack',actor:'ally-12345',target:'rat',weaponName:'Longbow'}],dice);
  expect(attacked.companionEncounter?.phaseThree?.lastRoll?.hit).toBe(true);
  expect(attacked.companionEncounter!.participants.rat.hp).toBe(0);
 });
 it('Life Preserve Life uses Channel Divinity, heals only to half HP, and rejects the wrong subclass',()=>{
  const c=setup('cleric',3),b=c.companionEncounter!;
  const hurt={...c,companionEncounter:{...b,participants:{...b.participants,nighthawk:{...b.participants.nighthawk,hp:1,maxHp:30}}}};
  const used=performNpcClassAction(hurt,'ally-12345','Preserve Life','nighthawk',dice);
  expect(used.companionEncounter!.participants.nighthawk.hp).toBe(15);
  expect(used.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Channel Divinity']).toBe(1);
  expect(()=>performNpcClassAction(used,'ally-12345','Preserve Life','rat',dice)).toThrow();
  const wrong={...hurt,partyAllies:hurt.partyAllies!.map(a=>({...a,subclassId:undefined}))};
  expect(()=>performNpcClassAction(wrong,'ally-12345','Preserve Life','nighthawk',dice)).toThrow();
 });
 it('Land Druid spends Wild Shape on Land’s Aid and heals a nearby injured ally',()=>{
  const c=setup('druid',3),b=c.companionEncounter!;
  const spread={...c,companionEncounter:{...b,participants:{...b.participants,
   rat:{...b.participants.rat,maxHp:80,hp:80},
   nighthawk:{...b.participants.nighthawk,x:b.participants.rat.x-1,y:b.participants.rat.y,hp:10,maxHp:30}}}};
  const cast=performNpcClassAction(spread,'ally-12345','Land’s Aid','rat',dice);
  expect(cast.companionEncounter!.participants.rat.hp).toBeLessThan(80);
  expect(cast.companionEncounter!.participants.nighthawk.hp).toBe(22);
  expect(cast.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Wild Shape']).toBe(1);
  expect(()=>performNpcClassAction(cast,'ally-12345','Land’s Aid','rat',dice)).toThrow();
  const plain={...spread,partyAllies:spread.partyAllies!.map(a=>({...a,subclassId:undefined}))};
  expect(()=>performNpcClassAction(plain,'ally-12345','Land’s Aid','rat',dice)).toThrow();
 });
 it('level-three Draconic Sorcerer begins combat with its unarmored scales AC',()=>{
  expect(setup('sorcerer',2).companionEncounter!.participants['ally-12345'].armorClass).toBe(12);
  expect(setup('sorcerer',3).companionEncounter!.participants['ally-12345'].armorClass).toBe(15);
 });
 it('Evoker Potent Cantrip deals half Fire Bolt damage on a miss at level three',()=>{
  const c=setup('wizard',3),b=c.companionEncounter!;
  const prepared={...c,companionEncounter:{...b,participants:{...b.participants,rat:{...b.participants.rat,maxHp:100,hp:100,armorClass:40}}}};
  const noSubclass={...prepared,partyAllies:prepared.partyAllies!.map(a=>({...a,subclassId:undefined}))};
  const evoker=performNpcClassAction(prepared,'ally-12345','Fire Bolt','rat',dice);
  const plain=performNpcClassAction(noSubclass,'ally-12345','Fire Bolt','rat',dice);
  expect(evoker.companionEncounter!.phaseThree!.lastRoll?.hit).toBe(false);
  expect(evoker.companionEncounter!.participants.rat.hp).toBe(95);
  expect(plain.companionEncounter!.participants.rat.hp).toBe(100);
 });
 it('Champion natural 19 is a critical and doubles weapon dice, unlike non-Champion',()=>{
  const c=setup('fighter',3),b=c.companionEncounter!;
  const ready={...c,companionEncounter:{...b,participants:{...b.participants,rat:{...b.participants.rat,maxHp:100,hp:100,x:b.participants['ally-12345'].x+1,y:b.participants['ally-12345'].y}}}};
  const other={...ready,partyAllies:ready.partyAllies!.map(a=>({...a,subclassId:undefined}))};
  const nineteen=(faces:number)=>faces===20?19:Math.min(faces,6);
  const action=[{kind:'attack' as const,actor:'ally-12345',target:'rat',weaponName:'Longsword'}];
  const champion=executeDmTactics(ready,action,nineteen),normal=executeDmTactics(other,action,nineteen);
  expect(champion.companionEncounter!.phaseThree!.lastRoll?.critical).toBe(true);
  expect(normal.companionEncounter!.phaseThree!.lastRoll?.critical).toBe(false);
  expect(champion.companionEncounter!.participants.rat.hp).toBeLessThan(normal.companionEncounter!.participants.rat.hp);
 });
 it('Hunter Colossus Slayer adds damage against injured foes and not full-health foes',()=>{
  const c=setup('ranger',3),b=c.companionEncounter!;
  const prepared={...c,companionEncounter:{...b,participants:{...b.participants,rat:{...b.participants.rat,maxHp:100,hp:70}}}};
  const noSubclass={...prepared,partyAllies:prepared.partyAllies!.map(a=>({...a,subclassId:undefined}))};
  const action=[{kind:'attack' as const,actor:'ally-12345',target:'rat',weaponName:'Longbow'}];
  const hunter=executeDmTactics(prepared,action,dice),ordinary=executeDmTactics(noSubclass,action,dice);
  expect(hunter.companionEncounter!.phaseThree!.lastRoll?.hit).toBe(true);
  expect(ordinary.companionEncounter!.participants.rat.hp-hunter.companionEncounter!.participants.rat.hp).toBe(8);
  expect(hunter.companionEncounter!.phaseThree!.actors['ally-12345'].hunterPreyUsed).toBe(true);
  const full={...prepared,companionEncounter:{...prepared.companionEncounter!,participants:{...prepared.companionEncounter!.participants,rat:{...prepared.companionEncounter!.participants.rat,hp:100}}}};
  const fullResult=executeDmTactics(full,action,dice);
  expect(fullResult.companionEncounter!.phaseThree!.actors['ally-12345'].hunterPreyUsed).not.toBe(true);
 });
 it('Monk Martial Arts is a bonus unarmed attack and cannot be used twice in one turn',()=>{
  const c=setup('monk'),b=c.companionEncounter!;
  const monk=b.participants['ally-12345'];
  const target={...b.participants.rat,x:monk.x+1,y:monk.y,hp:25,maxHp:25};
  const ready={...c,companionEncounter:{...b,participants:{...b.participants,rat:target}}};
  const attacked=executeDmTactics(ready,[{kind:'class-action',actor:'ally-12345',name:'Martial Arts',target:'rat'}],dice);
  expect(attacked.companionEncounter?.participants['ally-12345'].bonusActionUsed).toBe(true);
  expect(attacked.companionEncounter?.participants.rat.hp).toBeLessThan(25);
  expect(()=>executeDmTactics(attacked,[{kind:'class-action',actor:'ally-12345',name:'Martial Arts',target:'rat'}],dice)).toThrow();
 });
 it('Berserker Frenzy requires Rage plus Reckless Attack, adds 2d6 on first hit',()=>{
  const c=setup('barbarian',3),b=c.companionEncounter!,warrior=b.participants['ally-12345'];
  const ready={...c,companionEncounter:{...b,participants:{...b.participants,
   rat:{...b.participants.rat,x:warrior.x+1,y:warrior.y,maxHp:100,hp:100}}}};
  const raging=performNpcClassAction(ready,'ally-12345','Rage',undefined,dice);
  expect(()=>performNpcClassAction(raging,'ally-12345','Reckless Attack',undefined,dice)).not.toThrow();
  const reckless=performNpcClassAction(raging,'ally-12345','Reckless Attack',undefined,dice);
  const base={...reckless,partyAllies:reckless.partyAllies!.map(a=>({...a,subclassId:undefined}))};
  const action=[{kind:'attack' as const,actor:'ally-12345',target:'rat',weaponName:'Greataxe'}];
  const frenzy=executeDmTactics(reckless,action,dice),plain=executeDmTactics(base,action,dice);
  expect(frenzy.companionEncounter!.phaseThree!.lastRoll?.hit).toBe(true);
  expect(plain.companionEncounter!.participants.rat.hp-frenzy.companionEncounter!.participants.rat.hp).toBe(12);
  expect(frenzy.companionEncounter!.phaseThree!.actors['ally-12345'].frenzyUsed).toBe(true);
 });
 it('Devotion Sacred Weapon spends Channel Divinity and preserves Action cost',()=>{
  const c=setup('paladin',3);
  const sacred=performNpcClassAction(c,'ally-12345','Sacred Weapon',undefined,dice);
  expect(sacred.companionEncounter!.participants['ally-12345'].actionUsed).toBe(false);
  expect(sacred.companionEncounter!.phaseThree!.actors['ally-12345'].sacredWeapon).toBe(true);
  expect(sacred.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Channel Divinity']).toBe(1);
  expect(()=>performNpcClassAction(sacred,'ally-12345','Sacred Weapon',undefined,dice)).toThrow();
 });
 it('Open Hand Monk uses Focus Point for Flurry and applies Topple only on a hit',()=>{
  const c=setup('monk',3),b=c.companionEncounter!,monk=b.participants['ally-12345'];
  const ready={...c,companionEncounter:{...b,participants:{...b.participants,
   rat:{...b.participants.rat,x:monk.x+1,y:monk.y,maxHp:100,hp:100}}}};
  const flurry=performNpcClassAction(ready,'ally-12345','Flurry of Blows','rat',dice);
  expect(flurry.companionEncounter!.participants['ally-12345'].bonusActionUsed).toBe(true);
  expect(flurry.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Focus Point']).toBe(1);
  expect(flurry.companionEncounter!.participants.rat.hp).toBeLessThan(90);
  expect(()=>performNpcClassAction(flurry,'ally-12345','Flurry of Blows','rat',dice)).toThrow();
 });
 it('Thief Fast Hands allows Bonus Action Utilize without consuming its Action',()=>{
  const c=setup('rogue',3);
  const used=tacticalAction(c,'ally-12345','Utilize',{bonus:true,detail:'Open a simple container'},dice);
  expect(used.companionEncounter!.participants['ally-12345'].bonusActionUsed).toBe(true);
  expect(used.companionEncounter!.participants['ally-12345'].actionUsed).toBe(false);
  expect(()=>tacticalAction(used,'ally-12345','Utilize',{bonus:true},dice)).toThrow();
  const ordinary={...c,partyAllies:c.partyAllies!.map(a=>({...a,subclassId:undefined}))};
  expect(()=>tacticalAction(ordinary,'ally-12345','Utilize',{bonus:true},dice)).toThrow();
 });
 it('Lore Bard Search adds a verified bonus proficiency to reveal hidden foes',()=>{
  const c=setup('bard',3),b=c.companionEncounter!,phase=b.phaseThree!;
  const hidden={...c,companionEncounter:{...b,phaseThree:{...phase,actors:{...phase.actors,
   rat:{...phase.actors.rat,hidden:14}}}}};
  const ordinary={...hidden,partyAllies:hidden.partyAllies!.map(a=>({...a,subclassId:undefined}))};
  const lore=tacticalAction(hidden,'ally-12345','Search',{},dice);
  const plain=tacticalAction(ordinary,'ally-12345','Search',{},dice);
  expect(lore.companionEncounter!.participants.rat.rogueDetectedBy).toContain('ally-12345');
  expect(plain.companionEncounter!.participants.rat.rogueDetectedBy??[]).not.toContain('ally-12345');
 });
 it('Reckless Attack gives opponents advantage until the Barbarian next acts',()=>{
  const c=setup('barbarian',3);
  const raging=performNpcClassAction(c,'ally-12345','Rage',undefined,dice);
  const reckless=performNpcClassAction(raging,'ally-12345','Reckless Attack',undefined,dice);
  expect(companionAttackRollMode(reckless,'rat','ally-12345').attackAdvantage).toBe(true);
  expect(companionAttackRollMode(raging,'rat','ally-12345').attackAdvantage).toBe(false);
 });
 it('Fiend Dark Ones Blessing grants temporary HP and incoming damage consumes it first',()=>{
  const c=setup('warlock',3),b=c.companionEncounter!,warlock=b.participants['ally-12345'];
  const close={...c,companionEncounter:{...b,participants:{...b.participants,
   rat:{...b.participants.rat,x:warlock.x+1,y:warlock.y,hp:1,maxHp:10}}}};
  const victory=damageCompanion(close,'rat',2,'Force');
  expect(victory.companionEncounter!.participants['ally-12345'].temporaryHp).toBe(6);
  const sheltered=damageCompanion(victory,'ally-12345',5,'Force');
  expect(sheltered.companionEncounter!.participants['ally-12345'].hp).toBe(warlock.hp);
  expect(sheltered.companionEncounter!.participants['ally-12345'].temporaryHp).toBe(1);
  const after=damageCompanion(sheltered,'ally-12345',3,'Force');
  expect(after.companionEncounter!.participants['ally-12345'].hp).toBe(warlock.hp-2);
 });
 it('level-two Fighter Action Surge grants a new Action after the first weapon attack',()=>{
  const c=setup('fighter',2);
  const a=executeDmTactics(c,[{kind:'attack',actor:'ally-12345',target:'rat',weaponName:'Longbow'}],dice);
  expect(a.companionEncounter!.participants['ally-12345'].actionUsed).toBe(true);
  const surged=executeDmTactics(a,[{kind:'class-action',actor:'ally-12345',name:'Action Surge'}],dice);
  expect(surged.companionEncounter!.participants['ally-12345'].actionUsed).toBe(false);
  expect(surged.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Action Surge']).toBe(1);
  expect(()=>executeDmTactics(surged,[{kind:'class-action',actor:'ally-12345',name:'Action Surge'}],dice)).toThrow();
 });
 it('Wizard and Sorcerer cantrips do not spend limited spell slots',()=>{
  for(const cls of ['wizard','sorcerer'] as const){
   const c=setup(cls);
   const hit=executeDmTactics(c,[{kind:'class-action',actor:'ally-12345',name:'Fire Bolt',target:'rat'}],dice);
   expect(hit.companionEncounter!.participants.rat.hp).toBeLessThan(c.companionEncounter!.participants.rat.hp);
   expect(hit.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Spell Slot 1']).toBeUndefined();
  }
 });
 it('no class spell or feature is available to an unrelated class or before its required level',()=>{
  const bard=setup('bard');
  expect(()=>performNpcClassAction(bard,'ally-12345','Rage',undefined,dice)).toThrow();
  expect(()=>performNpcClassAction(bard,'ally-12345','Action Surge',undefined,dice)).toThrow();
  expect(()=>performNpcClassAction(bard,'ally-12345','Healing Word','rat',dice)).toThrow();
 });

 it('requires a matching subclass at three, and preserves draconic HP on serialized campaigns',()=>{
  const started=setup('sorcerer',2);
  const c={...started,companionEncounter:undefined,adventureSession:undefined};
  const before=c.partyAllies![0];
  expect(()=>advancePartyAlly(c,before.id,true)).toThrow('Choose a level-three subclass');
  expect(()=>advancePartyAlly(c,before.id,true,'champion')).toThrow();
  const advanced=advancePartyAlly(c,before.id,true,'draconic');
  expect(advanced.partyAllies![0].subclassId).toBe('draconic');
  expect(advanced.partyAllies![0].maxHp).toBe(npcLevelHp('sorcerer',3)+3);
  expect(isCampaign(JSON.parse(JSON.stringify(advanced)))).toBe(true);
  expect(isCampaign({...advanced,partyAllies:[{...advanced.partyAllies![0],subclassId:'champion'}]})).toBe(false);
 });
 it('Life Domain increases level-one Healing Word by three without affecting non-Life Clerics',()=>{
  function injured(level:number){
   const c=setup('cleric',level),b=c.companionEncounter!;
   return {...c,companionEncounter:{...b,participants:{...b.participants,nighthawk:{...b.participants.nighthawk,hp:1,maxHp:30}}}};
  }
  const ordinary=performNpcClassAction(injured(2),'ally-12345','Healing Word','nighthawk',dice);
  const life=performNpcClassAction(injured(3),'ally-12345','Healing Word','nighthawk',dice);
  expect(life.companionEncounter!.participants.nighthawk.hp).toBe(ordinary.companionEncounter!.participants.nighthawk.hp+3);
 });

});


describe('bounded high-level companion combat',()=>{
 it.each([[5,2],[11,3]])('Champion level %i has %i attacks per Action and valid resource caps',(level,count)=>{
  let c=setup('fighter',level),b=c.companionEncounter!;
  expect(c.partyAllies![0]).toMatchObject({level,subclassId:'champion',mechanicsPending:false,maxHp:npcLevelHp('fighter',level)});
  expect(b.participants['ally-12345'].attackModifier).toBe(level===11?9:7);
  c={...c,companionEncounter:{...b,participants:{...b.participants,rat:{...b.participants.rat,hp:300,maxHp:300}}}};
  const attack={kind:'attack',actor:'ally-12345',target:'rat',weaponName:'Longbow'};
  const critical=(faces:number)=>faces===20?19:1;
  for(let i=0;i<count;i++){
   expect(npcDecisionBrief(c)?.attacksRemaining).toBe(count-i);
   c=executeDmTactics(c,[attack],critical);
  }
  expect(npcDecisionBrief(c)?.attacksRemaining).toBe(0);
  expect(c.companionEncounter!.phaseThree!.actors['ally-12345'].attacksThisTurn).toBe(count);
  expect(c.companionEncounter!.participants.rat.hp).toBe(300-4*count);
  expect(()=>executeDmTactics(c,[attack],critical)).toThrow();
  c=executeDmTactics(c,[{kind:'class-action',actor:'ally-12345',name:'Action Surge'}],dice);
  for(let i=0;i<count;i++)c=executeDmTactics(c,[attack],critical);
  expect(()=>executeDmTactics(c,[attack],critical)).toThrow();
  expect(npcClassResourceCaps('fighter',level)).toEqual({'Action Surge':1,'Second Wind':level>=10?4:3});
 });
 it('Thief level 11 uses six Sneak Attack dice and scaled AC and attack bonus',()=>{
  let c=setup('rogue',11),b=c.companionEncounter!;
  const rogue=b.participants['ally-12345'];
  expect(rogue.armorClass).toBe(16);
  expect(rogue.attackModifier).toBe(9);
  c={...c,companionEncounter:{...b,participants:{...b.participants,rat:{...b.participants.rat,x:b.participants.nighthawk.x+1,y:b.participants.nighthawk.y,hp:100,maxHp:100}}}};
  const next=executeDmTactics(c,[{kind:'attack',actor:'ally-12345',target:'rat',weaponName:'Shortbow'}],faces=>faces===20?15:1);
  expect(next.companionEncounter!.participants.rat.hp).toBe(88);
  expect(next.companionEncounter!.phaseThree!.actors['ally-12345'].sneakAttackUsed).toBe(true);
 });
});
