// GRDBManagerPackage.kt
package com.forsa_quran.database

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

// Also provides KeepAwake: both are app-local TurboModules from specs/.
class GRDBManagerPackage : BaseReactPackage() {

    override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? {
        return when (name) {
            GRDBManagerModule.NAME -> GRDBManagerModule(reactContext)
            KeepAwakeModule.NAME -> KeepAwakeModule(reactContext)
            else -> null
        }
    }

    override fun getReactModuleInfoProvider(): ReactModuleInfoProvider {
        return ReactModuleInfoProvider {
            mapOf(
                GRDBManagerModule.NAME to ReactModuleInfo(
                    GRDBManagerModule.NAME,
                    GRDBManagerModule.NAME,
                    false, // canOverrideExistingModule
                    false, // needsEagerInit
                    true,  // hasConstants
                    false, // isCxxModule
                    true   // isTurboModule
                ),
                KeepAwakeModule.NAME to ReactModuleInfo(
                    KeepAwakeModule.NAME,
                    KeepAwakeModule.NAME,
                    false, // canOverrideExistingModule
                    false, // needsEagerInit
                    false, // hasConstants
                    false, // isCxxModule
                    true   // isTurboModule
                )
            )
        }
    }
}