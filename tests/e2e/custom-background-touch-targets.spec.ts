import {test,expect} from '@playwright/test';

test('custom background choices offer full-row iPhone touch targets',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/four-keeps/');
 await page.evaluate(()=>{
  const now=new Date().toISOString();
  localStorage.setItem('four-keeps-character-drafts-v1',JSON.stringify([{
   schemaVersion:1,id:'custom-touch-test',status:'draft',rules:{edition:'2024',allowCompatibleLegacy:false},
   step:'origins',identity:{name:'Touch Test',pronouns:'',appearance:'',personality:'',backstory:'',portrait:null},
   selections:{classId:'rogue',classChoices:{'class-skills':['Acrobatics','Sleight of Hand','Stealth','Perception']},
    abilities:{method:'standard',base:{Str:8,Dex:15,Con:14,Int:13,Wis:12,Cha:10},bonusMode:'two-one',bonuses:{},rolls:[],rollDice:[]},
    backgroundId:'custom'},createdAt:now,updatedAt:now
  }]));
 });
 await page.reload();
 await page.getByRole('button',{name:'Characters',exact:true}).click();
 await page.getByRole('button',{name:/Touch Test.*Resume draft/}).click();
 const editor=page.getByRole('group',{name:'Custom background'});
 const skill=editor.getByText('History',{exact:true}).locator('xpath=ancestor::label[1]');
 expect((await skill.boundingBox())!.height).toBeGreaterThanOrEqual(48);
 await skill.click();
 await expect(editor.getByRole('checkbox',{name:'History'})).toBeChecked();
 const ability=editor.getByRole('checkbox',{name:'Wis',exact:true}).locator('xpath=ancestor::label[1]');
 expect((await ability.boundingBox())!.height).toBeGreaterThanOrEqual(48);
 await ability.click();
 await expect(editor.getByRole('checkbox',{name:'Wis',exact:true})).toBeChecked();
 await expect(editor.getByRole('checkbox',{name:/Acrobatics/})).toBeDisabled();
});
