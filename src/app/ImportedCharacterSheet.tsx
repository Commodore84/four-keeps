import {MagicDiscoveryPanel} from './MagicDiscoveryPanel';
import {DetailRow,SheetSection,StatTile} from './CharacterSheetUI';
import {luckPoints} from '../game/rogueFeats';
import {isHealingPotion} from '../game/healingPotions';
import {isStrengthPotion} from '../game/temporaryEffects';
import {ItemSpellFields,useItemSpellInputs} from './ItemSpellFields';
import {discardInventoryItem} from '../game/inventoryDiscard';
import {magicProtectionBonus,ownedMagicWearables,wearMagicItem,magicWandStatus,rechargeMagicWand,selectMagicWandCopy,spendMagicWand} from '../game/magicEquipment';
import {MAGIC_ITEMS} from '../game/magicWishlist';
import {armorEffects} from '../game/armorEffects';
import {formatFrontierPrice,walletCopper} from '../game/frontierShop';
import {SPELLS,SPELL_BY_ID,WIZARD_LEVEL2_SPELLS} from '../game/creationMagic';
import {awardExperience,xpThresholds} from '../game/campaign';
import {advancementStatus} from '../game/advancementEligibility';
import {skillAbility,skillModifier,type Skill} from '../game/checks';
import {useState,type ReactNode} from 'react';
import {arcaneTricksterAdvancement,type ImportedLevelChoice} from '../game/importedLevelUp';
import {restedLevelUpIssues,applyRestedLevelUp} from '../game/restedLevelUp';
import {subclassesForClass} from '../game/creationSubclasses';
import {earnedClassMilestones,VERIFIED_MILESTONE_DETAILS,rogueSheetReference} from '../game/creationProgression';
import {earnedSubclassFeatures,subclassActivation} from '../game/creationSubclassFeatures';
import {ABILITIES,type Ability} from '../game/creationAbilities';
import {campaignAdvancementReview} from '../game/campaignAdvancementReview';
import {PlayerRestPanel} from './PlayerRestPanel';
import type {Campaign} from '../game/campaign';
import {abilities,abilityModifier,savingThrowModifier} from '../game/checks';
import {classSummary,spellcastingAtLevel} from '../game/creationClasses';
import {levelSupport} from '../game/levelSupport';
import {SPECIES,resolveBackground} from '../game/creationOrigins';
import {futureFeat,EPIC_BOONS} from '../game/creationFutureFeats';
import {carriedWeight,carryingCapacity} from '../game/carryingCapacity';
import {merchantItemDescription,merchantItemFacts} from '../game/merchantItemDetails';
import {ITEMS} from '../game/creationEquipment';
import {playerEquippedAttack,setPlayerLoadout,spendPlayerResource} from '../game/companionEncounter';
import {playerSheetSummary} from '../game/playerSheetSummary';
import {SubclassActorManager} from './SubclassActorManager';
import {CompanionEncounterPanel} from './CompanionEncounterPanel';
const FEATURE_SUMMARIES:Record<string,string>={
 'Sneak Attack':'Extra damage once per turn when the attack meets Sneak Attack conditions; dice scale with Rogue level.',
 'Expertise':'Double proficiency bonus for the selected proficient skills.',
 'Thieves Cant':'Secret signs and coded communication used by rogues.',
 'Weapon Mastery':'Use the mastery property of weapons selected for mastery training.',
 'Cunning Action':'Dash, Disengage, or Hide as a Bonus Action.',
 'Cunning Strike':'Trade Sneak Attack dice for additional attack effects.',
 'Uncanny Dodge':'Use a Reaction to halve damage from an attack you can see.',
 'Second Wind':'Recover hit points using a limited class resource.',
 'Action Surge':'Gain an additional action on your turn when this resource is used.',
 'Rage':'Enter Rage to gain its combat benefits while its conditions are met.',
 'Reckless Attack':'Gain advantage on Strength-based attacks at the cost of exposing yourself to attacks.',
 'Spellcasting':'Use learned or prepared spells and available spell slots.',
 'Pact Magic':'Cast warlock spells using pact slots that recover on a Short or Long Rest.',
 'Lay on Hands':'Use a healing pool to restore hit points.',
 'Divine Smite':'Expend spellcasting resources to add radiant damage through Divine Smite.',
 'Bardic Inspiration':'Grant an ally an inspiration die from your class resource.',
 'Wild Shape':'Transform using the class Wild Shape resource.',
 'Channel Divinity':'Invoke a class divine effect using a limited resource.',
 'Sorcery Points':'Fuel Sorcerer abilities and metamagic options.',
 'Arcane Recovery':'Recover eligible expended spell slots after a Short Rest.'
};
const TRAIT_DETAILS:Record<string,{description:string;action?:string}>={
 'Darkvision':{description:'See in dim light within your Darkvision range as if it were bright light, and in darkness as if it were dim light; colors appear as shades of gray.',action:'Passive'},
 'Fey Ancestry':{description:'You have Advantage on saving throws to avoid or end the Charmed condition.',action:'Passive'},
 'Trance':{description:'You do not need to sleep, and magic cannot put you to sleep. Complete a Long Rest in 4 hours of trance when the rest conditions are met.',action:'Rest'},
 'Keen Senses':{description:'You gain proficiency in Insight, Perception, or Survival, as selected for your character.',action:'Passive'},
 'Dwarven Toughness':{description:'Your Hit Point maximum increases by 1, and increases by 1 again whenever you gain a level.',action:'Passive'},
 'Dwarven Resilience':{description:'You have Resistance to Poison damage and Advantage on saving throws to avoid or end the Poisoned condition.',action:'Passive'},
 'Stonecunning':{description:'Gain Tremorsense for 10 minutes while standing on stone; uses and recovery follow your species trait.',action:'Bonus Action'},
 'Healing Hands':{description:'Restore hit points to a creature you touch, using the species trait’s limited-use healing.',action:'Magic Action'},
 'Celestial Resistance':{description:'You have Resistance to Necrotic and Radiant damage.',action:'Passive'},
 'Light Bearer':{description:'You know the Light cantrip.',action:'Magic Action'},
 'Breath Weapon':{description:'Replace one attack of your Attack action with a damaging breath weapon; its damage and uses scale with level.',action:'Attack action'},
 'Damage Resistance':{description:'You have Resistance to the damage type selected for your Draconic Ancestry.',action:'Passive'},
 'Gnomish Cunning':{description:'You have Advantage on Intelligence, Wisdom, and Charisma saving throws.',action:'Passive'},
 'Draconic Ancestry':{description:'Choose your draconic ancestry, which determines the damage type of your breath weapon and resistance.',action:'Passive'},
 'Elven Lineage':{description:'Your chosen lineage determines the additional cantrips, spells, or movement benefits earned at the specified character levels.',action:'Passive'},
 'Gnomish Lineage':{description:'Your chosen lineage determines your additional magical or inventive species benefits.',action:'Passive'},
 'Darkvision 120 ft.':{description:'Your Drow Darkvision extends to 120 feet, rather than the standard 60 feet.',action:'Passive'},
 'Fire resistance':{description:'You have Resistance to Fire damage.',action:'Passive'},
 'Poison resistance':{description:'You have Resistance to Poison damage.',action:'Passive'},
 'Longstrider':{description:'You can cast Longstrider through your Wood Elf lineage when unlocked, subject to the lineage casting limits.',action:'Magic Action'},
 'Pass without Trace':{description:'You can cast Pass without Trace through your Wood Elf lineage when unlocked, subject to the lineage casting limits.',action:'Magic Action'},
 'Faerie Fire':{description:'You can cast Faerie Fire through your Drow lineage when unlocked, subject to the lineage casting limits.',action:'Magic Action'},
 'Detect Magic':{description:'You can cast Detect Magic through your High Elf lineage when unlocked, subject to the lineage casting limits.',action:'Magic Action'},
 'Misty Step':{description:'You can cast Misty Step through your High Elf lineage when unlocked, subject to the lineage casting limits.',action:'Bonus Action'},
 'Darkness':{description:'You can cast Darkness through your lineage when unlocked, subject to its casting limits.',action:'Magic Action'},
 'Speed 35 ft.':{description:'Your Wood Elf walking speed is 35 feet; this is already reflected in your Speed statistic.',action:'Passive'},
 'Dancing Lights':{description:'You know the Dancing Lights cantrip from your Drow lineage.',action:'Magic Action'},
 'Druidcraft':{description:'You know the Druidcraft cantrip from your Wood Elf lineage.',action:'Magic Action'},
 'Prestidigitation':{description:'You know the Prestidigitation cantrip from your High Elf lineage.',action:'Magic Action'},
 'Minor Illusion':{description:'You know the Minor Illusion cantrip from your Forest Gnome lineage.',action:'Magic Action'},
 'Speak with Animals':{description:'You can communicate with beasts using the species spellcasting trait.',action:'Magic Action'},
};
const ORIGIN_FEAT_DETAILS:Record<string,string>={
 'Alert':'Add your Proficiency Bonus to Initiative rolls. Immediately after rolling Initiative, you can exchange your Initiative with a willing ally in the same combat.',
 'Tough':'Your Hit Point maximum increases by twice your character level; this benefit is already included if the imported HP total applied it.',
 'Lucky':'Gain Luck Points equal to your Proficiency Bonus, restored on a Long Rest; spend them on eligible d20 Tests under the feat’s rules.',
 'Skilled':'Gain proficiency in any combination of three skills or tools.',
 'Crafter':'Gain three artisan-tool proficiencies, a discount on nonmagical purchases, and the ability to craft certain temporary items during a Long Rest.',
 'Healer':'Use a Healer’s Kit to restore hit points under the feat’s rules, and reroll a 1 on a healing die you roll for a spell or feature.',
 'Musician':'Gain proficiency with three musical instruments and grant Heroic Inspiration to eligible allies when finishing a Short or Long Rest.',
 'Savage Attacker':'Once per turn when you hit with a weapon, roll its damage dice twice and use either roll.',
 'Tavern Brawler':'Improve Unarmed Strikes and improvised-weapon use, including rerolling a damage die of 1 for an Unarmed Strike.',
 'Magic Initiate (Cleric)':'Learn two Cleric cantrips and one level-one Cleric spell; its free casting refreshes after a Long Rest.',
 'Magic Initiate (Druid)':'Learn two Druid cantrips and one level-one Druid spell; its free casting refreshes after a Long Rest.',
 'Magic Initiate (Wizard)':'Learn two Wizard cantrips and one level-one Wizard spell; its free casting refreshes after a Long Rest.',
 'Magic Initiate (Bard)':'Learn two Bard cantrips and one level-one Bard spell; its free casting refreshes after a Long Rest.'
};
const ADDITIONAL_CLASS_FEATURES:Record<string,{description:string;activation:string}>={
 'Fighting Style':{description:'Gain the Fighting Style feat selected for this class. Its benefits depend on that selection.',activation:'Passive'},
 'Indomitable':{description:'Reroll a failed saving throw and add your Fighter level to the new roll; expend a use of this feature.',activation:'On failed save'},
 'Extra Attack':{description:'Make additional attacks when you take the Attack action, according to your current class level.',activation:'Attack action'},
 'Tactical Mind':{description:'When you fail an ability check, you can expend Second Wind to add 1d10 to the check, without expending the use if it still fails.',activation:'On failed check'},
 'Tactical Shift':{description:'Move up to half your Speed without provoking Opportunity Attacks when you activate Second Wind.',activation:'With Second Wind'},
 'Evasion':{description:'On a Dexterity saving throw that would normally halve damage, take no damage on success and half on failure while eligible.',activation:'Passive'},
 'Reliable Talent':{description:'Treat a d20 roll of 9 or lower as 10 for an ability check that uses one of your skill or tool proficiencies.',activation:'Passive'},
 'Slippery Mind':{description:'Gain proficiency in Wisdom and Charisma saving throws.',activation:'Passive'},
 'Stroke of Luck':{description:'Use your limited-use luck to turn an eligible failed d20 Test into a success, as defined by the feature.',activation:'On failed d20 Test'},
 'Jack of All Trades':{description:'Add half your Proficiency Bonus, rounded down, to ability checks that do not otherwise include your Proficiency Bonus.',activation:'Passive'},
 'Font of Inspiration':{description:'Recover Bardic Inspiration uses on a Short or Long Rest; you can also expend a spell slot to regain a use.',activation:'Rest / resource'},
 'Magical Secrets':{description:'Choose qualifying spells from additional class lists when preparing spells, within your Bard spell limits.',activation:'Spell preparation'},
 'Divine Intervention':{description:'Call on your deity to produce an eligible Cleric spell effect within the feature’s restrictions and recovery limit.',activation:'Magic Action'},
 'Primal Order':{description:'Gain the selected Druid order benefit, including its permitted equipment or magical training.',activation:'Passive'},
 'Wild Resurgence':{description:'Exchange an available spell slot and Wild Shape resource under the feature’s rules.',activation:'Resource'},
 'Feral Instinct':{description:'Gain Advantage on Initiative rolls.',activation:'Passive'},
 'Brutal Strike':{description:'Give up Reckless Attack Advantage on an eligible attack to add damage and a selected effect.',activation:'On attack'},
 'Improved Divine Smite':{description:'Your eligible melee weapon hits deal additional radiant damage as specified by the class feature.',activation:'On hit'},
 'Aura of Protection':{description:'You and eligible nearby allies add your Charisma modifier to saving throws, subject to the aura range.',activation:'Passive aura'},
 'Aura of Courage':{description:'You and eligible nearby allies are protected from the Frightened condition while in your aura.',activation:'Passive aura'},
 'Metamagic':{description:'Spend Sorcery Points to modify a spell using the Metamagic options you have selected.',activation:'When casting'},
 'Innate Sorcery':{description:'Activate a temporary sorcerous state to improve spell save DC and gain Advantage on spell attack rolls, within its use limits.',activation:'Bonus Action'},
 'Sorcerous Restoration':{description:'Recover Sorcery Points under the feature’s limited recovery rules.',activation:'Rest / resource'},
 'Eldritch Invocations':{description:'Gain the invocations you selected; each invocation has its own prerequisites and effects.',activation:'Varies by invocation'},
 'Magical Cunning':{description:'Perform a short magical ritual to regain some expended Pact Magic slots, subject to its use limit.',activation:'Ritual'},
 'Mystic Arcanum':{description:'Cast the chosen higher-level Warlock spell without spending a Pact Magic slot, subject to its recovery limit.',activation:'Magic Action'},
 'Arcane Tradition':{description:'Your chosen Wizard subclass grants features beginning at its unlock level.',activation:'Passive'},
 'Spell Mastery':{description:'Choose eligible low-rank Wizard spells for repeatable casting under this feature’s restrictions.',activation:'Spellcasting'},
 'Signature Spells':{description:'Choose eligible third-rank Wizard spells that are always prepared and can be cast for free under the feature’s limits.',activation:'Spellcasting'},
};
const ADDITIONAL_SPECIES_TRAITS:Record<string,{description:string;action:string}>={
 'Celestial Revelation':{description:'Manifest the celestial transformation selected for your Aasimar when this trait becomes available; its effects and duration depend on that choice.',action:'Bonus Action'},
 'Draconic Flight':{description:'Manifest spectral wings to gain a Fly Speed for the duration of this species feature, subject to its use limits.',action:'Bonus Action'},
 'Giant Ancestry':{description:'Gain the supernatural benefit of your chosen giant ancestry; its action and use limit depend on the selected ancestry.',action:'Varies by ancestry'},
 'Large Form':{description:'Temporarily grow to Large size and increase your reach, subject to the trait’s space and use restrictions.',action:'Bonus Action'},
 'Powerful Build':{description:'Gain Advantage on saving throws to end Grappled and increased carrying capacity.',action:'Passive'},
 'Brave':{description:'You have Advantage on saving throws to avoid or end the Frightened condition.',action:'Passive'},
 'Halfling Nimbleness':{description:'Move through the space of a creature that is a size larger than you; you cannot stop there.',action:'Movement'},
 'Luck':{description:'When you roll a 1 on a d20 Test, reroll the die and use the new roll.',action:'On d20 Test'},
 'Naturally Stealthy':{description:'You can take the Hide action while obscured only by a creature at least one size larger than you.',action:'Hide action'},
 'Resourceful':{description:'Gain Heroic Inspiration when you finish a Long Rest.',action:'Long Rest'},
 'Skillful':{description:'Gain proficiency in one skill of your choice.',action:'Passive'},
 'Versatile':{description:'Gain an Origin feat of your choice in addition to your background feat.',action:'Passive'},
 'Adrenaline Rush':{description:'Take Dash as a Bonus Action and gain temporary Hit Points when doing so; uses recover under the species trait.',action:'Bonus Action'},
 'Relentless Endurance':{description:'When reduced to 0 Hit Points but not killed outright, drop to 1 Hit Point instead, once per Long Rest.',action:'On damage'},
 'Fiendish Legacy':{description:'Your chosen fiendish legacy determines a resistance, cantrip, and additional spells unlocked at higher levels.',action:'Passive'},
 'Otherworldly Presence':{description:'Know the Thaumaturgy cantrip.',action:'Magic Action'},
 'Necrotic resistance':{description:'You have Resistance to Necrotic damage.',action:'Passive'},
 'Poison Spray':{description:'Know the Poison Spray cantrip from your fiendish legacy.',action:'Magic Action'},
 'Chill Touch':{description:'Know the Chill Touch cantrip from your fiendish legacy.',action:'Magic Action'},
 'Fire Bolt':{description:'Know the Fire Bolt cantrip from your fiendish legacy.',action:'Magic Action'},
 'Ray of Sickness':{description:'You can cast Ray of Sickness through your fiendish legacy when unlocked, subject to its casting limits.',action:'Magic Action'},
 'Hold Person':{description:'You can cast Hold Person through your fiendish legacy when unlocked, subject to its casting limits.',action:'Magic Action'},
 'False Life':{description:'You can cast False Life through your fiendish legacy when unlocked, subject to its casting limits.',action:'Magic Action'},
 'Ray of Enfeeblement':{description:'You can cast Ray of Enfeeblement through your fiendish legacy when unlocked, subject to its casting limits.',action:'Magic Action'},
 'Hellish Rebuke':{description:'You can cast Hellish Rebuke through your fiendish legacy when unlocked, subject to its casting limits.',action:'Reaction'},
};
const MORE_CLASS_FEATURES:Record<string,{description:string;activation:string}>={
 'Unarmored Defense':{description:'Calculate Armor Class without armor using the class feature’s ability modifiers; shields may be permitted.',activation:'Passive'},
 'Danger Sense':{description:'Gain Advantage on Dexterity saving throws while you are not Blinded, Deafened, or Incapacitated.',activation:'Passive'},
 'Fast Movement':{description:'Your Speed increases while you are not wearing Heavy armor; this is reflected in your authoritative Speed when applied.',activation:'Passive'},
 'Primal Knowledge':{description:'While Raging, use Strength for certain ability checks normally associated with other abilities, under the feature’s conditions.',activation:'While Raging'},
 'Divine Order':{description:'Your selected order grants its defined armor training or magical benefit.',activation:'Passive'},
 'Druidic':{description:'Know Druidic, the secret language of Druids, and its associated magical communication.',activation:'Passive'},
 'Timeless Body':{description:'Your body ages more slowly, as specified by the class feature.',activation:'Passive'},
 'Deflect Attacks':{description:'Use your Reaction to reduce damage from an eligible attack, with possible redirection under the feature’s rules.',activation:'Reaction'},
 'Martial Arts':{description:'Use your Monk martial arts die and Dexterity with qualifying Unarmed Strikes and Monk weapons.',activation:'Passive / Bonus Action'},
 'Flurry of Blows':{description:'Spend Focus Points to make additional Unarmed Strikes using a Bonus Action.',activation:'Bonus Action'},
 'Patient Defense':{description:'Use a Bonus Action to Disengage, or spend Focus Points for additional defensive options.',activation:'Bonus Action'},
 'Step of the Wind':{description:'Use a Bonus Action to Dash, or spend Focus Points for additional movement options.',activation:'Bonus Action'},
 'Favored Enemy':{description:'Know Hunter’s Mark and gain its limited free castings as determined by your Ranger level.',activation:'When casting'},
 'Deft Explorer':{description:'Gain Expertise in one proficient skill and learn additional languages.',activation:'Passive'},
 'Roving':{description:'Increase your Speed and gain Climb and Swim Speeds under the feature’s armor restrictions.',activation:'Passive'},
 'Foe Slayer':{description:'Improve the damage die for Hunter’s Mark at the appropriate Ranger level.',activation:'On hit'},
 'Restoring Touch':{description:'Use Lay on Hands points to end eligible conditions as permitted by the feature.',activation:'Bonus Action'},
 'Aura Expansion':{description:'Your Paladin auras extend to the class-defined range.',activation:'Passive aura'},
 'Epic Boon':{description:'Gain the Epic Boon feat selected at the eligible character level; the benefit depends on that feat.',activation:'Varies by feat'},
 'Ability Score Improvement':{description:'Apply the Ability Score Improvement feat or an eligible alternative feat chosen during leveling; the benefit is reflected in saved statistics.',activation:'Passive'},
};
const resourceRecoveryLabel=(pool:{recovery:'short'|'long';shortRecovery?:number})=>pool.recovery==='short'?'Short or Long Rest':pool.shortRecovery!==undefined?`Long Rest; ${pool.shortRecovery} use${pool.shortRecovery===1?'':'s'} on a Short Rest`:'Long Rest';
const FEATURE_ACTIONS:Record<string,string>={'Sneak Attack':'On hit','Cunning Action':'Bonus Action','Cunning Strike':'On hit','Uncanny Dodge':'Reaction','Second Wind':'Bonus Action','Action Surge':'On your turn','Rage':'Bonus Action','Reckless Attack':'On attack','Arcane Recovery':'Short Rest','Lay on Hands':'Bonus Action','Bardic Inspiration':'Bonus Action','Wild Shape':'Bonus Action','Channel Divinity':'Varies by option'};
const earnedTraitName=(name:string)=>name.replace(/\s*\(level \d+\)/i,'');
function WandControls({campaign,name,disabled,onChange}:{campaign:Campaign;name:string;disabled:boolean;onChange:(next:Campaign,message:string)=>Promise<boolean>|boolean|void}){
 const item=ownedMagicWearables(campaign).find(entry=>entry.name===name);
 const inBattle=campaign.companionEncounter?.status==='active';
 const fields=useItemSpellInputs();
 const [copy,setCopy]=useState<number|undefined>();
 const wand=item?magicWandStatus(campaign,item.id,copy)??magicWandStatus(campaign,item.id):null;
 const [target,setTarget]=useState('');
 const [spent,setSpent]=useState(1);
 const [roll,setRoll]=useState('');
 const [confirmed,setConfirmed]=useState(false);
 const [rechargeRoll,setRechargeRoll]=useState('');
 const [error,setError]=useState('');
 if(!wand)return null;
 async function save(action:()=>Campaign,message:string){
  setError('');
  try {
   if(await onChange(action(),message)===false)throw Error('Wand action could not be saved.');
   setTarget('');setRoll('');setRechargeRoll('');setConfirmed(false);setSpent(1);
  } catch(error){setError(error instanceof Error?error.message:'Wand action failed.');}
 }
 return <details className="text-xs" aria-label={name+' charges'}>
  <summary className="cursor-pointer text-gold">{wand.charges} / 7 charges</summary>
  {wand.quantity>1&&<div className="flex items-center gap-2">
   <label>Wand copy <select className="rounded bg-ink" value={wand.copyIndex} onChange={e=>setCopy(Number(e.target.value))}>{wand.copies.map((entry,index)=><option key={index} value={index}>Copy {index+1} · {entry.charges}/7</option>)}</select></label>
   {!wand.held&&<button type="button" disabled={disabled||inBattle} onClick={()=>void save(()=>selectMagicWandCopy(campaign,wand.id,wand.copyIndex),'Wand held.')}>Hold this copy</button>}
  </div>}
  {wand.held&&!wand.ready&&<p>Attune to this copy during a Short Rest.</p>}
  {wand.ready&&wand.charges>0&&<div className="grid gap-1 py-1">
   <label>Charges <select className="rounded border bg-ink px-2 py-1" aria-label="Charges to spend" value={spent} onChange={event=>setSpent(Number(event.target.value))}>{Array.from({length:Math.min(wand.charges,wand.maxSpend)},(_,index)=><option key={index} value={index+1}>{index+1}</option>)}</select></label>
   {inBattle?<ItemSpellFields campaign={campaign} spell={wand.spell} rank={spent} fields={fields}/>:<label>Target or area <input className="w-full rounded border bg-ink px-2 py-1" value={target} maxLength={100} onChange={event=>setTarget(event.target.value)}/></label>}
   {spent===wand.charges&&<label>Last-charge d20 <input className="w-16 rounded border bg-ink px-2 py-1" type="number" min={1} max={20} value={roll} onChange={event=>setRoll(event.target.value)}/></label>}
   <label className="flex items-center gap-2"><input type="checkbox" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)}/> DM confirmed the use and target</label>
   <button type="button" className="min-h-8 rounded border border-gold/35 px-2" disabled={disabled||!inBattle&&!target.trim()||!confirmed} onClick={()=>void save(()=>spendMagicWand(campaign,wand.id,{id:crypto.randomUUID(),spent,target:inBattle?wand.spell:target,confirmed,copyIndex:wand.copyIndex,...fields.request(wand.spell,spent),lastChargeRoll:roll?Number(roll):undefined}),inBattle?'Wand spell resolved.':'Wand use saved for DM adjudication.')}>Spend charges for {wand.spell}</button>
  </div>}
  {wand.canRecharge&&<div className="flex flex-wrap items-center gap-2 py-1">
   <label>Dawn recharge d6 <input className="w-16 rounded border bg-ink px-2 py-1" type="number" min={1} max={6} value={rechargeRoll} onChange={event=>setRechargeRoll(event.target.value)}/></label>
   <button type="button" className="min-h-8 rounded border border-gold/35 px-2" disabled={disabled||!rechargeRoll} onClick={()=>void save(()=>rechargeMagicWand(campaign,wand.id,Number(rechargeRoll),wand.copyIndex),'Dawn recharge saved.')}>Recharge</button>
  </div>}
  {error&&<p role="alert" className="text-red-300">{error}</p>}
 </details>;
}

function InventoryEquipment({campaign,saving,onChange}:{campaign:Campaign;saving:boolean;onChange:(next:Campaign,message:string)=>Promise<boolean>|boolean|void}){
 const [error,setError]=useState('');
 const [discard,setDiscard]=useState<{name:string;quantity:string;expectedQuantity:number}|null>(null);
 const itemRows=(campaign.inventoryLedger?.gear??[]).filter(row=>row.quantity>0).map(row=>({row,item:ITEMS.find(entry=>entry.name.toLowerCase()===row.name.toLowerCase())}));
 const wearables=ownedMagicWearables(campaign);
 const categories=[...new Set(itemRows.map(({item,row})=>item?.category??(MAGIC_ITEMS.some(magic=>magic.name===row.name)?'magic items':'other')))].sort((a,b)=>{const order=['weapon','armor','shield','magic items'];return (order.indexOf(a)<0?order.length:order.indexOf(a))-(order.indexOf(b)<0?order.length:order.indexOf(b))||a.localeCompare(b)});
 const armor=armorEffects(campaign);
 const load=carriedWeight(campaign),capacity=carryingCapacity(campaign);
 const inCombat=campaign.companionEncounter?.status==='active'||!!campaign.combat&&campaign.combat.status!=='completed';
 return <>
  {error&&<p className="text-xs text-red-300" role="alert">{error}</p>}
  {capacity!==null&&load.weight>capacity+1e-8&&<p className="text-xs text-red-300" role="alert">Over carrying capacity. Reduce your load to move.</p>}
  {load.unknown.length>0&&<p className="text-xs text-amber-300">Weight needs DM confirmation for {load.unknown.join(', ')}.</p>}
  {armor.untrainedArmor&&<p className="text-xs text-amber-300">Untrained armor: disadvantage on Strength and Dexterity tests. Spellcasting unavailable.</p>}
  {armor.untrainedShield&&<p className="text-xs text-amber-300">Untrained shield: no AC bonus.</p>}
  {armor.speedPenalty>0&&<p className="text-xs text-amber-300">Armor Strength requirement: speed reduced by {armor.speedPenalty} ft.</p>}
  {armor.stealthDisadvantage&&<p className="text-xs text-amber-300">Armor imposes disadvantage on Stealth.</p>}
  {discard&&<div className="space-y-1 rounded border border-gold/35 p-2 text-sm" role="group" aria-label="Confirm inventory discard">
   <p>Discard {discard.name}?</p>
   <div className="flex flex-wrap items-center gap-2">
    <label>Quantity <input className="w-16 rounded border bg-ink px-2 py-1" type="number" min={1} max={discard.expectedQuantity} value={discard.quantity} onChange={event=>setDiscard({...discard,quantity:event.target.value})}/></label>
    <button type="button" disabled={saving} className="min-h-11 rounded border border-white/25 px-2" onClick={()=>setDiscard(null)}>Cancel</button>
    <button type="button" disabled={saving||inCombat} className="min-h-11 rounded border border-gold/35 px-2" onClick={async()=>{
     setError('');
     try {
      if(await onChange(discardInventoryItem(campaign,discard.name,Number(discard.quantity),discard.expectedQuantity),'Discarded '+discard.name)===false)throw Error('Inventory change could not be saved.');
      setDiscard(null);
     } catch(error){setError(error instanceof Error?error.message:'Discard failed.');}
    }}>Discard</button>
   </div>
  </div>}
  {categories.map(category=><div key={category} className="rounded border border-white/15 text-sm">
   <h4 className="bg-white/5 px-2 py-1 font-semibold">{category==='weapon'?'Weapons':category==='armor'?'Armor':category==='shield'?'Shields':category==='magic items'?'Magic Items':category==='other'?'Other Equipment':category}</h4>
   {itemRows.filter(({item,row})=>(item?.category??(MAGIC_ITEMS.some(magic=>magic.name===row.name)?'magic items':'other'))===category).map(({row,item})=>{
    const slot=category==='weapon'?'weaponId':category==='armor'?'armorId':category==='shield'?'shieldId':null;
    const equipped=!!slot&&campaign.encounterLoadout?.[slot]===item?.id;
    const offhand=!!item&&campaign.encounterLoadout?.offhandWeaponId===item.id;
    const magic=category==='magic items'?MAGIC_ITEMS.find(magic=>magic.name===row.name):undefined;
    const wearable=wearables.find(item=>item.name===row.name);
    return <div key={row.name} className="space-y-1 border-t border-white/10 px-2 py-1.5">
     <div className="flex items-center justify-between gap-2">
      <p><strong>{row.name}</strong> ×{row.quantity}{offhand&&<span className="ml-1 text-gold">Off hand</span>}{wearable?.attuned&&<span className="ml-1 text-gold">Attuned</span>}{(equipped||wearable?.worn)&&<span className="ml-1 text-gold">Equipped</span>}</p>
      <div className="flex shrink-0 gap-1">
     <button type="button" className="ml-1 min-h-11 rounded border border-white/20 px-2 text-xs disabled:opacity-40" disabled={saving||inCombat} aria-label={'Discard '+row.name} onClick={()=>{setError('');setDiscard({name:row.name,quantity:'1',expectedQuantity:row.quantity});document.getElementById('player-equipment')?.scrollIntoView({block:'start'});}}>Discard</button>
      {slot&&item&&<button type="button" disabled={saving||inCombat} className="min-h-11 rounded border border-gold/35 px-2 disabled:opacity-50" aria-label={(equipped?'Unequip ':'Equip ')+row.name} onClick={async()=>{
       setError('');
       try {
        const message=(equipped?'Unequipped ':'Equipped ')+row.name;
        if(await onChange(setPlayerLoadout(campaign,slot,equipped?'':item.id),message)===false)setError('Equipment change could not be saved.');
       } catch(error){setError(error instanceof Error?error.message:'Equipment change failed.');}
      }}>{equipped?'Unequip':'Equip'}</button>}
      {wearable&&<button type="button" disabled={saving||inCombat} className="min-h-11 rounded border border-gold/35 px-2" onClick={async()=>{
       setError('');
       try {
        if(await onChange(wearMagicItem(campaign,wearable.id,!wearable.worn),wearable.worn?'Removed '+row.name:'Equipped '+row.name)===false)setError('Equipment change could not be saved.');
       } catch(error){setError(error instanceof Error?error.message:'Equipment change failed.');}
      }}>{wearable.worn?'Unequip':'Equip'}</button>}
      </div>
     </div>
     {item?.properties?.includes('Light')&&campaign.encounterLoadout?.weaponId&&<button type="button" className="min-h-11 rounded border border-gold/35 px-2 text-xs disabled:opacity-40" disabled={saving||inCombat} aria-label={offhand?'Clear '+row.name+' from off hand':'Equip '+row.name+' in off hand'} onClick={async()=>{
      setError('');
      try {
       if(await onChange(setPlayerLoadout(campaign,'offhandWeaponId',offhand?'':item.id),offhand?'Off hand cleared.':'Offhand weapon equipped.')===false)throw Error('Equipment change could not be saved.');
      } catch(error){setError(error instanceof Error?error.message:'Equipment change failed.');}
     }}>{offhand?'Clear off hand':'Equip in off hand'}</button>}
     <details className="text-xs text-parchment/75" aria-label={'Details for '+row.name}>
      <summary className="cursor-pointer py-1 text-gold">Details{item?' · '+Number(((item.weight/(item.packQuantity??1))*row.quantity).toFixed(3))+' lb':''}</summary>
      {item&&<div className="space-y-1 pt-1 text-xs text-parchment/75">
      <p>{Number(((item.weight/(item.packQuantity??1))*row.quantity).toFixed(3))} lb · {merchantItemFacts(item).join(' · ')}</p>
      <p>{merchantItemDescription(item)}</p>
     </div>}
     {magic&&<p className="text-xs text-parchment/75">{magic.description}</p>}
     {wearable&&<WandControls campaign={campaign} name={row.name} disabled={saving} onChange={onChange}/>}
     {magic&&(!wearable||!wearable.protection&&!wearable.id.startsWith('wand-'))&&row.name!=='Potion of Resistance'&&!isStrengthPotion(row.name)&&!isHealingPotion(row.name)&&<p className="text-xs text-amber-300">Item effects require DM adjudication.</p>}
     {wearable?.attunement&&!wearable.attuned&&<p className="text-xs text-amber-300">Requires attunement during a Short Rest.</p>}
     </details>
    </div>;
   })}
  </div>)}
 </>;
}

export function ImportedCharacterSheet({campaign,saving,onChange,consumables,allies,potionPanel,development=false}:{campaign:Campaign;saving:boolean;onChange:(next:Campaign,message:string)=>Promise<boolean>|boolean|void;consumables?:ReactNode;allies?:ReactNode;potionPanel?:ReactNode;development?:boolean}){
 const c=campaign.character!,identity=campaign.characterIdentity!,cls=classSummary(identity.classId),attack=playerEquippedAttack(campaign),handoff=campaignAdvancementReview(campaign);
 const sheet=playerSheetSummary(campaign);
 const luck=luckPoints(campaign);
 const displayedResources=luck.maximum>0?{...c.resources,'Luck Points':{maximum:luck.maximum,used:luck.used,recovery:'long' as const}}:c.resources??{};
 const mastered=campaign.characterBuild?.selections.classChoices?.['weapon-mastery']??[];
 const equippedItem=attack?ITEMS.find(item=>item.name.toLowerCase()===attack.name.toLowerCase()):undefined;
 const species=SPECIES.find(entry=>entry.id===identity.speciesId);
 const lineage=species?.lineages?.find(entry=>entry.id===identity.lineageId);
 const background=campaign.characterBuild?resolveBackground(campaign.characterBuild.selections,campaign.characterBuild.rules.allowCompatibleLegacy):undefined;
 const earnedClassProgression=earnedClassMilestones(identity.classId,c.level??1,cls?.features??[]);
 const earnedFeats=[...(background?.feat?[{name:background.feat,source:'Background'}]:[]),...(campaign.importedEarnedFeats??[]).filter(feat=>feat.level<=(c.level??1)).map(feat=>({name:feat.name,source:'Level '+feat.level}))];
 const subclass=subclassesForClass(identity.classId).find(entry=>entry.id===campaign.importedSubclassId&& (c.level??1)>=entry.unlockLevel);
 const spellcasting=spellcastingAtLevel(identity.classId,c.level??1);
 const castingAbility=identity.classId==='rogue'&&campaign.importedSubclassId==='rogue-arcane-trickster'?'int':spellcasting?.ability?.toLowerCase() as keyof typeof c.scores|undefined;
 const spellBonus=castingAbility!==undefined?c.proficiencyBonus+abilityModifier(c.scores[castingAbility]):undefined;
 const slots=[{rank:1,total:c.spellSlots?.level1??0,used:c.spellSlots?.usedLevel1??0},{rank:2,total:c.spellSlots?.level2??0,used:c.spellSlots?.usedLevel2??0},...[3,4,5,6,7,8,9].map(rank=>({rank,total:(c.spellSlots as Record<string,number>|undefined)?.[`level${rank}`]??0,used:(c.spellSlots as Record<string,number>|undefined)?.[`usedLevel${rank}`]??0}))].filter(slot=>slot.total>0);
 const knownSpells=[...new Set([...(c.cantrips??[]),...(c.preparedSpells??[])])];
 const savedCantrips=new Set(c.cantrips??[]);
 const savedPrepared=new Set(c.preparedSpells??[]);
 const playerTurn=campaign.companionEncounter?.status==='active'&&campaign.companionEncounter.order[campaign.companionEncounter.turnIndex]==='nighthawk'&&campaign.companionEncounter.participants.nighthawk?.hp>0;
 const resolveSpell=(name:string)=>SPELL_BY_ID[name]??SPELLS.find(entry=>entry.name.toLowerCase()===name.toLowerCase()||entry.id===name.toLowerCase());
 const [hpGain,setHpGain]=useState(5),[subclassId,setSubclassId]=useState(''),[arcaneCantrips,setArcaneCantrips]=useState<string[]>([]),[arcaneSpells,setArcaneSpells]=useState<string[]>([]),[warlockInvocations,setWarlockInvocations]=useState<string[]>([]),[warlockSpell,setWarlockSpell]=useState(''),[wizardBook,setWizardBook]=useState<string[]>([]),[wizardPrepared,setWizardPrepared]=useState<string[]>([]),[wizardPortents,setWizardPortents]=useState<string[]>(['','']),[featPlan,setFeatPlan]=useState(''),[legacyApproved,setLegacyApproved]=useState(false),[firstASI,setFirstASI]=useState<Ability>('Dex'),[secondASI,setSecondASI]=useState<Ability>('Dex'),[featAbility,setFeatAbility]=useState<Ability>('Dex'),[skillProficiency,setSkillProficiency]=useState<Skill>('Acrobatics'),[skillExpertise,setSkillExpertise]=useState<Skill>('Acrobatics'),[rogueExpertise,setRogueExpertise]=useState<Skill[]>([]),[confirmed,setConfirmed]=useState(false),[error,setError]=useState(''),[xpAmount,setXpAmount]=useState(0),[xpReason,setXpReason]=useState('');
 const [activeSection,setActiveSection]=useState<'Character'|'Combat'|'Equipment'|'Features & Spells'>('Character');
  const signed=(value:number)=>value>=0?'+'+value:String(value);
 const advancement=advancementStatus(campaign);
 const nextLevel=(c.level??1)+1;
 const arcaneAdvancement=arcaneTricksterAdvancement(campaign,nextLevel);
 const choice:ImportedLevelChoice={hpGain,subclassId,arcaneCantrips,arcaneSpells,warlockInvocations,warlockSpells:warlockSpell?[warlockSpell]:[],wizardBookSpells:wizardBook,wizardPrepared,wizardPortents:nextLevel===3&&identity.classId==='wizard'?wizardPortents.map(Number):[],featPlan,featAbility,legacyApproved,skillProficiency,skillExpertise,rogueExpertise,abilityIncreases:featPlan==='Ability Score Improvement'?{[firstASI]:firstASI===secondASI?2:1,...(firstASI===secondASI?{}:{[secondASI]:1})}:undefined,confirm:confirmed};
 const issues=restedLevelUpIssues(campaign,choice);

 return <section className="space-y-3 px-2" aria-label="Imported player character">
 {development?<section aria-label="Imported player development tools" className="space-y-4"><h2 className="font-serif text-2xl">Player development tools</h2> <SubclassActorManager campaign={campaign} saving={saving} onChange={onChange}/><CompanionEncounterPanel campaign={campaign} saving={saving} onChange={onChange}/>
 <section aria-label="Saved character build"><h3 className="font-semibold">Background and character choices</h3>{campaign.characterBuild?<><p>Class choices: {Object.entries(campaign.characterBuild.selections.classChoices??{}).map(([name,values])=>name+": "+values.join(", ")).join(" · ")}</p><p>Spellbook: {campaign.characterBuild.selections.magic?.spellbook.join(", ")||"None"}</p><p>Invocations: {campaign.characterBuild.selections.magic?.invocations.join(", ")||"None"}</p><p>Origin magic: {campaign.characterBuild.selections.originMagic?.spell??"None"} · {campaign.characterBuild.selections.originMagic?.ability}</p><p>Equipped builder weapons: {campaign.characterBuild.selections.equipment?.equipped.weapons.join(", ")||"None"}</p></>:<p>Original builder choices were not recorded in this older save. Existing statistics and spent resources are preserved.</p>}</section>
<PlayerRestPanel key={campaign.id} campaign={campaign} saving={saving} onChange={onChange}/> <details aria-label="Manual XP award" className="rounded border border-white/20 p-3 text-sm"><summary>Manual XP award (DM tool)</summary><p className="text-xs opacity-75">Record an earned XP award with a reason. This is not an automatic reward.</p><label className="block">XP <input aria-label="Award XP amount" type="number" min="1" max="100000" className="ml-2 w-24 rounded bg-ink p-1" value={xpAmount} onChange={e=>setXpAmount(Number(e.target.value))}/></label><label className="block">Reason <input aria-label="Award XP reason" className="ml-2 rounded bg-ink p-1" value={xpReason} onChange={e=>setXpReason(e.target.value)}/></label><button type="button" disabled={saving||!Number.isSafeInteger(xpAmount)||xpAmount<1||xpAmount>100000||!xpReason.trim()} onClick={()=>{try{const next=awardExperience(campaign,xpAmount,xpReason,crypto.randomUUID());setXpAmount(0);setXpReason('');void onChange(next,`Awarded ${xpAmount} XP.`)}catch(e){setError(String(e))}}}>Record XP award</button></details>
</section>:<>
 <div className="sticky top-0 z-20 -mx-2 rounded-lg border border-gold/30 bg-ink/95 px-2 py-2 shadow-md backdrop-blur" aria-label="Persistent character summary">
 <div className="flex justify-between gap-2"><div className="min-w-0"><h2 className="truncate font-serif text-base">{identity.name}</h2><p className="truncate text-[11px] text-parchment/70">{species?.name??identity.speciesId} · {cls?.name??identity.classId}{subclass?' / '+subclass.name:''} · Level {c.level??1}</p></div><span className="shrink-0 text-xs text-gold">HP {c.currentHitPoints}/{c.maxHitPoints}</span></div>
 <nav aria-label="Character sheet sections" className="mt-2 grid grid-cols-4 gap-1">{(['Character','Combat','Equipment','Features & Spells'] as const).map(name=><button key={name} type="button" aria-label={'Show '+name} aria-current={activeSection===name?'page':undefined} onClick={()=>{setActiveSection(name);window.scrollTo({top:0,behavior:'instant'});}} className={'min-h-11 rounded-md border px-0.5 py-1 text-[11px] leading-tight '+(activeSection===name?'border-gold bg-gold/15 font-semibold text-gold':'border-white/15 text-parchment/80')}>{name}</button>)}</nav>
 </div>
 {activeSection==='Character'&&<div className="space-y-3" aria-label="Character section">
 <div className="rounded-lg border border-gold/25 bg-panel/50 px-2.5 py-2" aria-label="Character experience progress">
 <div className="flex justify-between text-xs"><span>Level {c.level??1} Progress</span><span className="tabular-nums">{campaign.xp??0} / {(c.level??1)>=20?'MAX':xpThresholds[Math.min(c.level??1,19)]} XP</span></div>
 <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gold" style={{width:(c.level??1)>=20?'100%':Math.min(100,Math.max(0,100*((campaign.xp??0)-(xpThresholds[Math.max(0,(c.level??1)-1)]??0))/Math.max(1,xpThresholds[Math.min(c.level??1,19)]-(xpThresholds[Math.max(0,(c.level??1)-1)]??0))))+'%'}}/></div>
 </div>
 {advancement.eligible&&<section aria-label="Advancement eligibility" className="rounded-lg border border-gold/40 p-3 text-sm"><strong>Level {advancement.target} earned</strong><p>{advancement.rested?'Safe long rest recorded. Review advancement choices when supported.':'Complete a safe long rest to unlock advancement review.'}</p><p className="text-xs opacity-70">No abilities are granted automatically.</p></section>}
 {advancement.allies.some(a=>a.target>a.level)&&<section aria-label="Companion advancement eligibility" className="rounded-lg border border-gold/30 p-3 text-xs">{advancement.allies.filter(a=>a.target>a.level).map(a=><p key={a.id}>{a.name}: level {a.target} eligible{a.rested?' · safe rest recorded':' · awaiting safe rest'}. Companion class mechanics above level 3 remain unsupported.</p>)}</section>}
 <div id="player-identity" aria-label="Character identity" className="rounded-lg border border-white/15 px-2.5 py-2 text-sm text-parchment/80">Background: {background?.name??identity.backgroundId} · Lineage: {lineage?.name??species?.name??identity.speciesId}</div>

 <details className="rounded-lg border border-white/15 px-2.5 py-2" aria-label="Character details"><summary className="cursor-pointer text-sm font-semibold">Character Details</summary><div className="space-y-1 pt-2 text-sm"><p>Background: {identity.backgroundId} · Lineage: {identity.lineageId??identity.speciesId}</p>{identity.pronouns&&<p>Pronouns: {identity.pronouns}</p>}{identity.appearance&&<p>Appearance: {identity.appearance}</p>}{identity.personality&&<p>Personality: {identity.personality}</p>}{identity.backstory&&<p>Backstory: {identity.backstory}</p>}</div></details>
 <SheetSection id="player-abilities" label="Player ability scores" title="Abilities, Saving Throws & Skills">
 <div className="grid grid-cols-3 gap-1.5" aria-label="Ability score tiles">
 {abilities.map(a=><details key={a} aria-label={a.toUpperCase()+' ability group'} className="group min-w-0 rounded-lg border border-gold/25 bg-ink/30 open:col-span-3">
 <summary className="cursor-pointer list-none rounded-lg p-1.5 text-center [&::-webkit-details-marker]:hidden">
  <span className="block text-[11px] font-semibold uppercase">{a}</span>
  <strong className="block text-xl leading-6 tabular-nums">{c.scores[a]}</strong>
  <span className="block text-xs text-gold">{signed(abilityModifier(c.scores[a]))}</span>
 </summary>
 <div className="space-y-1 border-t border-white/10 px-2 pb-2 pt-1">
 <DetailRow label="Saving Throw"><span aria-label={a.toUpperCase()+' saving throw'}>{c.savingThrowProficiencies?.includes(a)?'● ':'○ '}{signed(savingThrowModifier(c,a)+magicProtectionBonus(campaign))}</span></DetailRow>
 {(Object.keys(skillAbility) as Skill[]).filter(skill=>skillAbility[skill]===a).map(skill=><DetailRow key={skill} label={skill}><span>{c.expertiseSkills?.includes(skill)?'◆ ':c.proficientSkills.includes(skill)?'● ':'○ '}{signed(skillModifier(c,skill))}</span></DetailRow>)}
 </div></details>)}
 </div>
 <details className="rounded border border-white/10 px-2 py-2" aria-label="All skills"><summary className="cursor-pointer text-sm font-medium">All Skills</summary><div className="mt-2 grid gap-x-3 sm:grid-cols-2">{(Object.keys(skillAbility) as Skill[]).sort((a,b)=>a.localeCompare(b)).map(skill=><DetailRow key={skill} label={skill}><span>{c.expertiseSkills?.includes(skill)?'◆ ':c.proficientSkills.includes(skill)?'● ':'○ '}{signed(skillModifier(c,skill))}</span></DetailRow>)}</div></details>
 <p className="text-[11px] text-parchment/60">○ Not Proficient · ● Proficient · ◆ Expertise</p>
 </SheetSection>
 <section id="player-training" className="scroll-mt-36 rounded-lg border border-white/15 p-2.5 space-y-2" aria-label="Equipment training and proficiencies"><h3 className="font-semibold">Equipment Training & Proficiencies</h3>
 <p className="text-sm"><strong>Armor training:</strong> {cls?.armor.join(', ')||'None'}</p><p className="text-sm"><strong>Weapon proficiencies:</strong> {c.weaponProficiencies?.join(', ')||cls?.weapons.join(', ')||'None'}</p><p className="text-sm"><strong>Tool proficiencies:</strong> {sheet?.tools.join(', ')||'None verified'}</p><p className="text-xs opacity-70">Includes confirmed background tool selection and any saved replacement. Languages are not inferred without saved choices.</p>
 </section>
 {allies}
 <details aria-label="Character advancement" open={advancement.eligible&&advancement.rested?true:undefined} className="rounded-lg border border-gold/25 bg-panel/50 px-2.5 py-2">
 <summary className="cursor-pointer text-sm font-semibold">Advancement & Level-Up</summary>
 <div className="mt-2 space-y-3">
 {advancement.eligible&&!advancement.rested&&<p role="status" className="text-sm text-gold">Level {nextLevel} earned. After a safe DM-approved Long Rest, review your choices here. No city is required.</p>}
 {!advancement.eligible&&nextLevel<=20&&<p className="text-sm opacity-70">Level {nextLevel} requires {xpThresholds[nextLevel-1]} XP.</p>}
 {handoff.available&&<section aria-label="Next level forecast handoff" className="rounded-lg border border-gold/30 p-3 text-sm"><h3 className="font-semibold">Next level · {handoff.nextLevel}</h3><p>{handoff.plan?.choice??'No ASI or feat planned for this level'}</p>{handoff.plan?.changes.map(change=><p key={change}>{change}</p>)}{handoff.plan?.issues.map(issue=><p key={issue} className="text-amber-200">{issue}</p>)}<p className="text-xs opacity-75">Forecast only. The actual level-up requires confirmation and is not automatically applied.</p></section>}
 {advancement.eligible&&levelSupport(identity.classId,nextLevel).mechanics==='blocked'&&<p role="status" className="text-sm text-amber-200">Level {nextLevel} earned, but its mechanics are not ready: {levelSupport(identity.classId,nextLevel).reason} Your XP is preserved; no unsupported benefits are granted.</p>}
 {advancement.eligible&&levelSupport(identity.classId,nextLevel).mechanics==='supported'&&<section aria-label="Imported character level-up" className="space-y-2 rounded-lg border border-gold/30 p-3 text-sm"><h3 className="font-semibold">Level {nextLevel} — Confirm advancement</h3><p>A confirmed safe long rest and complete mechanical choices are required. Only one level advances at a time.</p>{identity.classId==='rogue'&&nextLevel===6&&<fieldset aria-label="Rogue level 6 Expertise"><legend>Choose two additional Expertise skills</legend>{c.proficientSkills.filter(skill=>!c.expertiseSkills?.includes(skill)).map(skill=><label key={skill} className="inline-flex gap-1 mr-3"><input type="checkbox" checked={rogueExpertise.includes(skill)} onChange={e=>setRogueExpertise(v=>e.target.checked?[...v,skill]:v.filter(x=>x!==skill))}/>{skill}</label>)}</fieldset>}<label className="block">HP gained <input aria-label="Level-up hit points" type="number" className="ml-2 w-20 rounded bg-ink p-1" value={hpGain} onChange={e=>setHpGain(Number(e.target.value))}/></label>{identity.classId==='rogue'&&nextLevel===19&&<label className="block">Epic Boon (recorded as reference only) <select aria-label="Level-19 Epic Boon" className="ml-2 rounded bg-ink p-2" value={featPlan} onChange={e=>setFeatPlan(e.target.value)}><option value="">Choose Epic Boon</option>{EPIC_BOONS.map(feat=><option key={feat.name} value={feat.name}>{feat.name}</option>)}</select></label>}{nextLevel===3&&<label className="block">Subclass <select aria-label="Level-up subclass" className="ml-2 rounded bg-ink p-2" value={subclassId} onChange={e=>setSubclassId(e.target.value)}><option value="">Choose subclass</option>{subclassesForClass(identity.classId).map(sc=><option key={sc.id} value={sc.id} disabled={!(identity.classId==='rogue'&&sc.id==='rogue-arcane-trickster'||identity.classId==='warlock'&&sc.id==='warlock-celestial'||identity.classId==='wizard'&&sc.id==='wizard-diviner')}>{sc.name}{!(identity.classId==='rogue'&&sc.id==='rogue-arcane-trickster'||identity.classId==='warlock'&&sc.id==='warlock-celestial'||identity.classId==='wizard'&&sc.id==='wizard-diviner')?' (not yet supported)':''}</option>)}</select></label>}{identity.classId==='wizard'&&<div aria-label="Wizard advancement choices" className="space-y-2"><p>Spellbook: {(campaign.importedWizardSpellbook??campaign.characterBuild?.selections?.magic?.spellbook?.map(id=>SPELL_BY_ID[id]?.name??id)??[]).join(', ')}</p>{[0,1].map(i=><label className="block" key={i}>New spellbook spell {i+1} <select aria-label={`Wizard spellbook addition ${i+1}`} className="rounded bg-ink p-1" value={wizardBook[i]??''} onChange={e=>setWizardBook(old=>{const next=[...old];next[i]=e.target.value;return next})}><option value="">Choose</option>{[...SPELLS.filter(sp=>sp.classes.includes('wizard')&&sp.level===1).map(sp=>({name:sp.name,level:1})),...(nextLevel>=3?WIZARD_LEVEL2_SPELLS.map(name=>({name,level:2})):[])].filter(sp=>!(campaign.importedWizardSpellbook??campaign.characterBuild?.selections?.magic?.spellbook?.map(id=>SPELL_BY_ID[id]?.name??id)??[]).includes(sp.name)).map(sp=><option key={sp.name} value={sp.name}>{sp.name} (level {sp.level})</option>)}</select></label>)}<fieldset><legend>Prepared spells — choose {nextLevel+3}</legend>{[...new Set([...(campaign.importedWizardSpellbook??campaign.characterBuild?.selections?.magic?.spellbook?.map(id=>SPELL_BY_ID[id]?.name??id)??[]),...wizardBook.filter(Boolean)])].map(name=><label key={name} className="block"><input type="checkbox" aria-label={`Prepare ${name}`} checked={wizardPrepared.includes(name)} onChange={e=>setWizardPrepared(old=>e.target.checked?[...old,name]:old.filter(n=>n!==name))}/>{name}</label>)}</fieldset>{nextLevel===3&&<div>{[0,1].map(i=><label key={i} className="block">Portent roll {i+1} <input aria-label={`Wizard Portent roll ${i+1}`} type="number" min="1" max="20" className="w-16 rounded bg-ink" value={wizardPortents[i]} onChange={e=>setWizardPortents(old=>old.map((n,j)=>i===j?e.target.value:n))}/></label>)}<p className="text-xs">Record actual verified d20 rolls. Only Diviner is currently supported.</p></div>}<p className="text-xs opacity-75">Wizard level-2 spells are available at character level 3. Spell effects still require DM adjudication.</p></div>}{identity.classId==='warlock'&&<div className="space-y-2" aria-label="Warlock advancement choices">{nextLevel===2&&[0,1].map(i=><label key={i} className="block">Invocation {i+1} <select aria-label={`Warlock invocation ${i+1}`} className="rounded bg-ink p-1" value={warlockInvocations[i]??''} onChange={e=>setWarlockInvocations(old=>{const next=[...old];next[i]=e.target.value;return next})}><option value="">Choose</option>{['Armor of Shadows','Mask of Many Faces','Agonizing Blast'].map(name=><option key={name} disabled={(campaign.characterBuild?.selections.magic?.invocations??[]).includes(name)||name==='Agonizing Blast'&&!c.cantrips?.includes('Eldritch Blast')}>{name}</option>)}</select></label>)}<label className="block">New Warlock spell <select aria-label="Warlock advancement spell" className="rounded bg-ink p-1" value={warlockSpell} onChange={e=>setWarlockSpell(e.target.value)}><option value="">Choose</option>{SPELLS.filter(sp=>sp.level===1&&sp.classes.includes('warlock')&&!c.preparedSpells?.includes(sp.name)).map(sp=><option key={sp.id}>{sp.name}</option>)}</select></label><p className="text-xs opacity-75">Pact slots: 2 at level 2–4; slot rank increases to 2 at level 3. Currently catalogued level-1 spells can be cast using those slots; level-2 spell choices are blocked until implemented.</p></div>}{nextLevel===3&&subclassId==='rogue-arcane-trickster'&&<div className="space-y-2"><p>Mage Hand is granted automatically. Choose two other Wizard cantrips and three level-1 Wizard spells.</p>{[0,1].map(i=><label key={'cantrip'+i} className="block">Cantrip {i+1} <select aria-label={`Arcane cantrip ${i+1}`} className="rounded bg-ink p-1" value={arcaneCantrips[i]??''} onChange={e=>setArcaneCantrips(old=>{const next=[...old];next[i]=e.target.value;return next})}><option value="">Choose</option>{SPELLS.filter(sp=>sp.level===0&&sp.classes.includes('wizard')&&sp.name!=='Mage Hand').map(sp=><option key={sp.id}>{sp.name}</option>)}</select></label>)}{[0,1,2].map(i=><label key={'spell'+i} className="block">Level-1 spell {i+1} <select aria-label={`Arcane spell ${i+1}`} className="rounded bg-ink p-1" value={arcaneSpells[i]??''} onChange={e=>setArcaneSpells(old=>{const next=[...old];next[i]=e.target.value;return next})}><option value="">Choose</option>{SPELLS.filter(sp=>sp.level===1&&sp.classes.includes('wizard')).map(sp=><option key={sp.id}>{sp.name}</option>)}</select></label>)}</div>}{identity.classId==='rogue'&&arcaneAdvancement&&!!(arcaneAdvancement.spellCount||arcaneAdvancement.cantripCount)&&<fieldset aria-label="Arcane Trickster spell progression"><legend>Arcane Trickster prepared spells</legend><p>Choose supported Wizard spells. Existing spells remain prepared.</p>{Array.from({length:arcaneAdvancement.spellCount},(_,i)=><label key={i} className="block">New spell {i+1} <select aria-label={`Arcane Trickster new spell ${i+1}`} className="rounded bg-ink p-1" value={arcaneSpells[i]??''} onChange={e=>setArcaneSpells(old=>{const next=[...old];next[i]=e.target.value;return next})}><option value="">Choose</option>{arcaneAdvancement.spellOptions.map(name=><option key={name}>{name}</option>)}</select></label>)}</fieldset>}{arcaneAdvancement&&Array.from({length:arcaneAdvancement.cantripCount},(_,i)=><label key={'new-cantrip-'+i} className="block">New cantrip <select aria-label={`Arcane Trickster new cantrip ${i+1}`} className="rounded bg-ink p-1" value={arcaneCantrips[i]??''} onChange={e=>setArcaneCantrips(old=>{const next=[...old];next[i]=e.target.value;return next})}><option value="">Choose</option>{arcaneAdvancement.cantripOptions.map(name=><option key={name}>{name}</option>)}</select></label>)}{nextLevel===9&&identity.classId==='rogue'&&<p>Level 9: Sneak Attack 5d6; Arcane Trickster gains Magical Ambush when casting while hidden.</p>}{(nextLevel===4||identity.classId==='rogue'&&(nextLevel===8||nextLevel===10||nextLevel===12||nextLevel===16))&&<><label className="block">Improvement <select aria-label="Level-up improvement" className="mt-1 block w-full min-w-0 max-w-full rounded bg-ink p-2 sm:ml-2 sm:mt-0 sm:inline-block sm:w-auto" value={featPlan} onChange={e=>setFeatPlan(e.target.value)}><option value="">Choose</option><option value="Ability Score Improvement">Ability Score Improvement</option><option value="Skill Expert">Skill Expert (+1 ability, proficiency, expertise)</option>{identity.classId==='rogue'&&<option value="Elven Accuracy">Elven Accuracy (2017 legacy, DM approval)</option>}</select></label>{featPlan==='Elven Accuracy'&&<div className="space-y-2"><label>Ability +1 <select aria-label="Elven Accuracy ability" value={featAbility} onChange={e=>setFeatAbility(e.target.value as Ability)}>{(['Dex','Int','Wis','Cha'] as const).map(a=><option key={a}>{a}</option>)}</select></label><label className="block"><input aria-label="DM approves legacy Elven Accuracy" type="checkbox" checked={legacyApproved} onChange={e=>setLegacyApproved(e.target.checked)}/> DM explicitly approves this 2017 legacy feat</label></div>}{featPlan==='Skill Expert'&&<div className="space-y-2"><label className="block">Ability +1 <select aria-label="Feat ability" className="rounded bg-ink p-2" value={featAbility} onChange={e=>setFeatAbility(e.target.value as Ability)}>{ABILITIES.map(a=><option key={a}>{a}</option>)}</select></label><label className="block">New skill <select aria-label="Feat new proficiency" className="rounded bg-ink p-2" value={skillProficiency} onChange={e=>setSkillProficiency(e.target.value as Skill)}>{Object.keys(skillAbility).map(a=><option key={a}>{a}</option>)}</select></label><label className="block">Expertise <select aria-label="Feat expertise" className="rounded bg-ink p-2" value={skillExpertise} onChange={e=>setSkillExpertise(e.target.value as Skill)}>{Object.keys(skillAbility).map(a=><option key={a}>{a}</option>)}</select></label></div>}{featPlan==='Ability Score Improvement'&&<div className="flex flex-wrap gap-2"><select aria-label="First ASI ability" className="rounded bg-ink p-2" value={firstASI} onChange={e=>setFirstASI(e.target.value as Ability)}>{ABILITIES.map(a=><option key={a}>{a}</option>)}</select><select aria-label="Second ASI ability" className="rounded bg-ink p-2" value={secondASI} onChange={e=>setSecondASI(e.target.value as Ability)}>{ABILITIES.map(a=><option key={a}>{a}</option>)}</select></div>}<p className="text-xs opacity-75">Skill Expert is supported with all selections. Other feats remain blocked until their benefits are implemented.</p></>}<label className="flex items-center gap-2 py-2"><input className="h-5 w-5 shrink-0" type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> I confirm these level-up choices</label>{issues.map(issue=><p key={issue} className="text-amber-200">{issue}</p>)}{error&&<p role="alert">{error}</p>}<button type="button" disabled={saving||issues.length>0||!advancement.rested} className="rounded bg-gold px-3 py-2 text-ink disabled:opacity-40" onClick={()=>{void (async()=>{try{const next=applyRestedLevelUp(campaign,choice);const saved=await onChange(next,`Level ${nextLevel} confirmed and saved.`);if(saved===false)throw Error('Level-up save failed. No advancement was confirmed.');setError('');setConfirmed(false);setArcaneSpells([]);setArcaneCantrips([]);setWarlockInvocations([]);setWarlockSpell('');setWizardBook([]);setWizardPrepared([]);setWizardPortents(['','']);}catch(e){setError(String(e))}})()}}>Confirm and save level {nextLevel}</button></section>}
 </div></details>
 </div>}
 {activeSection==='Combat'&&<div className="space-y-3" aria-label="Combat section">
 <SheetSection id="player-combat" label="Combat and vital statistics" title="Combat & Defenses">
 <div className="grid grid-cols-3 gap-1.5">
 <StatTile label="Armor Class" value={sheet?.armorClass??'—'}/>
 <StatTile label="Initiative" value={signed(sheet?.initiative??0)}/>
 <StatTile label="Speed" value={c.speed} detail="ft"/>
 </div>
 <div className="grid grid-cols-2 gap-x-3">
 <DetailRow label="Proficiency Bonus">{signed(c.proficiencyBonus)}</DetailRow>
 <DetailRow label="Passive Perception">{10+skillModifier(c,'Perception')}</DetailRow>
 </div>
 <DetailRow label="Conditions">{c.conditions?.join(', ')||'None'}</DetailRow>
 </SheetSection>
 <section id="player-vitality" className="scroll-mt-36 rounded-lg border border-gold/25 p-2.5 space-y-2" aria-label="Hit points and Hit Dice">
 <h3 className="font-semibold">Hit Points & Recovery</h3>
 <div className="grid grid-cols-3 gap-1.5 text-sm"><div className="rounded-lg border border-white/10 p-2"><span className="block text-xs opacity-70">Current / maximum HP</span><strong className="text-xl">{c.currentHitPoints} / {c.maxHitPoints}</strong></div><div className="rounded-lg border border-white/10 p-2"><span className="block text-xs opacity-70">Temporary HP</span><strong className="text-xl">{c.temporaryHitPoints??0}</strong></div><div className="rounded-lg border border-white/10 p-2"><span className="block text-xs opacity-70">Hit Dice remaining</span><strong>{campaign.hitDiceRemaining??c.level??1} / {c.level??1}</strong> <span className="text-xs">d{cls?.hitDie}</span></div></div>
 <div aria-label="Death saving throws" className="rounded-lg border border-white/10 p-2 text-sm"><h4 className="font-medium">Death saving throws</h4><p>Successes: {'●'.repeat(c.deathSaves?.successes??0)}{'○'.repeat(3-(c.deathSaves?.successes??0))}</p><p>Failures: {'●'.repeat(c.deathSaves?.failures??0)}{'○'.repeat(3-(c.deathSaves?.failures??0))}</p><p className="text-xs opacity-70">{c.deathSaves?.dead?'Dead':c.deathSaves?.stable?'Stable':(c.currentHitPoints??0)>0?'Not dying':'Awaiting death-save resolution'}</p></div>
 </section>
 <section id="player-attacks" className="scroll-mt-36 rounded-lg border border-white/15 p-2.5 space-y-2" aria-label="Attacks and damage cantrips"><h3 className="font-semibold">Attacks & Weapon Mastery</h3>
 <div className="rounded-lg border border-gold/20 p-2 text-sm" aria-label="Equipped weapon attack">{attack?<><h4 className="font-semibold">{attack.name}</h4><p>Attack {signed(attack.attackModifier)} · Damage {attack.damageDice} {signed(attack.damageModifier)}</p><p>Damage type: {equippedItem?.damage??'See equipped weapon'}</p><p>Properties: {equippedItem?.properties?.join(', ')||'None listed'}</p><p>Mastery: {equippedItem?.mastery??'None listed'} · {mastered.some(name=>name.toLowerCase()===attack.name.toLowerCase())?'Trained':'Not selected'}</p></>:<p>Equip an owned weapon in the shared encounter.</p>}</div>
 <div aria-label="Owned weapon attacks" className="space-y-2">{sheet?.attacks.map(a=><div key={a.name} className="rounded-lg border border-white/10 p-2 text-sm"><strong>{a.name}</strong> <span className="text-xs opacity-70">×{a.quantity}{a.equipped?' · Equipped':''}</span><p>Attack {signed(a.attackModifier)} · Damage {a.damage} {signed(a.damageModifier)} · {a.proficient?'Proficient':'Not proficient'}</p><p className="text-xs">Mastery: {a.mastery??'None'} · {a.masteryTrained?'Selected':'Not selected'}</p></div>)}{!sheet?.attacks.length&&<p className="text-sm opacity-70">No verified weapons in inventory.</p>}</div>
 <p className="text-xs">Selected weapon masteries: {mastered.join(', ')||'None'}</p>
 </section>
 <PlayerRestPanel key={campaign.id} campaign={campaign} saving={saving} onChange={onChange}/>
 {potionPanel}
 </div>}
 {activeSection==='Equipment'&&<div className="space-y-3" aria-label="Equipment section">
 <section id="player-equipment" className="scroll-mt-36 space-y-2" aria-label="Equipment and inventory">
  <h3 className="font-semibold">Equipment and Inventory</h3>
  <div className="flex justify-between gap-2 text-sm">
   <span>{formatFrontierPrice(walletCopper(campaign.inventoryLedger?.currency))}</span>
   <span>{carriedWeight(campaign).weight.toFixed(1)} / {carryingCapacity(campaign)??'—'} lb</span>
  </div>
  <MagicDiscoveryPanel campaign={campaign} saving={saving} onChange={onChange}/>
  <InventoryEquipment campaign={campaign} saving={saving} onChange={onChange}/>
  {consumables}
 </section>
 </div>}
 {activeSection==='Features & Spells'&&<div className="space-y-3" aria-label="Features & Spells section">
 <section id="player-features" className="scroll-mt-36 space-y-3 rounded-lg border border-white/15 p-2.5" aria-label="Class features"><h3 className="font-semibold">Earned Features & Traits</h3><details className="text-xs text-parchment/70"><summary className="cursor-pointer">About Feature Actions</summary><p className="pt-1">Only earned features are listed. Descriptions are rules references; actions are executable only when offered by the encounter or adventure interface.</p></details>
 {identity.classId==='rogue'&&<div aria-label="Rogue rules reference" className="rounded-lg border border-gold/30 p-3 text-sm space-y-1"><h4 className="font-semibold">Rogue · level {c.level??1}</h4><p>Sneak Attack <strong>{rogueSheetReference(c.level??1).sneakAttack}</strong> · Once per turn on a qualifying hit</p><p>Expertise recorded: <strong>{c.expertiseSkills?.length??0} / {rogueSheetReference(c.level??1).expertiseChoices}</strong>{(c.expertiseSkills?.length??0)<rogueSheetReference(c.level??1).expertiseChoices?' · Missing confirmed Expertise selections':''} · Weapon Masteries available: <strong>{rogueSheetReference(c.level??1).weaponMasteries}</strong> (check selected masteries in Attacks)</p>{rogueSheetReference(c.level??1).cunningOptions.length>0&&<p>Cunning Strike: {rogueSheetReference(c.level??1).cunningOptions.join(' · ')} · Up to {rogueSheetReference(c.level??1).cunningEffectsPerHit} effect(s) per eligible Sneak Attack; listed dice are deducted from Sneak Attack damage.</p>}{rogueSheetReference(c.level??1).hasUncannyDodge&&<p>Uncanny Dodge · Reaction when an attacker you can see hits you</p>}{rogueSheetReference(c.level??1).hasEvasion&&<p>Evasion · Eligible Dexterity saves</p>}{rogueSheetReference(c.level??1).hasReliableTalent&&<p>Reliable Talent · Eligible proficient ability checks</p>}<p className="text-xs opacity-60">Rules reference; combat effects depend on the implemented rules engine.</p></div>}
 <div aria-label="Earned class features"><h4 className="font-medium">{cls?.name} class features</h4>{cls?.features.filter(f=>f.level<=(c.level??1)).map(group=><div key={group.level} className="mt-2 rounded-lg border border-white/10 p-2 text-sm"><p className="text-xs text-gold">Level {group.level}</p>{[...new Set(group.names)].filter(name=>!cls.features.some(previous=>previous.level<group.level&&previous.names.includes(name))).map(name=><details key={name} className="border-b border-white/10 py-1"><summary className="cursor-pointer"><strong>{name}</strong>{(FEATURE_ACTIONS[name]??ADDITIONAL_CLASS_FEATURES[name]?.activation??MORE_CLASS_FEATURES[name]?.activation)&&<span className="ml-2 text-xs text-gold">{FEATURE_ACTIONS[name]??ADDITIONAL_CLASS_FEATURES[name]?.activation??MORE_CLASS_FEATURES[name]?.activation}</span>}</summary>{(FEATURE_SUMMARIES[name]??ADDITIONAL_CLASS_FEATURES[name]?.description??MORE_CLASS_FEATURES[name]?.description)?<p className="text-xs opacity-70">{FEATURE_SUMMARIES[name]??ADDITIONAL_CLASS_FEATURES[name]?.description??MORE_CLASS_FEATURES[name]?.description}</p>:<p className="text-xs opacity-60">Detailed rules text is not yet verified in the current catalog.</p>}</details>)}</div>)}{earnedClassProgression.length>0&&<div aria-label="Earned advancement milestones" className="space-y-2">{earnedClassProgression.map((feature,index)=><div key={`${feature.level}-${feature.name}-${index}`} className="rounded-lg border border-white/10 p-2 text-sm"><span className="text-xs text-gold">Level {feature.level}</span><div><strong>{feature.name}</strong>{(FEATURE_ACTIONS[feature.name]??ADDITIONAL_CLASS_FEATURES[feature.name]?.activation??MORE_CLASS_FEATURES[feature.name]?.activation??VERIFIED_MILESTONE_DETAILS[feature.name]?.activation)&&<span className="ml-2 text-xs text-gold">{FEATURE_ACTIONS[feature.name]??ADDITIONAL_CLASS_FEATURES[feature.name]?.activation??MORE_CLASS_FEATURES[feature.name]?.activation??VERIFIED_MILESTONE_DETAILS[feature.name]?.activation}</span>}</div><p className="text-xs opacity-70">{ADDITIONAL_CLASS_FEATURES[feature.name]?.description??MORE_CLASS_FEATURES[feature.name]?.description??VERIFIED_MILESTONE_DETAILS[feature.name]?.description??feature.description.replace(/This forecast can model a provisional ability increase\./i,'The selected feat or ability increase is recorded separately.')}</p></div>)}</div>}</div>
 {subclass&&<div aria-label="Earned subclass" className="space-y-2"><h4 className="font-medium">{subclass.name} subclass</h4><p className="text-xs opacity-70">Unlocked at level {subclass.unlockLevel}</p>{earnedSubclassFeatures(subclass.id,c.level??1).map(feature=><div key={`${feature.level}-${feature.name}`} className="rounded-lg border border-white/10 p-2 text-sm"><div className="flex flex-wrap items-baseline gap-x-2"><strong>{feature.name}</strong><span className="text-xs text-gold">Level {feature.level} · {subclassActivation(feature)}</span></div><p className="text-xs opacity-80">{feature.description}</p>{feature.confidence==='preview-needs-verification'&&<p className="text-xs opacity-60">Rules details pending verification; no gameplay effect is granted.</p>}</div>)}</div>}
 <div aria-label="Species traits"><h4 className="font-medium">{species?.name??identity.speciesId} traits</h4><p className="text-xs opacity-70">{species?.summary}</p>{[...new Set([...(species?.traits??[]),...(lineage?.traits??[])])].filter(name=>{const match=name.match(/\(level (\d+)\)/i);return !match||Number(match[1])<=(c.level??1)}).map(name=>{const detail=TRAIT_DETAILS[earnedTraitName(name)]??ADDITIONAL_SPECIES_TRAITS[earnedTraitName(name)];return <details key={name} className="mt-1 rounded-lg border border-white/10 px-2 py-1.5 text-sm"><summary className="cursor-pointer"><strong>{name}</strong>{detail?.action&&<span className="ml-2 text-xs text-gold">{detail.action}</span>}</summary>{detail?<p className="text-xs opacity-80">{detail.description}</p>:<p className="text-xs opacity-60">Trait recorded; detailed rules text is not yet verified in the current catalog.</p>}</details>})}</div>
 <div aria-label="Earned feats"><h4 className="font-medium">Earned feats</h4>{earnedFeats.length?[...new Map(earnedFeats.map(feat=>[feat.name.toLowerCase(),feat])).values()].map((feat,index)=><details key={feat.name+index} className="mt-1 rounded-lg border border-white/10 px-2 py-1.5 text-sm"><summary className="cursor-pointer"><strong>{feat.name}</strong><span className="ml-2 text-xs opacity-70">{feat.source}</span></summary><p>{ORIGIN_FEAT_DETAILS[feat.name]??futureFeat(feat.name)?.description??'Description unavailable in the current rules catalog.'}</p></details>):<p className="text-sm opacity-70">No recorded feats.</p>}</div>
 </section>
 <section  className="scroll-mt-36 space-y-2 rounded-lg border border-white/15 p-2.5" aria-label="Player class resources"><h3 className="font-semibold">Class Resources</h3><p className="text-xs opacity-70">Saved resource totals. The Spend 1 use control appears only on your active encounter turn; its effect requires DM adjudication.</p>
 {Object.entries(displayedResources).length===0?<p className="text-sm opacity-70">No tracked class resources.</p>:Object.entries(displayedResources).map(([name,pool])=><div key={name} className="rounded-lg border border-white/10 p-2 text-sm"><div className="flex justify-between gap-2"><strong>{name}</strong><span>{Math.max(0,pool.maximum-pool.used)} / {pool.maximum} remaining</span></div><p className="text-xs opacity-70">Recovery: {resourceRecoveryLabel(pool)} · {pool.used} used</p>{name==='Luck Points'&&<p className='text-xs text-parchment/70'>Use Lucky when rolling a check or attack, or to protect against the next incoming attack.</p>}{playerTurn&&name!=='Luck Points'&&pool.used<pool.maximum&&<button type="button" className="mt-1 rounded border border-gold/40 px-2 py-1 text-xs" disabled={saving} aria-label={`Spend ${name} use`} onClick={()=>{try{void onChange(spendPlayerResource(campaign,name),`Spent one ${name} use; effect requires DM adjudication.`)}catch(e){setError(String(e))}}}>Spend 1 use (DM adjudicated)</button>}</div>)}
 </section>
 <section id="player-spells" className="scroll-mt-36 space-y-3 rounded-lg border border-white/15 p-2.5" aria-label="Player spellcasting"><h3 className="font-semibold">Spellcasting</h3><p className="text-xs opacity-70">Saved spell and slot values are authoritative. Spend slots through supported gameplay actions; this section is read-only. Class progression below is reference only.</p>
 {knownSpells.length||slots.length?<><div className="grid grid-cols-2 gap-2 text-sm"><p>Spellcasting ability <strong>{castingAbility?.toUpperCase()??'Not recorded'}</strong></p><p>Spell attack <strong>{spellBonus===undefined?'—':signed(spellBonus)}</strong></p><p>Spell save DC <strong>{spellBonus===undefined?'—':8+spellBonus}</strong></p>{identity.classId==='warlock'&&<p>Pact slot rank <strong>{campaign.importedWarlockPactSlotLevel??1}</strong></p>}</div>
 {spellcasting&&<div aria-label="Class spell progression" className="rounded-lg border border-white/10 p-2 text-xs"><strong>Class progression (level {c.level??1})</strong><p>{spellcasting.kind==='pact'?'Pact Magic':'Spellcasting'}: {spellcasting.slots.map((count,index)=>`rank ${index+1}: ${count}`).join(' · ')||'No slots at this level'}</p>{spellcasting.preparedSpells!==null&&<p>Class prepared-spell allowance: {spellcasting.preparedSpells}</p>}<p className="opacity-70">Progression reference only; it does not grant slots or replace the saved, spendable slot tracker.</p></div>}
 {slots.length>0&&<div aria-label="Spell slots" className="space-y-1">{slots.map(slot=><p key={slot.rank} className="text-sm">Level {slot.rank} slots: <strong>{Math.max(0,slot.total-slot.used)} / {slot.total}</strong> remaining</p>)}</div>}
 <div aria-label="Known and prepared spells" className="space-y-1">{knownSpells.map(name=>{const spell=resolveSpell(name);const cantrip=savedCantrips.has(name)||spell?.level===0;return <details key={name} className="rounded-lg border border-white/10 px-2 py-1.5 text-sm"><summary className="cursor-pointer"><strong>{name}</strong><span className="ml-2 text-xs opacity-70">{cantrip?'Cantrip':spell?`Level ${spell.level}`:'Spell (rank unrecorded)'}{spell?.school?' · '+spell.school:''}</span></summary><p className="text-xs opacity-70">{cantrip?'Known cantrip':savedPrepared.has(name)?'Prepared spell':'Recorded spell'}</p>{!spell&&<p className="text-xs text-amber-200">Spell details are not in the current rules catalog; rank and school are unverified.</p>}</details>})}</div></>:<p className="text-sm opacity-70">No recorded spells or spell slots.</p>}
 </section>
 </div>}
 </>}
 </section>;
}
