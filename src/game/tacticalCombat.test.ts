import {createCharacterDraft} from '../app/CharacterCreator';
import {commitPostCombatFollowUp,queueTacticalPostCombatFollowUp} from './postCombatFollowUp';
import {luckPoints} from './rogueFeats';
import {describe,expect,it,vi} from 'vitest';
import {newCampaign,type Campaign} from './campaign';
import {beginAdventureSession,proposeAdventureEncounter} from './adventureSession';
import {previewCompanionMovement,primaryAttackLimit,damageCompanion,applyCompanionCondition} from './companionEncounter';
import {executeDmTactics,finishTacticalEncounter,resolveTacticalReaction,resumeTacticalMovement,startTacticalEncounter,
 tacticalAction,tacticalEndTurn,tacticalMove,tacticalPlayerAttack,tacticalTavernBrawlerStrike,tacticalPlayerSpell,setLuckyDefense} from './tacticalCombat';

const battlePlan={
 size:8,objective:'Reach the north gate.',actors:[
  {id:'bandit',label:'Road bandit',profile:'bandit',side:'enemies',square:{x:5,y:1}},
  {id:'guard',label:'Watchguard',profile:'guard',side:'allies',square:{x:6,y:5}},
 ],starts:[{x:1,y:1},{x:1,y:2}],difficult:[{x:2,y:1}],obstacles:[{x:3,y:3}],exits:[{x:0,y:1}],artwork:'forest-ruins-test.svg',
};
const importCampaign=(classId='fighter',level=5):Campaign=>{
 const base=newCampaign('Tactical rules');
 return beginAdventureSession({...base,character:{...base.character!,classId,level,currentHitPoints:20,maxHitPoints:20,weaponProficiencies:['Simple','Martial']},
  characterIdentity:{name:'Hero',classId,speciesId:'human',backgroundId:'guard',draftId:'draft',pronouns:'',appearance:'',personality:'',backstory:''},
  encounterLoadout:{weaponId:'shortbow'},inventoryLedger:{currency:{GP:0,PP:0,SP:0,EP:0,CP:0},gear:[{name:'Shortbow',quantity:1},{name:'Arrows',quantity:6}]}});
};
const middle=(faces:number)=>faces===20?12:1;
const begin=(classId='fighter',level=5)=>startTacticalEncounter(proposeAdventureEncounter(importCampaign(classId,level),'Road bandit','action',undefined,battlePlan),{x:1,y:1},middle);
const restore=(campaign:Campaign)=>JSON.parse(JSON.stringify(campaign)) as Campaign;
describe('SRD creature actions in tactical combat',()=>{
 it('Goblin Minion Nimble Escape consumes only a bonus action and becomes observed knowledge',()=>{
  const scenario={...battlePlan,actors:[{id:'goblin',label:'Goblin Minion',profile:'goblin-minion',side:'enemies',square:{x:5,y:1}}]};
  const proposed=proposeAdventureEncounter(importCampaign('rogue',1),'Goblin Minion','check',undefined,scenario);
  const started=startTacticalEncounter(proposed,{x:1,y:1},middle);
  expect(started.monsterKnowledge?.['goblin-minion']?.encounters).toBe(1);
  const battle=started.companionEncounter!;
  const turn=battle.order.indexOf('goblin');
  const onTurn={...started,companionEncounter:{...battle,turnIndex:turn}};
  const used=tacticalAction(onTurn,'goblin','Disengage',{bonus:true},middle);
  expect(used.companionEncounter?.participants.goblin).toMatchObject({bonusActionUsed:true,actionUsed:false,disengaged:true});
  expect(used.monsterKnowledge?.['goblin-minion']?.observedAbilities).toContain('nimble-escape');
  expect(()=>tacticalAction(used,'goblin','Disengage',{bonus:true},middle)).toThrow();
 });
 it('Non-goblin monsters cannot claim Nimble Escape',()=>{
  const started=begin('rogue',1),battle=started.companionEncounter!;
  const id=battle.order.find(x=>x==='bandit')!;
  const onTurn={...started,companionEncounter:{...battle,turnIndex:battle.order.indexOf(id)}};
  expect(()=>tacticalAction(onTurn,id,'Disengage',{bonus:true},middle)).toThrow('cannot use Nimble Escape');
 });
});
describe('structured tactical combat',()=>{
 it('rejects forged profiles and placements and saves actual surprise rolls and initiative order',()=>{
  const base=importCampaign();
  expect(()=>proposeAdventureEncounter(base,'Bandit','turn',undefined,{...battlePlan,starts:[{x:5,y:1}]})).toThrow('open');
  expect(()=>proposeAdventureEncounter(base,'Bandit','turn',undefined,{...battlePlan,actors:[{...battlePlan.actors[0],profile:'unverified'}]})).toThrow('verified actor');
  const pending=proposeAdventureEncounter(base,'Bandit','turn',undefined,{...battlePlan,surprised:true});
  expect(()=>startTacticalEncounter(pending,{x:2,y:2},middle)).toThrow('starting');
  const dice=[15,3,11,10];
  const started=restore(startTacticalEncounter(pending,{x:1,y:2},()=>dice.shift()!));
  expect(started.companionEncounter?.order).toEqual(['bandit','guard','nighthawk']);
  expect(started.companionEncounter?.phaseThree?.initiative[0]).toMatchObject({dice:[15,3],total:6});
  expect(started.tacticalArtwork?.[started.companionEncounter!.phaseThree!.scenario.locationKey]).toBe('forest-ruins-test.svg');
 });
 it('allows two Fighter attacks with movement between and spends arrows individually',()=>{
  const original=begin();
  expect(primaryAttackLimit(original)).toBe(2);
  const preview=previewCompanionMovement(original,'nighthawk',2,1);
  expect(preview.costFeet).toBe(10);
  const first=tacticalPlayerAttack(original,'bandit',{},middle);
  const moved=tacticalMove(first,'nighthawk',{x:2,y:1},middle);
  const second=tacticalPlayerAttack(restore(moved),'bandit',{},middle);
  expect(second.inventoryLedger?.gear.find(row=>row.name==='Arrows')?.quantity).toBe(4);
  expect(second.companionEncounter?.participants.nighthawk).toMatchObject({primaryAttacks:2,movementSpentFeet:10});
  expect(()=>tacticalPlayerAttack(second,'bandit',{},middle)).toThrow('Action already used');
 });
 it('applies Sneak Attack and Vex with one arrow on an eligible Rogue attack',()=>{
  const original=begin('rogue',5);
  const battle=original.companionEncounter!;
  const prepared={...original,companionEncounter:{...battle,participants:{...battle.participants,guard:{...battle.participants.guard,x:5,y:2}}}};
  const hit=tacticalPlayerAttack(prepared,'bandit',{sneak:true},middle);
  expect(hit.companionEncounter?.participants.nighthawk.rogueSneakUsed).toBe(true);
  expect(hit.inventoryLedger?.gear.find(row=>row.name==='Arrows')?.quantity).toBe(5);
 });
 it('uses Help for level-11 Sneak Attack with two Cunning Strike effects',()=>{
  const original=begin('rogue',11),battle=original.companionEncounter!;
  const prepared={...original,companionEncounter:{...battle,participants:{...battle.participants,bandit:{...battle.participants.bandit,hp:100,maxHp:100}},phaseThree:{...battle.phaseThree!,help:{by:'guard',target:'bandit'}}}};
  const rolls=[18,18,1,1];
  const hit=tacticalPlayerAttack(prepared,'bandit',{sneak:true,cunning:['Trip','Poison']},faces=>faces===20?(rolls.shift()??1):1);
  expect(hit.companionEncounter?.participants.nighthawk.rogueSneakUsed).toBe(true);
  expect(hit.companionEncounter?.participants.bandit.conditions).toEqual(expect.arrayContaining(['Prone','Poisoned']));
  expect(hit.inventoryLedger?.gear.find(row=>row.name==='Arrows')?.quantity).toBe(5);
 });
 it('pauses NPC attacks before Uncanny Dodge and commits damage once across reload',()=>{
  const npc=tacticalEndTurn(begin('rogue',5),middle);
  const pending=executeDmTactics(npc,[{kind:'attack',actor:'bandit',target:'nighthawk',ranged:true},{kind:'end',actor:'bandit'}],middle);
  expect(pending.companionEncounter?.phaseThree?.pendingHit?.uncanny).toBe(true);
  expect(pending.character?.currentHitPoints).toBe(20);
  const resolved=resolveTacticalReaction(restore(pending),true,middle);
  expect(resolved.character?.currentHitPoints).toBe(19);
  expect(resolved.companionEncounter?.phaseThree?.actors.bandit.ammunition).toBe(19);
  expect(()=>resolveTacticalReaction(resolved,true,middle)).toThrow('reaction attack');
  const guard=executeDmTactics(resolved,[{kind:'end',actor:'bandit'}],middle);
  expect(guard.companionEncounter?.order[guard.companionEncounter.turnIndex]).toBe('guard');
  expect(()=>executeDmTactics(guard,[{kind:'move',actor:'nighthawk',x:0,y:0}],middle)).toThrow('active NPC');
  const dodge=executeDmTactics(guard,[{kind:'action',actor:'guard',action:'Dodge'},{kind:'end',actor:'guard'}],middle);
  expect(dodge.companionEncounter?.participants.guard.dodging).toBe(true);
 });
 it('preserves interrupted movement and resumes exactly once',()=>{
  const initial=begin();
  const battle=initial.companionEncounter!;
  const stance={...initial,companionEncounter:{...battle,participants:{...battle.participants,bandit:{...battle.participants.bandit,x:2,y:1}}}};
  const pending=restore(tacticalMove(stance,'nighthawk',{x:0,y:1},middle));
  expect(pending.companionEncounter?.participants.nighthawk.x).toBe(1);
  expect(pending.companionEncounter?.pendingOpportunity?.attackerIds).toEqual(['bandit']);
  const declined=executeDmTactics(pending,[{kind:'opportunity',actor:'bandit',take:false}],middle);
  expect(()=>tacticalAction(declined,'nighthawk','Dodge')).toThrow('interruption');
  expect(()=>finishTacticalEncounter(declined,'retreat')).toThrow('interrupted');
  expect(resumeTacticalMovement(declined).companionEncounter?.participants.nighthawk.x).toBe(0);
  expect(()=>resumeTacticalMovement(resumeTacticalMovement(declined))).toThrow('opportunity reactions');
 });
 it.each(['victory','retreat','defeat'] as const)('persists the %s aftermath and settles only once',outcome=>{
  const original=begin('rogue',5),battle=original.companionEncounter!;
  const participants={...battle.participants,bandit:{...battle.participants.bandit,hp:outcome==='victory'?0:battle.participants.bandit.hp},nighthawk:{...battle.participants.nighthawk,hp:outcome==='defeat'?0:battle.participants.nighthawk.hp}};
  const ended=restore(finishTacticalEncounter({...original,companionEncounter:{...battle,participants}},outcome));
  expect(ended.adventureSession?.status).toBe('exploring');
  expect(ended.character?.currentHitPoints).toBe(participants.nighthawk.hp);
  expect(ended.companionEncounter?.settlement?.xp).toBe(outcome==='victory'?25:0);
  expect(ended.postCombatFollowUp).toMatchObject({id:'tactical-'+battle.id,outcome,opponent:'Road bandit'});
  const id=ended.postCombatFollowUp!.id;
  const narrated=commitPostCombatFollowUp(ended,id,'The road is quiet.');
  expect(narrated.postCombatFollowUp).toBeUndefined();
  expect(commitPostCombatFollowUp(narrated,id,'Again')).toBe(narrated);
  expect(queueTacticalPostCombatFollowUp(narrated,outcome,'Bandit','Again')).toBe(narrated);
  expect(()=>finishTacticalEncounter(ended,outcome)).toThrow('active tactical');
 });
 it('casts Web, tracks saves and spends the spell slot before returning to Adventure',()=>{
  const base=importCampaign('wizard',3);
  const c={...base,character:{...base.character!,preparedSpells:['Web'],spellSlots:{level1:4,usedLevel1:0,level2:2,usedLevel2:0}}};
  const initial=startTacticalEncounter(proposeAdventureEncounter(c,'Bandit','action',undefined,battlePlan),{x:1,y:1},middle);
  const web=tacticalPlayerSpell(initial,'Web','nighthawk',middle,{x:4,y:0});
  expect(web.character?.spellSlots?.usedLevel2).toBe(1);
  expect(web.companionEncounter?.participants.nighthawk.concentratingOn).toBe('Web');
  expect(web.companionEncounter?.web).toBeDefined();
  const ended=finishTacticalEncounter(restore(web),'negotiation','Both sides agreed to disengage.');
  expect(ended.adventureSession?.status).toBe('exploring');
  expect(ended.companionEncounter?.phaseThree?.outcome).toBe('negotiation');
  expect(ended.companionEncounter?.web).toBeUndefined();
  expect(ended.character?.spellSlots?.usedLevel2).toBe(1);
  expect(()=>finishTacticalEncounter(ended,'negotiation')).toThrow('active tactical');
 });
 it('charges the Ready action and offers the stored trigger when a hostile ends a move in reach',()=>{
  const initial=begin();
  const melee={...initial,encounterLoadout:{weaponId:'dagger'},inventoryLedger:{...initial.inventoryLedger!,gear:[{name:'Dagger',quantity:1}]}};
  const ready=tacticalAction(melee,'nighthawk','Ready',{},middle);
  const turn=tacticalEndTurn(ready,middle);
  const approached=executeDmTactics(turn,[{kind:'move',actor:'bandit',x:2,y:1},{kind:'end',actor:'bandit'}],middle);
  expect(approached.companionEncounter?.phaseThree?.pendingReady?.target).toBe('bandit');
  const attacked=resolveTacticalReaction(approached,true,middle);
  expect(attacked.companionEncounter?.participants.nighthawk.reactionUsed).toBe(true);
  expect(attacked.companionEncounter?.phaseThree?.pendingReady).toBeUndefined();
 });
});

describe('Nighthawk Lucky and Elven Accuracy tactical paths',()=>{
 const earnedRogue=()=>{
  const base=begin('rogue',5);
  const draft=createCharacterDraft();draft.selections.backgroundId='wayfarer';
  return {...base,characterIdentity:{...base.characterIdentity!,speciesId:'elf',backgroundId:'wayfarer'},
   characterBuild:draft};
 };
 it('spends one Luck Point on a verified weapon attack, granting Sneak Attack without duplicating expenditure',()=>{
  const c=earnedRogue();
  const dice=[2,19,1,1,1,1,1,1,1,1,1];
  const attacked=tacticalPlayerAttack(c,'bandit',{lucky:true,sneak:true},()=>dice.shift()??1);
  expect(luckPoints(attacked)).toMatchObject({used:1,remaining:1});
  expect(attacked.companionEncounter?.luckyAttack).toBeUndefined();
  expect(attacked.companionEncounter?.participants.nighthawk.rogueSneakUsed).toBe(true);
  expect(luckPoints(c).remaining).toBe(2);
  expect(()=>tacticalPlayerAttack(attacked,'bandit',{lucky:true,sneak:true},()=>15)).toThrow();
 });
 it('automatically rolls the Elven Accuracy third d20 with Advantage and resolves the critical Sneak Attack',()=>{
  const c=earnedRogue();
  const earned={...c,importedEarnedFeats:[{level:4,name:'Elven Accuracy',legacyApproved:true,ability:'Dex'}]};
  const dice=[2,3,20,1,1,1,1,1,1,1,1,1];
  const attacked=tacticalPlayerAttack(earned,'bandit',{lucky:true,sneak:true},()=>dice.shift()??1);
  expect(luckPoints(attacked).used).toBe(1);
  expect(attacked.companionEncounter?.participants.nighthawk.rogueSneakUsed).toBe(true);
  expect(attacked.companionEncounter?.luckyAttack).toBeUndefined();
  expect(attacked.companionEncounter?.log.join(' ')).toMatch(/Elven Accuracy|reroll/i);
 });
 it('arms Luck defensively, consumes it only when an enemy attacks, then clears protection',()=>{
  const c=earnedRogue(),armed=setLuckyDefense(c,true),battle=armed.companionEncounter!;
  expect(luckPoints(armed).remaining).toBe(2);
  const moved={...armed,companionEncounter:{...battle,turnIndex:battle.order.indexOf('bandit'),
   participants:{...battle.participants,bandit:{...battle.participants.bandit,x:2,y:1}}}};
  const result=moved;
  expect(result.companionEncounter?.luckyDefenseArmed).toBe(true);
  // DM actions use the original verified monster profile and dice.
  const after=executeDmTactics(result,[{kind:'attack',actor:'bandit',target:'nighthawk'}],(()=>
   {const values=[2,18,1,1];return ()=>values.shift()??1;})());
  expect(luckPoints(after).used).toBe(1);
  expect(after.companionEncounter?.luckyDefenseArmed).toBe(false);
  expect(after.companionEncounter?.participants.nighthawk.hp).toBe(c.companionEncounter?.participants.nighthawk.hp);
 });
});

describe('2024 Savage Attacker on the real tactical combat engine',()=>{
 const soldier=()=>{
  const base=begin('rogue',5);
  const draft=createCharacterDraft();draft.selections.backgroundId='soldier';
  return {...base,characterIdentity:{...base.characterIdentity!,backgroundId:'soldier'},
   characterBuild:draft};
 };
 it('uses the better weapon damage dice on a hit, records one use per turn and persists it',()=>{
  const c=soldier(),originalHP=c.companionEncounter!.participants.bandit.hp;
  const values=[19,1,4,1,1,1];
  const next=tacticalPlayerAttack(c,'bandit',{savageAttacker:true},()=>values.shift()??1);
  const battle=next.companionEncounter!;
  expect(battle.savageAttackerUsedTurn).toBe(battle.round+':'+battle.turnIndex);
  expect(battle.savageAttackerPending).toBeUndefined();
  expect(originalHP-battle.participants.bandit.hp).toBeGreaterThanOrEqual(4);
  expect(JSON.parse(JSON.stringify(next)).companionEncounter.savageAttackerUsedTurn).toBe(battle.savageAttackerUsedTurn);
  expect(()=>tacticalPlayerAttack(next,'bandit',{savageAttacker:true},()=>19)).toThrow();
 });
 it('does not consume Savage Attacker on a miss and forbids unearned use',()=>{
  const c=soldier(),values=[1,1,4,1,1];
  const missed=tacticalPlayerAttack(c,'bandit',{savageAttacker:true},()=>values.shift()??1);
  expect(missed.companionEncounter?.savageAttackerUsedTurn).toBeUndefined();
  expect(missed.companionEncounter?.savageAttackerPending).toBeUndefined();
  const noFeat={...c,characterBuild:{...c.characterBuild!,selections:{...c.characterBuild!.selections,backgroundId:'criminal'}}};
  expect(()=>tacticalPlayerAttack(noFeat,'bandit',{savageAttacker:true},faces=>faces===20?19:1)).toThrow('Savage Attacker');
 });
});

describe('2024 Magic Initiate consumes origin casting, not class slots',()=>{
 const withOrigin=(background:'sage'|'acolyte',spellId:string,spell:string)=>{
  const original=begin('rogue',5),draft=createCharacterDraft();
  draft.selections.backgroundId=background;
  draft.selections.originMagic={cantrips:[],spell:spellId,ability:background==='sage'?'Int':'Wis'};
  const current=original.character!;
  return {...original,characterBuild:draft,
   characterIdentity:{...original.characterIdentity!,backgroundId:background},
   character:{...current,preparedSpells:[...(current.preparedSpells??[]),spell],
    resources:{...current.resources,'Magic Initiate':{maximum:1,used:0,recovery:'long' as const}},
    spellSlots:{level1:1,usedLevel1:1}}};
 };
 it('casts Magic Missile using a free origin use even with all class slots spent',()=>{
  const campaign=withOrigin('sage','magic-missile','Magic Missile'),before=campaign.companionEncounter!.participants.bandit.hp;
  const result=tacticalPlayerSpell(campaign,'Magic Missile','bandit',faces=>faces===4?2:1,undefined,true);
  expect(result.companionEncounter!.participants.bandit.hp).toBeLessThan(before);
  expect(result.character?.resources?.['Magic Initiate']?.used).toBe(1);
  expect(result.character?.spellSlots?.usedLevel1).toBe(1);
  expect(()=>tacticalPlayerSpell(result,'Magic Missile','bandit',faces=>faces===4?2:1,undefined,true)).toThrow();
 });
 it('rejects free casting of a spell not selected by the origin',()=>{
  const campaign=withOrigin('sage','magic-missile','Magic Missile');
  expect(()=>tacticalPlayerSpell(campaign,'Cure Wounds','nighthawk',()=>2,undefined,true)).toThrow('free cast');
 });
 it('casts Healing Word with a bonus action, preserving the ordinary action and class spell slots',()=>{
  const base=withOrigin('acolyte','healing-word','Healing Word');
  const battle=base.companionEncounter!,actor=battle.participants.nighthawk;
  const injured={...base,character:{...base.character!,currentHitPoints:8},
   companionEncounter:{...battle,participants:{...battle.participants,nighthawk:{...actor,hp:8}}}};
  const next=tacticalPlayerSpell(injured,'Healing Word','nighthawk',faces=>faces===4?3:1,undefined,true);
  expect(next.companionEncounter?.participants.nighthawk.hp).toBeGreaterThan(8);
  expect(next.companionEncounter?.participants.nighthawk.bonusActionUsed).toBe(true);
  expect(next.companionEncounter?.participants.nighthawk.actionUsed).toBe(false);
  expect(next.character?.resources?.['Magic Initiate']?.used).toBe(1);
  expect(next.character?.spellSlots?.usedLevel1).toBe(1);
  expect(()=>tacticalPlayerSpell(injured,'Healing Word','bandit',()=>3,undefined,true)).toThrow('friendly');
 });
 it('rejects a forged first-level spell outside the earned Magic Initiate class list',()=>{
  const wrong=withOrigin('sage','healing-word','Healing Word');
  expect(()=>tacticalPlayerSpell(wrong,'Healing Word','nighthawk',()=>2,undefined,true)).toThrow('free cast');
 });
 it('settles ordinary class-slot Magic Missile without recursion or spending Origin resources',()=>{
  const base=withOrigin('sage','magic-missile','Magic Missile');
  const available={...base,character:{...base.character!,spellSlots:{level1:1,usedLevel1:0}}};
  const next=tacticalPlayerSpell(available,'Magic Missile','bandit',faces=>faces===4?2:1,undefined,false);
  expect(next.character?.spellSlots?.usedLevel1).toBe(1);
  expect(next.character?.resources?.['Magic Initiate']?.used).toBe(0);
 });
 it('Healer re-rolls a healing spell die of 1 and uses the new result',()=>{
  const base=begin('cleric',1),draft=createCharacterDraft();draft.selections.backgroundId='hermit';
  const battle=base.companionEncounter!,actor=battle.participants.nighthawk;
  const values=[1,7,4],rolled:number[]=[];
  const campaign={...base,characterBuild:draft,characterIdentity:{...base.characterIdentity!,backgroundId:'hermit'},
   character:{...base.character!,currentHitPoints:3,preparedSpells:['Cure Wounds'],spellSlots:{level1:1,usedLevel1:0}},
   companionEncounter:{...battle,participants:{...battle.participants,nighthawk:{...actor,hp:3}}}};
  const next=tacticalPlayerSpell(campaign,'Cure Wounds','nighthawk',faces=>{
   rolled.push(faces);return values.shift()??3;
  });
  expect(rolled).toEqual([8,8,8]);
  expect(next.companionEncounter!.participants.nighthawk.hp).toBeGreaterThanOrEqual(14);
  expect(next.character?.spellSlots?.usedLevel1).toBe(1);
 });
 it('preserves an origin resource when a spell target is invalid',()=>{
  const campaign=withOrigin('sage','magic-missile','Magic Missile');
  expect(()=>tacticalPlayerSpell(campaign,'Magic Missile','missing',()=>2,undefined,true)).toThrow();
  expect(campaign.character?.resources?.['Magic Initiate']?.used).toBe(0);
 });
});

describe('Tavern Brawler verified unarmed combat action',()=>{
 function fixture(){
  const c=begin('rogue',5),draft=createCharacterDraft();
  draft.selections.backgroundId='sailor';
  const battle=c.companionEncounter!,bandit=battle.participants.bandit;
  return {...c,characterBuild:draft,characterIdentity:{...c.characterIdentity!,backgroundId:'sailor'},
   companionEncounter:{...battle,participants:{...battle.participants,bandit:{...bandit,x:2,y:1,hp:16,maxHp:16}}}};
 }
 it('rerolls a damage-die 1, pushes a surviving adjacent creature and preserves use on save',()=>{
  const c=fixture(),calls:number[]=[];
  const values=[19,1,4]; // hit d20, initial d4 1, replacement d4 4
  const next=tacticalTavernBrawlerStrike(c,'bandit',{push:true,confirmedLargeOrSmaller:true},faces=>{
   calls.push(faces);return values.shift()??2;
  });
  expect(calls).toEqual([20,4,4]);
  expect(next.companionEncounter!.participants.bandit.hp).toBeLessThan(16);
  expect(next.companionEncounter!.participants.bandit.x).toBe(3);
  expect(next.companionEncounter?.tavernBrawlerPushTurn).toBe(next.companionEncounter!.round+':'+next.companionEncounter!.turnIndex);
  expect(JSON.parse(JSON.stringify(next)).companionEncounter.tavernBrawlerPushTurn).toBeDefined();
 });
 it('misses without pushing; forbids unearned feat and impossible destinations',()=>{
  const c=fixture(),miss=tacticalTavernBrawlerStrike(c,'bandit',{push:true,confirmedLargeOrSmaller:true},faces=>faces===20?1:2);
  expect(miss.companionEncounter?.participants.bandit.x).toBe(2);
  expect(miss.companionEncounter?.tavernBrawlerPushTurn).toBeUndefined();
  expect(()=>tacticalTavernBrawlerStrike({...c,characterBuild:undefined},'bandit',{},()=>19)).toThrow('not earned');
  expect(()=>tacticalTavernBrawlerStrike(c,'bandit',{push:true,confirmedLargeOrSmaller:false},()=>19)).toThrow('confirmed eligible');
  const b=c.companionEncounter!;
  const blocked={...c,companionEncounter:{...b,obstacles:[...(b.obstacles??[]),{x:3,y:1}]}};
  expect(()=>tacticalTavernBrawlerStrike(blocked,'bandit',{push:true,confirmedLargeOrSmaller:true},()=>19)).toThrow('destination is blocked');
 });
});

describe('2024 SRD low-level monster mechanics inside the shared tactical encounter',()=>{
 const roller=(faces:number)=>faces===20?18:1;
 const scene=(profile:'wolf'|'skeleton'|'zombie'|'scout'|'brown-bear'|'bugbear-warrior'|'giant-badger'|'bandit'|'blood-hawk')=>({
  size:8,objective:'Playtest enemy special mechanics.',actors:[
   {id:'monster',label:'Test opponent',profile,side:'enemies',square:{x:3,y:1}},
   {id:'sentinel',label:'Friendly guard',profile:'guard' as const,side:'allies' as const,square:{x:4,y:1}}
  ],starts:[{x:1,y:1}],obstacles:[],difficult:[],cover:[],exits:[{x:0,y:1}]
 });
 const start=(profile:Parameters<typeof scene>[0])=>{
  const base=importCampaign('fighter',1);
  const c=proposeAdventureEncounter(base,'Test monster','trial',undefined,scene(profile));
  return startTacticalEncounter(c,{x:1,y:1},roller);
 };
 const monstersTurn=(profile:Parameters<typeof scene>[0])=>{
  let c=start(profile);
  const order=c.companionEncounter!.order;
  for(let tries=0;tries<order.length&&c.companionEncounter!.order[c.companionEncounter!.turnIndex]!=='monster';tries++){
   const current=c.companionEncounter!.order[c.companionEncounter!.turnIndex];
   c=current==='nighthawk'?tacticalEndTurn(c,roller):executeDmTactics(c,[{kind:'end',actor:current}],roller);
  }
  expect(c.companionEncounter?.order[c.companionEncounter.turnIndex]).toBe('monster');
  return c;
 };
 it('skeleton takes double bludgeoning and is immune to poison and Poisoned conditions',()=>{
  const c=start('skeleton'),actor=c.companionEncounter!.participants.monster;
  expect(actor.damageVulnerabilities).toContain('Bludgeoning');
  expect(actor.damageImmunities).toContain('Poison');

  const vulnerable=damageCompanion(c,'monster',4,'Bludgeoning');
  expect(vulnerable.companionEncounter!.participants.monster.hp).toBe(actor.hp-8);
  expect(vulnerable.companionEncounter!.log.at(-1)).toContain('(vulnerable)');
  const immune=damageCompanion(c,'monster',4,'Poison');
  expect(immune.companionEncounter!.participants.monster.hp).toBe(actor.hp);
  const resistant=applyCompanionCondition(c,'monster','Poisoned');
  expect(resistant.companionEncounter!.participants.monster.conditions).not.toContain('Poisoned');
  const roundTrip=JSON.parse(JSON.stringify(vulnerable));
  expect(roundTrip.companionEncounter.participants.monster.damageVulnerabilities).toEqual(['Bludgeoning']);
 });
 it('Zombie Undead Fortitude rolls visibly on a lethal hit but not Radiant or when already at zero',()=>{
  const c=start('zombie'),hp=c.companionEncounter!.participants.monster.hp;
  const die=vi.spyOn(Math,'random');
  try {
   die.mockReturnValue(0.99);
   const survived=damageCompanion(c,'monster',hp,'Bludgeoning');
   expect(survived.companionEncounter!.participants.monster.hp).toBe(1);
   expect(survived.companionEncounter!.log.at(-1)).toContain('Undead Fortitude d20 20 +3 vs DC');
   const radiant=damageCompanion(c,'monster',hp,'Radiant');
   expect(radiant.companionEncounter!.participants.monster.hp).toBe(0);
   expect(radiant.companionEncounter!.log.at(-1)).not.toContain('Undead Fortitude');
   die.mockReturnValue(0.01);
   const failed=damageCompanion(c,'monster',hp,'Bludgeoning');
   expect(failed.companionEncounter!.participants.monster.hp).toBe(0);
   expect(failed.companionEncounter!.log.at(-1)).toContain('failed');
   const again=damageCompanion(failed,'monster',1,'Bludgeoning');
   expect(again.companionEncounter!.log.at(-1)).not.toContain('Undead Fortitude');
  }finally{die.mockRestore()}
 });
 it('wolf Bite automatically knocks a Medium ally Prone on a successful melee hit',()=>{
  const c=monstersTurn('wolf');
  const attacked=executeDmTactics(c,[{kind:'attack',actor:'monster',target:'sentinel',weaponName:'Bite'}],roller);
  expect(attacked.companionEncounter?.phaseThree?.lastRoll?.hit).toBe(true);
  expect(attacked.companionEncounter?.participants.sentinel.conditions).toContain('Prone');
 });
 it('Scout can make exactly two verified Shortsword attacks in one Action',()=>{
  let c=monstersTurn('scout');
  c=executeDmTactics(c,[{kind:'attack',actor:'monster',target:'sentinel',weaponName:'Shortsword'}],roller);
  expect(c.companionEncounter?.phaseThree?.actors.monster.attacksThisTurn).toBe(1);
  c=executeDmTactics(c,[{kind:'attack',actor:'monster',target:'sentinel',weaponName:'Shortsword'}],roller);
  expect(c.companionEncounter?.phaseThree?.actors.monster.attacksThisTurn).toBe(2);
  expect(()=>executeDmTactics(c,[{kind:'attack',actor:'monster',target:'sentinel',weaponName:'Shortsword'}],roller)).toThrow('no attacks remaining');
 });
 it('Brown Bear requires a Bite and Claw, and Claw knocks Large-or-smaller target Prone',()=>{
  let c=monstersTurn('brown-bear');
  c=executeDmTactics(c,[{kind:'attack',actor:'monster',target:'sentinel',weaponName:'Bite'}],roller);
  expect(()=>executeDmTactics(c,[{kind:'attack',actor:'monster',target:'sentinel',weaponName:'Bite'}],roller)).toThrow('one Bite and one Claw');
  const second=executeDmTactics(c,[{kind:'attack',actor:'monster',target:'sentinel',weaponName:'Claw'}],roller);
  expect(second.companionEncounter?.participants.sentinel.conditions).toContain('Prone');
 });
 it('a Bandit retains exactly one attack, and an invalid named attack cannot consume the turn',()=>{
  const c=monstersTurn('bandit');
  expect(()=>executeDmTactics(c,[{kind:'attack',actor:'monster',target:'sentinel',weaponName:'Arcane Blast'}],roller)).toThrow('lacks');
  const one=executeDmTactics(c,[{kind:'attack',actor:'monster',target:'sentinel'}],roller);
  expect(()=>executeDmTactics(one,[{kind:'attack',actor:'monster',target:'sentinel'}],roller)).toThrow('no attacks remaining');
 });
});
