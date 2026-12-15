import {test,expect} from '@playwright/test';

test('iPhone starting-equipment shop saves cart purchases into the character draft',async({page})=>{
 const now=new Date().toISOString();
 await page.goto('/four-keeps/');
 await page.evaluate(created=>{
  localStorage.setItem('four-keeps-character-drafts-v1',JSON.stringify([{
   schemaVersion:1,id:'gp-shop-test',status:'draft',
   rules:{edition:'2024',allowCompatibleLegacy:false},step:'equipment',
   identity:{name:'Shop Hero',pronouns:'',appearance:'',personality:'',backstory:'',portrait:null},
   selections:{classId:'rogue',backgroundId:'criminal',
    abilities:{method:'standard',base:{Str:8,Dex:15,Con:14,Int:13,Wis:12,Cha:10},bonusMode:'two-one',bonuses:{Dex:2,Int:1},rolls:[],rollDice:[]},
    equipment:{classPackage:1,backgroundPackage:1,purchases:{},equipped:{weapons:[]}}},
   createdAt:created,updatedAt:created
  }]));
 },now);
 await page.reload();
 await page.getByRole('button',{name:'Characters',exact:true}).click();
 await page.getByRole('button',{name:/Shop Hero/}).click();
 await expect(page.getByLabel('Starting equipment shop')).toBeVisible();
 await expect(page.getByLabel('Starting equipment shop')).toContainText('150 GP');
 await page.getByRole('button',{name:'Browse Shop'}).click();
 await expect(page.getByRole('dialog',{name:'Starting equipment store'})).toBeVisible();
 await expect(page.getByRole('region',{name:'Merchant inventory'})).toBeVisible();
 await page.getByRole('textbox',{name:'Search merchandise'}).fill('Dagger');
 await page.getByRole('button',{name:'Add Dagger',exact:true}).click();
 await page.getByRole('button',{name:'Add Dagger',exact:true}).click();
 await expect(page.getByRole('button',{name:'Purchase Starting Equipment'})).toBeEnabled();
 await page.getByRole('button',{name:'Purchase Starting Equipment'}).click();
 await page.getByRole('button',{name:'Back to Builder'}).click();
 await expect(page.getByText('2 × Dagger',{exact:true})).toBeVisible();
 const persisted=await page.evaluate(()=>JSON.parse(localStorage.getItem('four-keeps-character-drafts-v1')||'[]')[0].selections.equipment.purchases);
 expect(persisted.dagger).toBe(2);
 await page.reload();
 await page.getByRole('button',{name:'Characters',exact:true}).click();
 await page.getByRole('button',{name:/Shop Hero/}).click();
 await expect(page.getByText('2 × Dagger',{exact:true})).toBeVisible();
});
