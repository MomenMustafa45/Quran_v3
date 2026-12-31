// KeepAwakeModule.kt
// Lives next to GRDBManager because codegen generates every spec in specs/
// into the com.forsa_quran.database package (package.json codegenConfig).
package com.forsa_quran.database

import android.view.WindowManager
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.module.annotations.ReactModule

@ReactModule(name = KeepAwakeModule.NAME)
class KeepAwakeModule(reactContext: ReactApplicationContext) :
    NativeKeepAwakeSpec(reactContext) {

    companion object {
        const val NAME = "KeepAwake"
    }

    override fun getName() = NAME

    override fun setKeepAwake(enabled: Boolean) {
        val activity = reactApplicationContext.currentActivity ?: return
        UiThreadUtil.runOnUiThread {
            if (enabled) {
                activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            } else {
                activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            }
        }
    }
}
