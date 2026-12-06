import {test,expect} from '@playwright/test';
test('developer region planner is separate from the player world map',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 const menu=page.getByRole('button',{name:'Open navigation menu'});
 if(await menu.getAttribute('aria-expanded')!=='true')await menu.click();
 await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:'Developer',exact:true}).click();
 const editor=page.getByLabel('Anchamida coordinate editor');
 await expect(editor).toBeVisible();
 const toggle=editor.getByRole('checkbox',{name:'Show regional footprint'});
 await expect(editor.getByTestId('developer-regional-footprint')).toHaveCount(0);
 await toggle.check();
 const overlay=editor.getByTestId('developer-regional-footprint');
 await expect(overlay).toHaveAttribute('aria-label','Frostmere Highlands footprint');
 await editor.getByLabel('Select regional footprint').selectOption('northeastern-bay');
 await expect(overlay).toHaveAttribute('aria-label','Northeastern Bay footprint');
 await toggle.uncheck();
 await expect(overlay).toHaveCount(0);
});
