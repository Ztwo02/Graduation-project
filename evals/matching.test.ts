import test from 'node:test'
import assert from 'node:assert/strict'
import {localCatalog} from '../web/lib/catalog'
import {matchDirections} from '../web/lib/match'
import type {Constraints} from '../web/lib/model'

// Nine cross-sections, each with ten distinct student constraints.
// The last column is the literal set of eligible primary sources, independent of ranking.
const groups = [
 ['software','campus','view-campus','contest'],
 ['software','culture','virtual-museum','ar'],
 ['software','retail','camera','market'],
 ['design','campus','campus-map','tour-3d'],
 ['design','culture','xiangbo','tiger'],
 ['design','retail','pear','herbal'],
 ['research','campus','union','lunch'],
 ['research','culture','travel','exhibits'],
 ['research','retail','reviews','packaging'],
] as const
const cases:[string,Constraints][]=[
 ['充足时间',{weeks:16}],['仅一周',{weeks:1}],['六周',{weeks:6}],['零预算',{budget:0}],
 ['不访谈',{excluded:['people']}],['不能到现场',{excluded:['venue']}],
 ['无企业数据、无特殊硬件',{excluded:['company','device']}],['入门',{level:1}],
 ['个人零经费，四周',{budget:0,weeks:4,teamSize:1}],['无法外出，只有八周',{weeks:8,excluded:['venue'],teamSize:1}]
]
for(const [field,industry,a,b] of groups){
 for (const [name,limits] of cases){
  test([field,industry,name].join(' / '),()=>{
   const result=matchDirections(localCatalog,{field,industry,...limits})
   if(name==='充足时间') assert.deepEqual(new Set(result.map(d=>d.workIds[0])),new Set([a,b]))
   if(name==='仅一周') assert.equal(result.length,0)
   assert.ok(result.length<=3)
   assert.equal(new Set(result.map(d=>d.id)).size,result.length)
   for(const d of result){
    assert.ok([a,b].some(id=>id===d.workIds[0]))
    assert.ok(d.weeks[0]<=(limits.weeks??Infinity))
    assert.ok(d.cost<=(limits.budget??Infinity))
    assert.ok(d.level<=(limits.level??3))
    assert.ok(d.teamSize<=(limits.teamSize??Infinity))
    assert.ok(!d.resources.some(r=>limits.excluded?.includes(r)))
    assert.ok(d.workIds.every(id=>localCatalog.works.some(w=>w.id===id && w.status==='published')))
   }
  })
 }
}
