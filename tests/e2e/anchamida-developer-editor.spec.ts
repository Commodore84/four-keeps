import {test,expect,type Page} from '@playwright/test';
async function navigate(page:Page,tab:string) {
 const menu=page.getByRole('button',{name:'Open navigation menu'});
 await menu.click();
 await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:tab,exact:true}).click();
}

test('Developer map editor shows fixed-size pins and saves edited draft without affecting Settings',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:353,height:768});
 await page.goto('/four-keeps/');
 await page.evaluate(()=>{
  const draft={schemaVersion:1,id:'editor-rogue',status:'draft',rules:{edition:'2024',allowCompatibleLegacy:true},step:'review',
   identity:{name:'Raven',pronouns:'they/them',appearance:'',personality:'',backstory:'',portrait:null},
   selections:{speciesId:'elf',lineageId:'wood-elf',backgroundId:'criminal',classId:'rogue',toolReplacement:'Herbalism Kit',
    classChoices:{'class-skills':['Perception','Acrobatics','Investigation','Deception'],expertise:['Perception','Acrobatics'],'weapon-mastery':['Dagger','Shortbow']},
    abilities:{method:'standard',base:{Str:8,Dex:15,Con:14,Int:13,Wis:12,Cha:10},bonusMode:'two-one',bonuses:{Dex:2,Int:1},rolls:[],rollDice:[]},
    equipment:{classPackage:0,backgroundPackage:0,purchases:{},equipped:{weapons:[]}}},createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
  localStorage.setItem('four-keeps-character-drafts-v1',JSON.stringify([draft]));
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'New Adventure'}).click();
 await page.getByLabel('Starting character').selectOption('editor-rogue');
 await page.getByRole('button',{name:'Begin Adventure'}).click();
 await navigate(page,'Settings');
 await expect(page.getByRole('region',{name:'Anchamida coordinate editor'})).toHaveCount(0);
 await navigate(page,'Developer');
 const editor=page.getByRole('region',{name:'Anchamida coordinate editor'});
 await expect(editor).toBeVisible();
 const map=editor.getByTestId('anchamida-coordinate-map');
 const image=map.getByRole('img',{name:'Approved Anchamida map artwork'});
 await expect(image).toBeVisible();
 await expect.poll(()=>image.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBe(1448);
 await expect(map.locator('button[aria-label^="Select "]')).toHaveCount(41);
 const dasahi=editor.getByRole('button',{name:'Select Dasahi'});
 const small=await dasahi.boundingBox();
 expect(small!.width).toBeLessThanOrEqual(24);
 await editor.getByRole('button',{name:'Zoom in map editor'}).click();
 await editor.getByRole('button',{name:'Zoom in map editor'}).click();
 const large=await dasahi.boundingBox();
 expect(large!.width).toBeLessThanOrEqual(24);
 await editor.getByRole('button',{name:'Fit'}).click();
 await dasahi.click({timeout:4000});
 await expect(editor.getByRole('combobox',{name:'Selected location'})).toHaveValue('0');
 await editor.getByRole('textbox',{name:'Edit location name'}).fill('Dasahi Preview');
 await editor.getByRole('spinbutton',{name:'Location X percentage'}).fill('46.7');
 await expect(editor.getByRole('button',{name:'Select Dasahi Preview'})).toBeVisible();
 await page.screenshot({path:'test-results/anchamida-developer-editor-iphone.png'});
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate(page,'Developer');
 const updated=page.getByRole('region',{name:'Anchamida coordinate editor'});
 await expect(updated.getByRole('button',{name:'Select Dasahi Preview'})).toBeVisible();
 await expect(updated.getByRole('spinbutton',{name:'Location X percentage'})).toHaveValue('46.7');
 await expect(updated.getByRole('button',{name:'Export JSON'})).toBeEnabled();
});
