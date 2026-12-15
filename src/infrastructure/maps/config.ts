import { TransformRequestManager } from '@maplibre/maplibre-react-native';

export const JOURNEY_MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

TransformRequestManager.addHeader({
  id: 'myjourney-map-user-agent',
  match: 'tiles\\.openfreemap\\.org',
  name: 'User-Agent',
  value: 'MyJourney/0.1.0 (offline-first personal travel journal)',
});
