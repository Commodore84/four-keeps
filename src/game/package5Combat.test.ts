import {describe,it,expect} from 'vitest';
import {createCharacterDraft} from '../app/CharacterCreator';
import {campaignFromCharacterDraft} from './characterImport';
import {awardExperience,xpThresholds,type Campaign} from './campaign';
import {applyRestedLevelUp} from './restedLevelUp';
import type {ImportedLevelChoice} from './importedLevelUp';
import {completePlayerRest,playerLongRestWaitMinutes} from './playerRecovery';
import {recruitPartyAlly,advancePartyAlly,restoreTravelingCompanions} from './partyAllies';
import {beginAdventureSession,proposeAdventureEncounter,travelAdventure} from './adventureSession';
import {startTacticalEncounter,tacticalPlayerSpell,tacticalPlayerAttack,tacticalEndTurn,executeDmTactics,finishTacticalEncounter} from './tacticalCombat';
import {createBackup,parseBackup} from './backup';
import {commitPostCombatFollowUp} from './postCombatFollowUp';
import {awardVerifiedAdventureLoot} from './adventureLoot';
import {magicProtectionBonus,wearMagicItem} from './magicEquipment';
import {nighthawkEquippedDefense} from './companionEncounter';
import {prepareAdventureAction,commitAdventureAction} from './adventureOrchestrator';
import {applyQuestActions} from './questEngine';
import {applyThreadActions} from './campaignThreads';
import {awardVerifiedNarrativeXp,awardVerifiedSceneXp} from './noncombatXp';
import {applyDmSceneAction,sceneCheckRequest,resolveSceneCheck} from './explorationScene';
import {recordMerchantVisit} from './cityMerchants';
import {prepareMerchantCart,settleMerchantPurchase,walletCopper} from './frontierShop';
import {claimQuestPayment} from './encounterRewardResolution';
import {identifyDiscoveredMagic} from './magicDiscovery';

const now='2026-12-18T20:00:00Z',reload=(c:Campaign)=>parseBackup(JSON.stringify(createBackup(c)));
const roll=(faces:number)=>faces;
const rest=(c:Campaign)=>restoreTravelingCompanions(completePlayerRest(c,'long',{confirmedSafe:true,waitMinutes:playerLongRestWaitMinutes(c)},now),'long',true);
// Use the accepted Package 2 build and advancement choices as combat fixture setup.
function build(level:number,milestone?:(c:Campaign,level:number)=>Campaign){
 const d=createCharacterDraft();
 d.identity.name='Raven';d.selections.speciesId='elf';d.selections.lineageId='wood-elf';d.selections.backgroundId='criminal';d.selections.classId='rogue';d.selections.toolReplacement='Herbalism Kit';
 d.selections.classChoices={'class-skills':['Perception','Acrobatics','Investigation','Deception'],'expertise':['Perception','Acrobatics'],'weapon-mastery':['Dagger','Shortbow']};
 d.selections.abilities={method:'standard',base:{Str:8,Dex:15,Con:14,Int:13,Wis:12,Cha:10},bonusMode:'two-one',bonuses:{Dex:2,Int:1},rolls:[],rollDice:[]};
 d.selections.equipment={classPackage:0,backgroundPackage:0,purchases:{},equipped:{weapons:[]}};
 let c=beginAdventureSession(campaignFromCharacterDraft(d,'Combat acceptance','combat-acceptance',now),now);
 c={...c,encounterLoadout:{weaponId:'shortbow',armorId:'leather-armor'}};
 if(milestone)c=milestone(c,1);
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
  // Represent the elapsed intervening adventures, not a claim about live DM pacing.
  const gap=xpThresholds[next-1]-(c.xp??0);
  if(gap>0)c=awardExperience(c,gap,'Intervening adventures (fixture)','earned-'+next,'quest',now);
  c=applyRestedLevelUp(rest(c),choice,now);
  if(next===3){c=advancePartyAlly(c,'ally-fighter',true,'champion');c=advancePartyAlly(c,'ally-rogue',true,'thief');}
  if(milestone&&(next===5||next===11))c=milestone(c,next);
 }
 c={...c,encounterLoadout:{weaponId:'shortbow',armorId:'leather-armor'}};
 if(level===11&&!milestone){
  c={...c,inventoryLedger:{...c.inventoryLedger!,gear:[...c.inventoryLedger!.gear,{name:'Cloak of Protection',quantity:1}]}};
  c=wearMagicItem(c,'cloak-of-protection',true);
  c=completePlayerRest(c,'short',{confirmedSafe:true,attunement:{itemId:'cloak-of-protection'}},now);
 }
 return c;
}
const arrows=(c:Campaign)=>c.inventoryLedger!.gear.find(g=>g.name==='Arrows')?.quantity??0;
function fight(base:Campaign,level:number){
  const count=level===1?1:4;
  const scene={size:8,objective:'Defeat the bandits',starts:[{x:1,y:1}],obstacles:[],difficult:[],cover:[],exits:[{x:0,y:1}],
   actors:Array.from({length:count},(_,i)=>({id:'bandit-'+i,label:'Bandit '+i,profile:'bandit' as const,side:'enemies' as const,square:{x:5+i%2,y:1+Math.floor(i/2)*2}}))};
  let c=reload(startTacticalEncounter(proposeAdventureEncounter(base,'Bandits','combat-acceptance-'+level,now,scene),scene.starts[0],roll));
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
    if(id==='ally-fighter'&&!fighterAttacks)c=executeDmTactics(c,[{kind:'class-action',actor:id,name:'Second Wind'}],roll);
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
  expect(rewarded.lootAwards).toHaveLength((base.lootAwards?.length??0)+1);
  expect(awardVerifiedAdventureLoot(ended,rewarded,id,loot)).toBe(rewarded);
  if(level>1){
   expect(rewarded.partyAllies?.map(a=>[a.level,a.xp])).toEqual([[level,rewarded.xp],[level,rewarded.xp]]);
   expect(rewarded.partyAllies?.find(a=>a.id==='ally-fighter')?.resourceUsed?.['Second Wind']).toBe(1);
  }
  const recovered=reload(rest(rewarded));
  expect(recovered.character?.currentHitPoints).toBe(recovered.character?.maxHitPoints);
  expect(arrows(recovered)).toBe(arrows(c));
  expect(recovered.xp).toBe(rewarded.xp);
  if(level>1){
   expect(recovered.character?.spellSlots?.usedLevel1).toBe(0);
   expect(recovered.partyAllies?.find(a=>a.id==='ally-fighter')?.resourceUsed?.['Second Wind']??0).toBe(0);
  }
  if(level===11)expect(magicProtectionBonus(recovered)).toBe(1);
  return recovered;
}
describe('Package 5 representative combat acceptance',()=>{
 it.each([1,5,11])('level %i: tactical turns, rewards, interrupted save and recovery',level=>{fight(build(level),level);});
});
describe('Package 6 continuous campaign acceptance with scripted DM decisions',()=>{
 it('keeps one campaign from Dasahi through level 11 with earned rewards, persistent story and recruited companions',()=>{
  const ids:string[]=[];
  const final=build(11,(initial,level)=>{
   ids.push(initial.id);
   let c=initial;
   if(level===1){
    c=commitAdventureAction(prepareAdventureAction(c,'Ask Mara for work','ask-mara',now),'ask-mara','Mara offers work near the road.',now,[],{npcs:[{name:'Mara Vell',role:'Harbor clerk',location:'Dasahi',relationship:'neutral'}]});
    c=applyQuestActions(c,[{type:'discover',id:'road-contract',title:'Road contract',kind:'side',summary:'Investigate the road',objectives:[{id:'report',text:'Report to Mara'}],giver:'Mara Vell',location:'Dasahi',rewardXp:300,rewardGp:10},{type:'accept',id:'road-contract'}],'road-offer',now);
    c=applyDmSceneAction(c,{type:'show',id:'dock-room',title:'Dock office',battlefield:{width:4,height:4,objects:[]},features:[{id:'hidden-ledger',kind:'clue',label:'Harbor ledger',position:{x:0,y:1},dc:15,skill:'Investigation'}]},now);
    const intent={sceneId:'dock-room',featureId:'hidden-ledger',goal:'discover'};
    const pending=sceneCheckRequest(c,intent,{skill:'Investigation',token:'ledger-check'});
    const before={...c,pendingSceneCheck:pending};
    c=awardVerifiedSceneXp(before,resolveSceneCheck(before,'ledger-check',true),'ledger-check',intent,now);
    expect(c.xp).toBe(25);
    c=reload(travelAdventure(c,'crossroads',now));
    c=fight(c,level);
    c=travelAdventure(c,'frontier',now);
    c=commitAdventureAction(prepareAdventureAction(c,'Report to Mara','road-report',now),'road-report','Mara thanks Raven.',now,[],{npcs:[{name:'Mara Vell',relationship:'friendly'}]});
    const done=[{type:'objective',id:'road-contract',objectiveId:'report'},{type:'complete',id:'road-contract'}];
    c=applyQuestActions(c,done,'road-report',now);
    expect(c.xp).toBe(350);
    expect(applyQuestActions(c,done,'road-report',now)).toBe(c);
    c=claimQuestPayment(c,'quest-road-contract',now);
    expect(claimQuestPayment(c,'quest-road-contract',now)).toBe(c);
    c=recordMerchantVisit(c,{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'});
    const money=walletCopper(c.inventoryLedger!.currency);
    const order=reload(prepareMerchantCart(c,[{itemId:'dagger',quantity:1}],'road-order'));
    c=settleMerchantPurchase(order,'road-order',true);
    expect(walletCopper(c.inventoryLedger!.currency)).toBe(money-200);
    expect(()=>settleMerchantPurchase(c,'road-order',true)).toThrow();
   }else{
    // A real narrative accomplishment is separately established and resolved, never routine-action XP.
    const thread='treaty-'+level,action='resolve-'+thread,consequence='agree-'+thread;
    c=applyThreadActions(c,[{type:'thread',id:thread,title:'Road passage '+level,summary:'Resolve the dispute over passage.'}],'establish-'+thread,now);
    const before=reload(prepareAdventureAction(c,'Negotiate with Mara',action,now));
    c=commitAdventureAction(before,action,'Mara agrees to safe passage.',now);
    c=applyThreadActions(c,[{type:'consequence',id:consequence,threadId:thread,subjectKind:'npc',subjectId:'mara-vell',detail:'Mara agrees to grant safe passage.'},{type:'resolve',id:thread}],action,now);
    const nomination={category:'negotiation',threadId:thread,consequenceId:consequence};
    c=awardVerifiedNarrativeXp(before,c,action,nomination,undefined,now);
    expect(c.xp).toBe((before.xp??0)+(level===5?150:300));
    expect(awardVerifiedNarrativeXp(before,c,action,nomination)).toBe(c);
    if(level===5){
     c=applyQuestActions(c,[{type:'discover',id:'lost-cloak',title:'Lost relic',kind:'side',summary:'Return the relic.',objectives:[{id:'return-relic',text:'Return relic'}],promisedReward:'Cloak of Protection',rewardXp:150},{type:'accept',id:'lost-cloak'}],'cloak-offer',now);
     const pending=prepareAdventureAction(c,'Return the lost relic','cloak-complete',now);
     c=applyQuestActions(commitAdventureAction(pending,'cloak-complete','The relic is returned.',now),[{type:'objective',id:'lost-cloak',objectiveId:'return-relic'},{type:'complete',id:'lost-cloak'}],'cloak-complete',now);
     c=awardVerifiedAdventureLoot(pending,c,'cloak-complete',{source:'quest',sourceId:'lost-cloak',itemName:'Cloak of Protection'});
     c=identifyDiscoveredMagic(c,'loot:quest:lost-cloak',true,now);
     c=completePlayerRest(wearMagicItem(c,'cloak-of-protection',true),'short',{confirmedSafe:true,attunement:{itemId:'cloak-of-protection'}},now);
    }
    expect(c.partyAllies?.map(a=>[a.id,a.level,a.xp])).toEqual([['ally-fighter',level,c.xp],['ally-rogue',level,c.xp]]);
    c=reload(travelAdventure(c,'crossroads',now));
    c=fight(c,level);
    c=travelAdventure(c,'frontier',now);
   }
   return reload(c);
  });
  expect(new Set(ids).size).toBe(1);
  expect(final.character?.level).toBe(11);
  expect(final.importedSubclassId).toBe('rogue-arcane-trickster');
  expect(final.world?.npcs.find(n=>n.id==='mara-vell')).toMatchObject({name:'Mara Vell',relationship:'friendly'});
  expect(final.quests?.map(q=>q.status)).toEqual(['completed','completed']);
  expect(final.campaignThreads?.every(t=>t.status==='resolved')).toBe(true);
  expect(final.lootAwards).toHaveLength(4);
  expect(final.location).toBe('Dasahi');
  expect(final.adventureSession?.status).toBe('exploring');
  expect(magicProtectionBonus(final)).toBe(1);
  expect(new Set(final.xpAwards?.map(a=>a.id)).size).toBe(final.xpAwards?.length);
  expect(final.journal.some(e=>e.id==='ask-mara-dm')).toBe(true);
 });
});
