import test from 'node:test';
import assert from 'node:assert/strict';
import { example } from '../web/config.mjs';
import { toCents, compare, monthOrder, csv } from '../web/model.mjs';

function blank() {
  return {start:1, cable:{rate:0}, internet:{rate:0}, device:0, fees:0, streams:[]};
}
test('Canadian amounts are parsed once to integer cents', () => {
  for (const [text,cents] of [[' 19.99 ',1999],['0.29',29],['$ 9.9',990],['.50',50],['29,99',2999],['0',0]]) {
    assert.equal(toCents(text), cents);
  }
  for (const bad of ['', '-1','NaN','12.345','Infinity','', '.', ' ', '1e2', '9,999.99', '12+2', '1'.repeat(20)]) {
    assert.throws(() => toCents(bad), RangeError);
  }
});

test('seasonal sports example reconciles on every bill', () => {
  const result = compare(example);
  const [first,second] = result.years;
  assert.equal(first.saving,18000);
  assert.equal(first.cable,180000);
  assert.equal(first.internet,102000);
  assert.equal(first.streams,48000);
  assert.equal(first.upfront,12000);
  assert.equal(first.replacement,162000);
  assert.equal(first.internetCeiling,10000);
  assert.equal(second.saving,30000);
  assert.equal(second.upfront,0);
  assert.equal(result.months[0].replacement,25500);
  assert.equal(result.months[3].replacement,11500);
  assert.equal(result.payback.month,6);
  assert.equal(result.payback.index,5);
  assert.equal(result.rotation,12000);
  assert.deepEqual(result.byService,[36000,12000]);
  let total = 0;
  for(const m of result.months){
    assert.equal(m.replacement, m.upfront + m.internet + m.streams);
    total += m.cable - m.replacement;
    assert.equal(m.cumulative,total);
  }
  assert.equal(total,48000);
});

test('season buttons and added services change both years without mutating defaults', () => {
  const plan = structuredClone(example);
  plan.streams[1].months = monthOrder(1);
  assert.equal(compare(plan).years[0].saving,6000);
  plan.streams.push({name:'Test service',price:999,months:[5,6,7]});
  const result = compare(plan);
  assert.equal(result.years[0].saving,3003);
  assert.equal(result.years[1].saving,15003);
  assert.equal(result.byService.at(-1),2997);
  assert.equal(result.rotation,8991);
  assert.equal(compare(example).years[0].saving,18000);
});

test('starting in December preserves calendar months and promo billing order', () => {
  const plan = { ...blank(), start:12, cable:{rate:1000, change:{after:1,rate:1200}},
    internet:{rate:300, change:{after:15,rate:1000}}, streams:[{name:'New year',price:555,months:[1]}]};
  const {months,years} = compare(plan);
  assert.deepEqual(monthOrder(12),[12,1,2,3,4,5,6,7,8,9,10,11]);
  assert.equal(months[0].cable,1000);
  assert.equal(months[1].cable,1200);
  assert.deepEqual(months.filter(m=>m.streams).map(m=>m.index),[1,13]);
  assert.equal(years[0].internet,3600);
  assert.equal(years[1].internet,9900);
  assert.equal(years[1].streams,555);
});

test('temporary savings do not count as break-even', () => {
  const plan = { ...blank(), cable:{rate:1000}, streams:[{name:'Midwinter',price:7250,months:[5]}]};
  const result = compare(plan);
  assert.equal(result.months[0].cumulative,1000);
  assert.equal(result.months[4].cumulative,-2250);
  assert.equal(result.payback.month,8);
  plan.internet.change = {after:12,rate:2000};
  assert.equal(compare(plan).payback,null);
});

test('no subscription, no upfront cost and an exact tie remain valid', () => {
  assert.equal(compare(blank()).payback.index,0);
  assert.equal(compare(blank()).years[0].internetCeiling,0);
  assert.equal(compare({...blank(),device:1}).years[0].internetCeiling,null);
  const plan = {...blank(),cable:{rate:1000},fees:1};
  assert.equal(compare(plan).years[0].internetCeiling,999);
  plan.fees = 13000;
  assert.equal(compare(plan).payback.index,12);
  plan.fees = 24000;
  assert.equal(compare(plan).payback.index,23);
  plan.fees++;
  assert.equal(compare(plan).payback,null);
});

test('unusable monthly data is rejected rather than double-counted', () => {
  for (const months of [[1,1], [0], [13], [1.5]]) {
    assert.throws(() => compare({...blank(),streams:[{price:200,months}]}),RangeError);
  }
  for (const after of [0,24,1.25]) {
    assert.throws(() => compare({...blank(),internet:{rate:500, change:{rate:1000,after}}}),RangeError);
  }
  assert.throws(() => compare({...blank(),device:-1}),RangeError);
  assert.throws(() => compare({...blank(),fees:Number.MAX_SAFE_INTEGER,device:1}),RangeError);
});

test('CSV includes 24 numeric detail rows, signed savings and no user labels', () => {
  const plan = structuredClone(example);
  plan.streams[0].name='=HYPERLINK("unused")';
  const lines = csv(compare(plan).months).trim().split('\r\n');
  assert.equal(lines.length,25);
  assert.ok(lines.every(l => l.split(',').length === 10 && !l.includes('HYPERLINK')));
  assert.equal(lines[1],'1,1,Jan,150.00,85.00,50.00,120.00,255.00,-105.00,-105.00');
  assert.equal(lines[24],'24,2,Dec,150.00,85.00,50.00,0.00,135.00,15.00,480.00');
});
