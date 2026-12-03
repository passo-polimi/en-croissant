package org.encroissant.app

import android.os.Build
import android.os.Bundle
import android.system.Os
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import java.io.File
import java.util.concurrent.Executors

class MainActivity : TauriActivity() {
  private var appWebView: WebView? = null
  private var backCallback: OnBackPressedCallback? = null
  private val assetExecutor = Executors.newSingleThreadExecutor()

  private fun extractBundledAssetsAsync() {
    val appVersionStamp = "${BuildConfig.VERSION_CODE}_${BuildConfig.VERSION_NAME}"
    assetExecutor.execute {
      // Extract smaller maia_weights first so Coach/Play engines are immediately ready
      val assetRoot = listOf("maia_weights", "vision")
      for (dirName in assetRoot) {
        val files = try {
          assets.list(dirName) ?: emptyArray()
        } catch (_: Exception) {
          emptyArray()
        }
        if (files.isEmpty()) continue

        val targetDir = when (dirName) {
          "maia_weights" -> File(filesDir, "engines/maia_weights")
          else -> File(filesDir, dirName)
        }
        if (!targetDir.exists()) targetDir.mkdirs()

        val stampFile = File(targetDir, ".asset_version")
        val stampMatches = try {
          stampFile.exists() && stampFile.readText().trim() == appVersionStamp
        } catch (_: Exception) {
          false
        }

        var allOk = true
        for (fileName in files) {
          val outFile = File(targetDir, fileName)
          if (stampMatches && outFile.exists() && outFile.length() > 0L) continue
          val tmpFile = File(targetDir, "$fileName.tmp")
          try {
            assets.open("$dirName/$fileName").use { input ->
              tmpFile.outputStream().use { output ->
                input.copyTo(output)
              }
            }
            if (outFile.exists()) outFile.delete()
            if (!tmpFile.renameTo(outFile)) {
              tmpFile.copyTo(outFile, overwrite = true)
              tmpFile.delete()
            }
          } catch (_: Exception) {
            tmpFile.delete()
            allOk = false
          }
        }
        if (allOk) {
          try {
            stampFile.writeText(appVersionStamp)
          } catch (_: Exception) {}
        }
      }
    }
  }

  inner class AndroidBridge {
    @JavascriptInterface
    fun setImmersive(enabled: Boolean) {
      runOnUiThread {
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.systemBarsBehavior =
          WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        if (enabled) {
          controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
          controller.show(WindowInsetsCompat.Type.systemBars())
        }
      }
    }

    @JavascriptInterface
    fun getStatusBarHeightDp(): Float {
      val density = resources.displayMetrics.density.coerceAtLeast(1f)
      val rootInsets = ViewCompat.getRootWindowInsets(window.decorView)
      if (rootInsets != null) {
        val topPx = rootInsets.getInsets(
          WindowInsetsCompat.Type.statusBars() or WindowInsetsCompat.Type.displayCutout()
        ).top
        if (topPx > 0) return topPx / density
      }
      val resId = resources.getIdentifier("status_bar_height", "dimen", "android")
      if (resId <= 0) return 24f
      val px = resources.getDimensionPixelSize(resId)
      return px / density
    }

    @JavascriptInterface
    fun getNavigationBarHeightDp(): Float {
      val density = resources.displayMetrics.density.coerceAtLeast(1f)
      val rootInsets = ViewCompat.getRootWindowInsets(window.decorView)
      if (rootInsets != null) {
        val bottomPx = rootInsets.getInsets(WindowInsetsCompat.Type.navigationBars()).bottom
        if (bottomPx > 0) return bottomPx / density
      }
      return 0f
    }
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    appWebView = webView
    webView.addJavascriptInterface(AndroidBridge(), "AndroidBridge")
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    try {
      Os.setenv("EN_CROISSANT_NATIVE_LIB_DIR", applicationInfo.nativeLibraryDir, true)
      Os.setenv("EN_CROISSANT_FILES_DIR", filesDir.absolutePath, true)
    } catch (_: Exception) {}
    extractBundledAssetsAsync()
    enableEdgeToEdge()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      window.attributes.layoutInDisplayCutoutMode =
        WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
    }
    super.onCreate(savedInstanceState)

    val cb = object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        val wv = appWebView
        if (wv == null) {
          isEnabled = false
          onBackPressedDispatcher.onBackPressed()
          isEnabled = true
          return
        }
        wv.evaluateJavascript(
          "(function(){ return typeof window.__handleAndroidBack === 'function' ? Boolean(window.__handleAndroidBack()) : false; })()"
        ) { res ->
          if (res != "true") {
            isEnabled = false
            onBackPressedDispatcher.onBackPressed()
            isEnabled = true
          }
        }
      }
    }
    backCallback = cb
    onBackPressedDispatcher.addCallback(this, cb)
  }

  override fun onDestroy() {
    appWebView?.removeJavascriptInterface("AndroidBridge")
    appWebView = null
    assetExecutor.shutdown()
    super.onDestroy()
  }
}
