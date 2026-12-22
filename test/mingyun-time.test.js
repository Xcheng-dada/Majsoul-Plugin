import assert from 'node:assert/strict';
import test from 'node:test';
import GachaCore from '../utils/GachaCore.js';
import { closeDatabase, getDatabase } from '../utils/MajsoulDatabase.js';
import { setSetting } from '../utils/SettingsStore.js';
import { getMingyunStatus } from '../utils/MingyunPool.js';

test('命运初逢两条路线按北京时间统一开放和关闭', async t => {
  assert.ok(getDatabase(':memory:').memory);
  t.after(closeDatabase);
  const core = new GachaCore();
  core.customPoolLoader = async () => null;
  const routes = ['mingyun_female', 'mingyun_male'];
  setSetting('userpool:group:player', routes[0]);
  setSetting('globalpool', routes[1]);

  const start = Date.parse('2027-01-01T11:00:00+08:00');
  const end = Date.parse('2027-01-13T04:59:00+08:00');
  let now;
  t.mock.method(Date, 'now', () => now);
  for (const [timestamp, open] of [[start - 1, false], [start, true], [end - 1, true], [end, false]]) {
    now = timestamp;
    assert.equal(getMingyunStatus().open, open);
    const list = await core.getAvailablePools();
    for (const poolName of routes) {
      assert.equal(await core.poolExists(poolName), open);
      assert.equal(list.some(p => p.id === poolName), open);
      if (!open) {
        await assert.rejects(core.runGacha('group', 10, 'player', { poolName }), /尚未开放|已结束/);
      }
    }
    assert.equal(await core.resolveUserPool('group', 'player'), open ? routes[0] : 'female');
    assert.equal(await core.resolveUserPool('group', 'other'), open ? routes[1] : 'female');
  }
});
