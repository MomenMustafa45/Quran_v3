#import <GRDBManagerSpec/GRDBManagerSpec.h>
#import <ReactCommon/RCTTurboModule.h>
#import <UIKit/UIKit.h>

// Keeps the screen on while the reader asks for it (see specs/NativeKeepAwake.ts).
@interface KeepAwake : NSObject <NativeKeepAwakeSpec>
@end

@implementation KeepAwake

RCT_EXPORT_MODULE(KeepAwake)

- (void)setKeepAwake:(BOOL)enabled {
  dispatch_async(dispatch_get_main_queue(), ^{
    [UIApplication sharedApplication].idleTimerDisabled = enabled;
  });
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params {
  return std::make_shared<facebook::react::NativeKeepAwakeSpecJSI>(params);
}

@end
