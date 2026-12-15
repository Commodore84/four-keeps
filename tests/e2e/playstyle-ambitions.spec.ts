import {test,expect} from '@playwright/test';

test('optional playstyle and ambitions persist independently, remain editable, and never change build choices',async({page})=>{
  await page.goto('/four-keeps/');
  await page.evaluate(()=>{
    const now=new Date().toISOString();
    localStorage.setItem('four-keeps-character-drafts-v1',JSON.stringify([{
      schemaVersion:1,id:'playstyle-regression',status:'draft',
      rules:{edition:'2024',allowCompatibleLegacy:true},step:'playstyle',
      identity:{name:'Playstyle Hero',pronouns:'',appearance:'',personality:'',backstory:'',portrait:null},
      selections:{classId:'rogue'},createdAt:now,updatedAt:now
    }]));
  });
  await page.reload();
  await page.getByRole('button',{name:'Characters',exact:true}).click();
  await page.getByRole('button',{name:/Playstyle Hero/}).click();
  const section=page.getByLabel('Playstyle and ambitions');
  await expect(section).toBeVisible();
  await section.getByRole('checkbox',{name:'Exploration'}).check();
  await section.getByRole('checkbox',{name:'Mysteries'}).check();
  await section.getByRole('textbox',{name:'Character ambitions'}).fill('Discover the lost library');
  await section.getByRole('combobox',{name:'Adventure tone'}).selectOption('lighthearted');
  await section.getByRole('textbox',{name:'Content boundaries'}).fill('No graphic violence');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('four-keeps-character-drafts-v1')??'[]')[0]);
  expect(saved.playstyle).toEqual({
    interests:['Exploration','Mysteries'],ambitions:'Discover the lost library',
    tone:'lighthearted',boundaries:'No graphic violence'
  });
  expect(saved.selections).toEqual({classId:'rogue'});
  await page.reload();
  await page.getByRole('button',{name:'Characters',exact:true}).click();
  await page.getByRole('button',{name:/Playstyle Hero/}).click();
  await expect(page.getByLabel('Playstyle and ambitions').getByRole('textbox',{name:'Character ambitions'})).toHaveValue('Discover the lost library');
  await expect(page.getByLabel('Playstyle and ambitions').getByRole('checkbox',{name:'Mysteries'})).toBeChecked();
  await page.getByLabel('Playstyle and ambitions').getByRole('textbox',{name:'Character ambitions'}).fill('Protect my hometown');
  const updated=await page.evaluate(()=>JSON.parse(localStorage.getItem('four-keeps-character-drafts-v1')??'[]')[0]);
  expect(updated.playstyle.ambitions).toBe('Protect my hometown');
  expect(updated.selections).toEqual({classId:'rogue'});
});
