const { withMainActivity } = require('expo/config-plugins');

function transformMainActivity(source) {
  const marker = 'private fun myJourneySharedPlaceIntent';
  if (source.includes(marker)) return source;
  const declaration = 'class MainActivity : ReactActivity() {';
  const create = 'override fun onCreate(savedInstanceState: Bundle?) {';
  if (!source.includes(declaration) || !source.includes(create) || source.includes('override fun onNewIntent(')) {
    throw new Error('Cannot safely install the shared-place intent handler in MainActivity.');
  }
  const handler = `
  private fun myJourneySharedPlaceIntent(incoming: android.content.Intent): android.content.Intent {
    if (incoming.action != android.content.Intent.ACTION_SEND || incoming.type != "text/plain") return incoming
    val shared = incoming.getCharSequenceExtra(android.content.Intent.EXTRA_TEXT)?.toString() ?: ""
    val safeText = if (shared.length <= 8192) shared else ""
    val target = android.net.Uri.Builder().scheme("myjourney").authority("shared-place")
      .appendQueryParameter("text", safeText).build()
    return android.content.Intent(incoming).apply {
      action = android.content.Intent.ACTION_VIEW
      data = target
      removeExtra(android.content.Intent.EXTRA_TEXT)
    }
  }

  override fun onNewIntent(intent: android.content.Intent) {
    val normalized = myJourneySharedPlaceIntent(intent)
    setIntent(normalized)
    super.onNewIntent(normalized)
  }
`;
  return source.replace(declaration, declaration + handler)
    .replace(create, `${create}\n    setIntent(myJourneySharedPlaceIntent(intent))`);
}

module.exports = function withAndroidSharedPlaces(config) {
  return withMainActivity(config, (result) => {
    if (result.modResults.language !== 'kt') throw new Error('Shared-place receiving requires Kotlin MainActivity.');
    result.modResults.contents = transformMainActivity(result.modResults.contents);
    return result;
  });
};
module.exports.transformMainActivity = transformMainActivity;
