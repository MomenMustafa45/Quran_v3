// specs/NativeKeepAwake.ts
import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

// Stops the screen from dimming and locking while enabled. iOS: the
// application idle timer. Android: FLAG_KEEP_SCREEN_ON on the activity window.
export interface Spec extends TurboModule {
  setKeepAwake(enabled: boolean): void;
}

// `get`, not `getEnforcing`: keeping the screen on is a nicety, and a missing
// module (tests, an old build) must not crash the reader.
export default TurboModuleRegistry.get<Spec>('KeepAwake');
