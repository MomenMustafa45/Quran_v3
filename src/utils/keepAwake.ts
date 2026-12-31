import NativeKeepAwake from '../../specs/NativeKeepAwake';

/** Keeps the screen on (or lets it sleep again). No-op without the module. */
export const setScreenKeepAwake = (enabled: boolean) => {
  NativeKeepAwake?.setKeepAwake(enabled);
};
