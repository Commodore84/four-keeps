import {createElement} from 'react';
import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {DMAnswer} from '../src/app/DMAnswer';
describe('Ask DM response readability',()=>{
 it('renders headings, bold text, bullets and paragraphs without exposing Markdown syntax',()=>{
  const html=renderToStaticMarkup(createElement(DMAnswer,{content:'For a **Rogue**, Constitution is important.\n\n## Short answer\n- **Con:** More hit points\n- **Wis:** Better Perception\n\nPick the one that fits.'}));
  expect(html).toContain('<strong');expect(html).toContain('<h5');
  expect(html).toContain('<ul');expect(html).toContain('Better Perception');
  expect(html).not.toContain('**Rogue**');expect(html).not.toContain('## Short');
 });
 it('escapes malicious text rather than injecting untrusted HTML',()=>{
  const html=renderToStaticMarkup(createElement(DMAnswer,{content:'<img src=x onerror=alert(1)> and **safe**'}));
  expect(html).not.toContain('<img');expect(html).toContain('&lt;img');
 });
 it('keeps normal prose intact and without a nested scroll',()=>{
  const html=renderToStaticMarkup(createElement(DMAnswer,{content:'CON improves survivability.\nIt helps concentration too.'}));
  expect(html).toContain('CON improves survivability. It helps concentration too.');
  expect(html).not.toContain('overflow-y-auto');
 });
});
