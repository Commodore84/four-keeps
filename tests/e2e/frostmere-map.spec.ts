import {test,expect} from '@playwright/test';
test('iPhone world map opens Frostmere as a second 4:3 map',async({page})=>{
 await page.goto('/four-keeps/');
 const navigate=async(tab:string)=>{const menu=page.getByRole('button',{name:'Open navigation menu'});if(await menu.count()===0&&tab==='Settings'){await page.getByRole('button',{name:'Settings',exact:true}).click();return;}if(await menu.getAttribute('aria-expanded')!=='true')await menu.click();await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:tab,exact:true}).click()};
 await page.evaluate(()=>{
  const draft={schemaVersion:1,id:'frostmere-rogue',status:'draft',rules:{edition:'2024',allowCompatibleLegacy:true},step:'review',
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
 await page.getByLabel('Starting character').selectOption('frostmere-rogue');
 await page.getByRole('button',{name:'Begin Adventure'}).click();
 await navigate('Map');
 const world=page.getByTestId('world-map-pane');
 await expect(world).toBeVisible();
 await expect(page.getByTestId('detail-map-pane')).toHaveCount(0);
 await page.getByRole('button',{name:'Open Frostmere Highlands regional map'}).click();
 await expect(page.getByTestId('frostmere-region')).toBeVisible();
 const region=page.getByTestId('detail-map-pane');await expect(region).toBeVisible();
 const ratios=await Promise.all([world,region].map(el=>el.boundingBox()));
 for(const rect of ratios){expect(rect).not.toBeNull();expect((rect!.width/rect!.height)).toBeCloseTo(4/3,1)}
 await page.screenshot({path:'screenshots/frostmere-iphone.png',fullPage:true});
 await expect(world.locator('img')).toHaveAttribute('src','/four-keeps-world.webp');
 await expect(region.locator('img')).toHaveAttribute('src','/frostmere-highlands.webp');
 await expect.poll(()=>world.locator('img').evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBe(320);
 await expect.poll(()=>region.locator('img').evaluate((img:HTMLImageElement)=>img.naturalHeight)).toBe(240);
 await expect(page.getByLabel('Load World Map Artwork')).toHaveCount(0);
 await page.getByRole('button',{name:'Close Region'}).click();await expect(region).toHaveCount(0);
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate('Map');
 await expect(page.getByTestId('world-map-pane').locator('img')).toHaveAttribute('src','/four-keeps-world.webp');
 await page.getByRole('button',{name:'Open Frostmere Highlands regional map'}).click();
 await expect(page.getByTestId('detail-map-pane').locator('img')).toHaveAttribute('src','/frostmere-highlands.webp');
});
