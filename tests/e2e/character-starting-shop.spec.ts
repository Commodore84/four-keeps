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
 await expect(page.getByTestId('starting-shop-backdrop')).toBeVisible();
 const backdrop=await page.getByTestId('starting-shop-backdrop').evaluate(el=>{
  const bounds=el.getBoundingClientRect();
  return {top:bounds.top,bottom:bounds.bottom,width:bounds.width,background:getComputedStyle(el).backgroundColor,viewport:innerHeight};
 });
 expect(backdrop.top).toBe(0);
 expect(backdrop.bottom).toBe(backdrop.viewport);
 expect(backdrop.width).toBeGreaterThanOrEqual(page.viewportSize()!.width);
 expect(backdrop.background).not.toBe('rgba(0, 0, 0, 0)');
 const geometry=await page.getByRole('dialog',{name:'Starting equipment store'}).evaluate(el=>{
   const modal=el.getBoundingClientRect();
   const inventory=el.querySelector('[aria-label="Merchant inventory"]')?.getBoundingClientRect();
   const toolbar=el.querySelector('[aria-label="Persistent shopping toolbar"]')?.getBoundingClientRect();
   const cart=el.querySelector('[aria-label="Compact purchase summary"]')?.getBoundingClientRect();
   return {top:modal.top,bottom:modal.bottom,height:modal.height,viewport:innerHeight,
     inventoryTop:inventory?.top??0,inventoryBottom:inventory?.bottom??0,
     toolbarTop:toolbar?.top??0,cartBottom:cart?.bottom??0};
 });
 expect(geometry.top).toBeGreaterThanOrEqual(80);
 expect(geometry.bottom).toBeLessThanOrEqual(geometry.viewport);
 expect(geometry.viewport-geometry.bottom).toBeLessThanOrEqual(2); // panel fills unused space; content remains inset above the home indicator
 expect(geometry.height).toBeGreaterThan(350);
 expect(geometry.inventoryTop).toBeGreaterThan(geometry.toolbarTop);
 expect(geometry.inventoryBottom).toBeLessThanOrEqual(geometry.cartBottom);
 expect(geometry.cartBottom).toBeLessThanOrEqual(geometry.bottom+2);
 await expect(page.getByRole('region',{name:'Merchant inventory'})).toBeVisible();
 await page.getByRole('textbox',{name:'Search merchandise'}).fill('Dagger');
 await page.getByRole('button',{name:'Add Dagger',exact:true}).click();
 await page.getByRole('button',{name:'Add Dagger',exact:true}).click();
 await expect(page.getByRole('button',{name:/Review Cart/})).toBeEnabled();
 await page.getByRole('button',{name:/Review Cart/}).click();
 await expect(page.getByRole('region',{name:'Starting equipment checkout review'})).toBeVisible();
 await expect(page.getByRole('button',{name:/Confirm Purchase/})).toBeVisible();
 await page.getByRole('button',{name:'Increase Dagger in cart'}).click();
 await page.getByRole('button',{name:'Decrease Dagger in cart'}).click();
 await page.getByRole('button',{name:'Continue Shopping'}).click();
 await expect(page.getByRole('region',{name:'Starting equipment checkout review'})).not.toBeVisible();
 await page.getByRole('button',{name:/Review Cart/}).click();
 await page.getByRole('button',{name:/Confirm Purchase/}).click();
 await page.getByRole('button',{name:'Back to Builder'}).click();
 await expect(page.getByText('2 × Dagger',{exact:true})).toBeVisible();
 const persisted=await page.evaluate(()=>JSON.parse(localStorage.getItem('four-keeps-character-drafts-v1')||'[]')[0].selections.equipment.purchases);
 expect(persisted.dagger).toBe(2);
 await page.reload();
 await page.getByRole('button',{name:'Characters',exact:true}).click();
 await page.getByRole('button',{name:/Shop Hero/}).click();
 await expect(page.getByText('2 × Dagger',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Browse Shop'}).click();
 await page.getByRole('tab',{name:'Sell'}).click();
 await expect(page.getByRole('tabpanel',{name:'Sell equipment'})).toBeVisible();
 await page.getByRole('button',{name:'Sell · 1 GP'}).click();
 await expect(page.getByRole('alertdialog',{name:'Confirm equipment sale'})).toContainText('1 GP');
 await page.getByRole('button',{name:'Confirm sale'}).click();
 await expect(page.getByText('Available: 147 GP',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Back to Builder'}).click();
 const traded=await page.evaluate(()=>JSON.parse(localStorage.getItem('four-keeps-character-drafts-v1')||'[]')[0].selections.equipment);
 expect(traded.purchases.dagger).toBe(2);
 expect(traded.sold.dagger).toBe(1);
 await page.reload();
 await page.getByRole('button',{name:'Characters',exact:true}).click();
 await page.getByRole('button',{name:/Shop Hero/}).click();
 await expect(page.getByText('1 × Dagger',{exact:true})).toBeVisible();
});

test('Burglar’s Pack from Rogue class equipment is represented only by its individual components',async({page})=>{
 const now=new Date().toISOString();
 await page.goto('/four-keeps/');
 await page.evaluate(created=>{
  localStorage.setItem('four-keeps-character-drafts-v1',JSON.stringify([{
   schemaVersion:1,id:'burglar-pack-ownership-test',status:'draft',
   rules:{edition:'2024',allowCompatibleLegacy:false},step:'equipment',
   identity:{name:'Pack Hero',pronouns:'',appearance:'',personality:'',backstory:'',portrait:null},
   selections:{classId:'rogue',backgroundId:'criminal',
    abilities:{method:'standard',base:{Str:8,Dex:15,Con:14,Int:13,Wis:12,Cha:10},bonusMode:'two-one',bonuses:{Dex:2,Int:1},rolls:[],rollDice:[]},
    equipment:{classPackage:0,backgroundPackage:1,purchases:{},equipped:{weapons:[]}}},
   createdAt:created,updatedAt:created
  }]));
 },now);
 await page.reload();
 await page.getByRole('button',{name:'Characters',exact:true}).click();
 await page.getByRole('button',{name:/Pack Hero/}).click();
 await expect(page.getByText('5 × Rations',{exact:true})).toBeVisible();
 await expect(page.getByText('7 × Oil',{exact:true})).toBeVisible();
 await expect(page.getByText('1 × Rope',{exact:true})).toBeVisible();
 await expect(page.getByText('1 × Burglar’s Pack',{exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Browse Shop'}).click();
 await page.getByRole('textbox',{name:'Search merchandise'}).fill('Rations');
 await expect(page.getByRole('region',{name:'Merchant inventory'})).toContainText('5 owned');
 await page.getByRole('button',{name:'Back to Builder'}).click();
 await page.reload();
 await page.getByRole('button',{name:'Characters',exact:true}).click();
 await page.getByRole('button',{name:/Pack Hero/}).click();
 await expect(page.getByText('5 × Rations',{exact:true})).toBeVisible();
});
