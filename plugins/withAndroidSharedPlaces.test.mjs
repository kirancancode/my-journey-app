import test from 'node:test';
import assert from 'node:assert/strict';
import plugin from './withAndroidSharedPlaces.js';

test('installs an idempotent intent handler without hiding an existing handler', () => {
  const source = 'class MainActivity : ReactActivity() {\n  override fun onCreate(savedInstanceState: Bundle?) {\n  }\n}';
  const output = plugin.transformMainActivity(source);
  assert.match(output, /setIntent\(myJourneySharedPlaceIntent\(intent\)\)/);
  assert.match(output, /super\.onNewIntent\(normalized\)/);
  assert.equal(plugin.transformMainActivity(output), output);
  assert.throws(() => plugin.transformMainActivity(source.replace('override fun onCreate', 'override fun onNewIntent(intent: Intent) {}\n  override fun onCreate')));
});
