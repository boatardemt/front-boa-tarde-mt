import test from 'node:test';
import assert from 'node:assert/strict';
import type { ElectionMapSnapshot, ElectionMapArea } from '../../src/services/electionService';
import { stabilizeElectionMap } from '../../src/lib/electionLiveState';
import { municipalityMapKey } from '../../src/lib/electionMapKeys';

const area = (overrides: Partial<ElectionMapArea> = {}): ElectionMapArea => ({
  uf: 'SC', code: '80012', name: 'ABELARDO LUZ', available: true, state: 'live', updatedAt: '2026-10-25T20:00:00Z', stale: false,
  sectionsTotal: 100, sectionsCounted: 20, percentageCounted: 20, validVotes: 100, blankVotes: 0, nullVotes: 0,
  candidates: [{ id: '22', number: '22', name: 'Flávio', party: 'PL', votes: 60, percentage: 60, photoUrl: '', status: '', voteDestination: '', elected: false }], ...overrides,
});
const map = (overrides: Partial<ElectionMapSnapshot> = {}): ElectionMapSnapshot => ({uf: 'SC', office: 1, round: 2, scope: 'municipalities', state: 'ready', completed: 295, total: 295, areas: [area()], ...overrides});

test('partial and empty refreshes preserve known municipal votes without inventing votes for new areas', () => {
  const old = map();
  for (const incoming of [map({state: 'loading', completed: 0, total: 0, areas: []}), map({areas:[area({state:'pending', candidates:[], sectionsCounted:0})]})]) {
    const kept=stabilizeElectionMap(old,incoming);
    assert.equal(kept.areas[0].candidates[0].votes,60);
    assert.equal(kept.areas[0].stale,true);
    assert.equal(kept.total,295);
  }
  const added=area({code:'80055',name:'AGRONÔMICA',candidates:[],state:'pending',sectionsCounted:0});
  assert.equal(stabilizeElectionMap(old,map({areas:[added]})).areas.find(a=>a.code==='80055')!.candidates.length,0);
});
test('fresh municipal results replace cached data; older data and other scopes do not contaminate it', () => {
  const old=map();
  const fresh=area({sectionsCounted:25,updatedAt:'2026-10-25T20:01:00Z'});
  assert.equal(stabilizeElectionMap(old,map({areas:[fresh]})).areas[0],fresh);
  assert.equal(stabilizeElectionMap(old,map({areas:[area({updatedAt:'2026-10-25T19:00:00Z'})]})).areas[0].stale,true);
  const rs=map({uf:'RS',areas:[]});
  assert.equal(stabilizeElectionMap(old,rs),rs);
});
test('TSE municipality aliases match the bundled IBGE geometry only inside the same UF', () => {
  const pairs=[['GO','Bom Jesus','Bom Jesus de Goiás'],['MG','Barão de Monte Alto','Barão do Monte Alto'],['MG','Dona Eusébia','Dona Euzébia'],['MG','São Thomé das Letras','São Tomé das Letras'],['MT','Santo Antônio do Leverger','Santo Antônio de Leverger'],['PA','Eldorado dos Carajás','Eldorado do Carajás'],['PR','Munhoz de Mello','Munhoz de Melo'],['RN','Boa Saúde','Januário Cicco'],['RO','Alvorada do Oeste',"Alvorada D'Oeste"],['RO','Espigão do Oeste',"Espigão D'Oeste"],['RR','São Luiz','São Luiz do Anauá'],['SE','Amparo de São Francisco','Amparo do São Francisco'],['SP','São Luís do Paraitinga','São Luiz do Paraitinga']];
  for(const [uf,tse,ibge] of pairs) assert.equal(municipalityMapKey(uf,tse),municipalityMapKey(uf,ibge));
  assert.notEqual(municipalityMapKey('RN','Boa Saúde'),municipalityMapKey('MT','Boa Saúde'));
});
