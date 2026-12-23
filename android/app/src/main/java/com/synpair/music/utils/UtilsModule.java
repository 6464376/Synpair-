package com.synpair.music.utils;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.graphics.Rect;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.media.AudioDeviceCallback;
import android.media.MediaCodecInfo;
import android.media.MediaCodecList;
import android.net.Uri;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.util.Log;
import android.view.Window;
import android.view.WindowManager;

import androidx.core.app.LocaleManagerCompat;
import androidx.core.content.FileProvider;
import androidx.core.os.LocaleListCompat;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.BaseActivityEventListener;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.bridge.WritableNativeArray;

import java.io.File;
import java.util.Locale;
import java.util.Objects;

public class UtilsModule extends ReactContextBaseJavaModule {
  private final ReactApplicationContext reactContext;

  private int listenerCount = 0;

  UtilsEvent utilsEvent;

  private static final int REQUEST_GALLERY = 9021;
  private static final int REQUEST_VIDEO = 9022;
  private Promise galleryPromise = null;
  private String galleryDestName = "custom_bg.jpg";
  private Promise videoPromise = null;
  private String videoDestName = "lyric_bg_video.mp4";

  /** 从系统相册选图：ACTION_PICK 返回 content uri，复制一份到应用私有目录以便长期保存 */
  private final BaseActivityEventListener galleryListener = new BaseActivityEventListener() {
    @Override
    public void onActivityResult(Activity activity, int requestCode, int resultCode, Intent data) {
      if (requestCode != REQUEST_GALLERY || galleryPromise == null) return;
      Promise promise = galleryPromise;
      galleryPromise = null;
      if (resultCode != Activity.RESULT_OK || data == null || data.getData() == null) {
        promise.resolve(null);
        return;
      }
      try {
        Uri uri = data.getData();
        File dir = new File(reactContext.getFilesDir(), "themes");
        if (!dir.exists()) dir.mkdirs();
        File dest = new File(dir, galleryDestName);
        java.io.InputStream in = reactContext.getContentResolver().openInputStream(uri);
        java.io.FileOutputStream out = new java.io.FileOutputStream(dest);
        byte[] buf = new byte[8192];
        int len;
        while ((len = in.read(buf)) > 0) out.write(buf, 0, len);
        out.flush();
        out.close();
        in.close();
        promise.resolve(dest.getAbsolutePath());
      } catch (Exception e) {
        promise.reject("GALLERY_ERROR", e);
      }
    }
  };

  /** 从系统相册/文件选择视频：ACTION_PICK 返回 content uri，复制到私有目录并保留原始扩展名 */
  private final BaseActivityEventListener videoListener = new BaseActivityEventListener() {
    @Override
    public void onActivityResult(Activity activity, int requestCode, int resultCode, Intent data) {
      if (requestCode != REQUEST_VIDEO || videoPromise == null) return;
      Promise promise = videoPromise;
      videoPromise = null;
      if (resultCode != Activity.RESULT_OK || data == null || data.getData() == null) {
        promise.resolve(null);
        return;
      }
      try {
        Uri uri = data.getData();
        // 从 uri 推断扩展名，尽量保留原格式（mp4/webm/3gp…），ExoPlayer 才能正确解码
        String ext = guessExtension(uri);
        File dir = new File(reactContext.getFilesDir(), "themes");
        if (!dir.exists()) dir.mkdirs();
        File dest = new File(dir, videoDestName + (ext.isEmpty() ? "" : "." + ext));
        java.io.InputStream in = reactContext.getContentResolver().openInputStream(uri);
        java.io.FileOutputStream out = new java.io.FileOutputStream(dest);
        byte[] buf = new byte[8192];
        int len;
        while ((len = in.read(buf)) > 0) out.write(buf, 0, len);
        out.flush();
        out.close();
        in.close();
        promise.resolve(dest.getAbsolutePath());
      } catch (Exception e) {
        promise.reject("VIDEO_ERROR", e);
      }
    }
  };

  /** 从 content uri 或文件名推断视频扩展名（去 query，找最后一个点） */
  private String guessExtension(Uri uri) {
    String name = uri.getLastPathSegment();
    if (name == null || name.isEmpty()) name = uri.toString();
    int dot = name.lastIndexOf('.');
    if (dot < 0) return "";
    String ext = name.substring(dot + 1).toLowerCase();
    // 去掉可能的 query 尾巴
    int q = ext.indexOf('?');
    if (q >= 0) ext = ext.substring(0, q);
    // 只保留常见视频扩展名，避免把乱七八糟的尾巴当扩展名
    if (ext.matches("^(mp4|m4v|webm|mkv|3gp|mov|avi|ts|flv)$")) return ext;
    return "mp4";
  }

  UtilsModule(ReactApplicationContext reactContext) {
    super(reactContext);
    this.reactContext = reactContext;
    utilsEvent = new UtilsEvent(reactContext);
    registerScreenBroadcastReceiver();
    registerAudioDeviceCallback();
    reactContext.addActivityEventListener(galleryListener);
    reactContext.addActivityEventListener(videoListener);
  }

  /** 从系统相册选图：destName 指定保存到私有目录的文件名，避免主题背景 / 开屏背景 / 图标预览互相覆盖 */
  @ReactMethod
  public void openImageGallery(String destName, Promise promise) {
    Activity activity = getCurrentActivity();
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "Activity not available");
      return;
    }
    galleryPromise = promise;
    galleryDestName = (destName == null || destName.trim().isEmpty()) ? "custom_bg.jpg" : destName;
    try {
      Intent intent = new Intent(Intent.ACTION_PICK);
      intent.setType("image/*");
      activity.startActivityForResult(intent, REQUEST_GALLERY);
    } catch (Exception e) {
      galleryPromise = null;
      promise.reject("GALLERY_ERROR", e);
    }
  }

  /** 从系统选择视频：destName 指定保存到私有目录的文件名（不含扩展名，扩展名按源格式保留） */
  @ReactMethod
  public void openVideoGallery(String destName, Promise promise) {
    Activity activity = getCurrentActivity();
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "Activity not available");
      return;
    }
    videoPromise = promise;
    videoDestName = (destName == null || destName.trim().isEmpty()) ? "lyric_bg_video" : destName.trim();
    try {
      Intent intent = new Intent(Intent.ACTION_PICK);
      intent.setType("video/*");
      activity.startActivityForResult(intent, REQUEST_VIDEO);
    } catch (Exception e) {
      videoPromise = null;
      promise.reject("VIDEO_ERROR", e);
    }
  }

  @Override
  public String getName() {
    return "UtilsModule";
  }

  /**
   * 用 MediaStore 把文本写入公共「下载」目录（Android 10+ 官方推荐，无需存储权限）。
   * 之前直接写 Environment.getExternalStorageDirectory()/Download 在部分机型上失败、
   * 导致导出的日志文件是空的，这里改用 MediaStore 保证可靠落盘。
   *
   * @param fileName 文件名（不含路径）
   * @param content  文本内容
   * @param promise  成功回传完整路径，失败回传 null
   */
  @ReactMethod
  public void saveTextToDownloads(String fileName, String content, Promise promise) {
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        android.content.ContentValues values = new android.content.ContentValues();
        values.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, fileName);
        values.put(android.provider.MediaStore.MediaColumns.MIME_TYPE, "text/plain");
        values.put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH,
          android.os.Environment.DIRECTORY_DOWNLOADS + "/Synpair/logs");
        android.net.Uri collection = android.provider.MediaStore.Downloads.getContentUri(
          android.provider.MediaStore.VOLUME_EXTERNAL_PRIMARY);
        android.net.Uri uri = reactContext.getContentResolver().insert(collection, values);
        if (uri == null) { promise.resolve(null); return; }
        try (java.io.OutputStream os = reactContext.getContentResolver().openOutputStream(uri)) {
          if (os == null) { promise.resolve(null); return; }
          os.write(content.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        }
        promise.resolve(uri.toString());
      } else {
        // 低版本：仍走传统 File 写入（此时传统路径可写）
        File dir = new File(android.os.Environment.getExternalStorageDirectory(),
          "Download/Synpair/logs");
        if (!dir.exists()) dir.mkdirs();
        File file = new File(dir, fileName);
        try (java.io.FileOutputStream fos = new java.io.FileOutputStream(file)) {
          fos.write(content.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        }
        promise.resolve(file.getAbsolutePath());
      }
    } catch (Exception e) {
      Log.e("UtilsModule", "saveTextToDownloads failed", e);
      promise.resolve(null);
    }
  }

  @ReactMethod
  public void addListener(String eventName) {
    if (listenerCount == 0) {
      // Set up any upstream listeners or background tasks as necessary
    }

    listenerCount += 1;
  }

  @ReactMethod
  public void removeListeners(Integer count) {
    listenerCount -= count;
    if (listenerCount == 0) {
      // Remove upstream listeners, stop unnecessary background tasks
    }
  }

  private void registerScreenBroadcastReceiver() {
    final IntentFilter theFilter = new IntentFilter();
    /** System Defined Broadcast */
    theFilter.addAction(Intent.ACTION_SCREEN_ON);
    theFilter.addAction(Intent.ACTION_SCREEN_OFF);
    theFilter.addAction(AudioManager.ACTION_HEADSET_PLUG);

    BroadcastReceiver screenOnOffReceiver = new BroadcastReceiver() {
      @Override
      public void onReceive(Context context, Intent intent) {
        String strAction = intent.getAction();

        WritableMap params = Arguments.createMap();

        switch (Objects.requireNonNull(strAction)) {
          case Intent.ACTION_SCREEN_OFF:

            params.putString("state", "OFF");
            utilsEvent.sendEvent(utilsEvent.SCREEN_STATE, params);
            break;
          case Intent.ACTION_SCREEN_ON:
            params.putString("state", "ON");
            utilsEvent.sendEvent(utilsEvent.SCREEN_STATE, params);
            break;
          case AudioManager.ACTION_HEADSET_PLUG:
            // 有线耳机插拔：同步通知设备变化，触发音质重新适配
            notifyAudioDeviceChanged(intent.getIntExtra("state", 0) == 1 ? "added" : "removed");
            break;
        }
      }
    };

    reactContext.registerReceiver(screenOnOffReceiver, theFilter);
  }

  /** 监听音频输出设备变化（蓝牙耳机 / 有线耳机 / 音箱插拔），通知 JS 重新适配音质 */
  private AudioDeviceCallback audioDeviceCallback;
  private void registerAudioDeviceCallback() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return;
    AudioManager audioManager = (AudioManager) reactContext.getSystemService(Context.AUDIO_SERVICE);
    if (audioManager == null) return;
    audioDeviceCallback = new AudioDeviceCallback() {
      @Override
      public void onAudioDevicesAdded(AudioDeviceInfo[] addedDevices) {
        notifyAudioDeviceChanged("added");
      }
      @Override
      public void onAudioDevicesRemoved(AudioDeviceInfo[] removedDevices) {
        notifyAudioDeviceChanged("removed");
      }
    };
    audioManager.registerAudioDeviceCallback(audioDeviceCallback, null);
  }

  private void notifyAudioDeviceChanged(String action) {
    WritableMap params = Arguments.createMap();
    params.putString("action", action);
    utilsEvent.sendEvent(utilsEvent.AUDIO_DEVICE_CHANGED, params);
    Log.d("Utils", "Audio device changed: " + action);
  }

  @ReactMethod
  public void exitApp() {
    // https://github.com/wumke/react-native-exit-app/blob/master/android/src/main/java/com/github/wumke/RNExitApp/RNExitAppModule.java
    // android.os.Process.killProcess(android.os.Process.myPid());

    // https://stackoverflow.com/questions/6330200/how-to-quit-android-application-programmatically
    Activity currentActivity = reactContext.getCurrentActivity();
    Log.d("Utils", "Exit app...");
    if (currentActivity == null) {
      Log.d("Utils", "killProcess");
      android.os.Process.killProcess(android.os.Process.myPid());
    } else {
      currentActivity.finishAndRemoveTask();
      System.exit(0);
    }
  }

  @ReactMethod
  public void getSupportedAbis(Promise promise) {
    // https://github.com/react-native-device-info/react-native-device-info/blob/ff8f672cb08fa39a887567d6e23e2f08778e8340/android/src/main/java/com/learnium/RNDeviceInfo/RNDeviceModule.java#L877
    WritableArray array = new WritableNativeArray();
    for (String abi : Build.SUPPORTED_ABIS) {
      array.pushString(abi);
    }
    promise.resolve(array);
  }

  @ReactMethod
  public void installApk(String filePath, String fileProviderAuthority, Promise promise) {
    // https://github.com/mikehardy/react-native-update-apk/blob/master/android/src/main/java/net/mikehardy/rnupdateapk/RNUpdateAPK.java
    File file = new File(filePath);
    if (!file.exists()) {
      Log.e("Utils", "installApk: file doe snot exist '" + filePath + "'");
      // FIXME this should take a promise and fail it
      promise.reject("Utils", "installApk: file doe snot exist '" + filePath + "'");
      return;
    }

    if (Build.VERSION.SDK_INT >= 24) {
      // API24 and up has a package installer that can handle FileProvider content:// URIs
      Uri contentUri;
      try {
        contentUri = FileProvider.getUriForFile(getReactApplicationContext(), fileProviderAuthority, file);
      } catch (Exception e) {
        // FIXME should be a Promise.reject really
        Log.e("Utils", "installApk exception with authority name '" + fileProviderAuthority + "'", e);
        promise.reject("Utils", "installApk exception with authority name '" + fileProviderAuthority + "'");
        return;
        // throw e;
      }
      Intent installApp = new Intent(Intent.ACTION_INSTALL_PACKAGE);
      installApp.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
      installApp.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      installApp.setData(contentUri);
      installApp.putExtra(Intent.EXTRA_INSTALLER_PACKAGE_NAME, reactContext.getApplicationInfo().packageName);
      reactContext.startActivity(installApp);
      promise.resolve(null);
    } else {
      // Old APIs do not handle content:// URIs, so use an old file:// style
      String cmd = "chmod 777 " + file;
      try {
        Runtime.getRuntime().exec(cmd);
      } catch (Exception e) {
        // e.printStackTrace();
        Log.e("Utils", "installApk exception : " + e.getMessage(), e);
        promise.reject("Utils", e.getMessage());
      }
      Intent intent = new Intent(Intent.ACTION_VIEW);
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      intent.setDataAndType(Uri.parse("file://" + file), "application/vnd.android.package-archive");
      reactContext.startActivity(intent);
      promise.resolve(null);
    }
  }

  @ReactMethod
  public void screenkeepAwake() {
    // https://github.com/corbt/react-native-keep-awake/blob/master/android/src/main/java/com/corbt/keepawake/KCKeepAwake.java
    final Activity activity = getCurrentActivity();

    if (activity != null) {
      activity.runOnUiThread(() -> {
        activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
      });
    }
  }

  @ReactMethod
  public void screenUnkeepAwake() {
    // https://github.com/corbt/react-native-keep-awake/blob/master/android/src/main/java/com/corbt/keepawake/KCKeepAwake.java
    final Activity activity = getCurrentActivity();

    if (activity != null) {
      activity.runOnUiThread(() -> {
        activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
      });
    }
  }

  /**
   Gets the device's WiFi interface IP address.
   优先用 NetworkInterface 枚举所有网卡，找出非回环的 IPv4 地址。
   这样无论是连 WiFi、开热点（手机作为 AP，WiFi 网卡处于 softap 模式）还是
   有线/虚拟网卡，都能拿到真实的本机 IP，避免开热点时 getConnectionInfo 拿到
   0.0.0.0 或旧 IP，导致局域网服务器自动发现扫描到错误网段。
   @return device's IP, else '0.0.0.0'
   */
  @ReactMethod
  public void getWIFIIPV4Address(final Promise promise) throws Exception {
    new Thread(new Runnable() {
      public void run() {
        String best = "0.0.0.0";
        try {
          java.util.Enumeration<java.net.NetworkInterface> ifaces = java.net.NetworkInterface.getNetworkInterfaces();
          while (ifaces.hasMoreElements()) {
            java.net.NetworkInterface iface = ifaces.nextElement();
            if (!iface.isUp()) continue;
            java.util.Enumeration<java.net.InetAddress> addrs = iface.getInetAddresses();
            while (addrs.hasMoreElements()) {
              java.net.InetAddress addr = addrs.nextElement();
              if (addr.isLoopbackAddress()) continue;
              if (!(addr instanceof java.net.Inet4Address)) continue;
              String ip = addr.getHostAddress();
              if (ip == null) continue;
              // 优先返回 wlan / ap 相关的网卡（WiFi 或热点）
              String name = iface.getName().toLowerCase();
              if (name.contains("wlan") || name.contains("ap0") || name.contains("softap")) {
                best = ip;
                break;
              }
              if ("0.0.0.0".equals(best)) best = ip;
            }
            if (!"0.0.0.0".equals(best) && (iface.getName().toLowerCase().contains("wlan")
                || iface.getName().toLowerCase().contains("ap"))) break;
          }
          promise.resolve(best);
        } catch (Exception e) {
          promise.resolve("0.0.0.0");
        }
      }
    }).start();
  }

  // https://stackoverflow.com/a/26117646
  @ReactMethod
  public void getDeviceName(final Promise promise) {
    String manufacturer = Build.MANUFACTURER;
    String model = Build.MODEL;
    if (model.startsWith(manufacturer)) {
      promise.resolve(capitalize(model));
    } else {
      promise.resolve(capitalize(manufacturer) + " " + model);
    }
  }
  private String capitalize(String s) {
    if (s == null || s.isEmpty()) {
      return "";
    }
    char first = s.charAt(0);
    if (Character.isUpperCase(first)) {
      return s;
    } else {
      return Character.toUpperCase(first) + s.substring(1);
    }
  }

  @ReactMethod
  public void isNotificationsEnabled(final Promise promise) {
    new Thread(() -> {
      boolean enabled = NotificationPermissionUtil.isNotificationsEnabled(
        reactContext.getApplicationContext());
      promise.resolve(enabled);
    }).start();
  }

  @ReactMethod
  public void openNotificationPermissionActivity(Promise promise) {
    new Thread(() -> {
      boolean result = NotificationPermissionUtil.openNotificationPermissionActivity(
        reactContext.getApplicationContext());
      promise.resolve(result);
    }).start();
  }

  @ReactMethod
  public void shareText(String shareTitle, String title, String text) {
    Intent shareIntent = new Intent(Intent.ACTION_SEND);
    shareIntent.setType("text/plain");
    shareIntent.putExtra(Intent.EXTRA_TEXT,text);
    shareIntent.putExtra(Intent.EXTRA_SUBJECT, title);
    Objects.requireNonNull(reactContext.getCurrentActivity()).startActivity(Intent.createChooser(shareIntent, shareTitle));
  }

  // https://stackoverflow.com/questions/73463341/in-per-app-language-how-to-get-app-locale-in-api-33-if-system-locale-is-diffe
  @ReactMethod
  public void getSystemLocales(Promise promise) {
    Locale locale = null;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      LocaleListCompat list = LocaleManagerCompat.getSystemLocales(reactContext);
      if (!list.isEmpty()) {
        locale = list.get(0);
      } else {
        promise.resolve(null);
        return;
      }
    } else {
      locale = Locale.getDefault();
    }
    if (locale == null) {
      promise.resolve("");
      return;
    }

    // 格式化成 zh_cn、en_us 等
    String language = locale.getLanguage(); // zh, en
    String country = locale.getCountry();   // CN, US
    String localeStr;

    if (!country.isEmpty()) {
      localeStr = language.toLowerCase() + "_" + country.toLowerCase();
    } else {
      localeStr = language.toLowerCase();
    }

    promise.resolve(localeStr);
  }

  // https://github.com/Anthonyzou/react-native-full-screen/blob/master/android/src/main/java/com/rn/full/screen/FullScreen.java
  //  @ReactMethod
  //  public void onFullScreen() {
  //    UiThreadUtil.runOnUiThread(() -> {
  //      Activity currentActivity = reactContext.getCurrentActivity();
  //      if (currentActivity == null) return;
  //      currentActivity.getWindow().getDecorView().setSystemUiVisibility(
  //        View.SYSTEM_UI_FLAG_LAYOUT_STABLE
  //          | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
  //          | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
  //          | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION // hide nav bar
  //          | View.SYSTEM_UI_FLAG_FULLSCREEN // hide status bar
  //          | View.SYSTEM_UI_FLAG_IMMERSIVE
  //      );
  //    });
  //  }
  //  @ReactMethod
  //  public void offFullScreen() {
  //    UiThreadUtil.runOnUiThread(() -> {
  //      Activity currentActivity = reactContext.getCurrentActivity();
  //      if (currentActivity == null) return;
  //      currentActivity.getWindow().getDecorView().setSystemUiVisibility(
  //        View.SYSTEM_UI_FLAG_LAYOUT_STABLE
  //          | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
  //          | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
  //      );
  //    });
  //  }

  @ReactMethod
  public void getWindowSize(Promise promise) {
    WritableMap params = Arguments.createMap();

    Activity currentActivity = reactContext.getCurrentActivity();
    if (currentActivity == null) {
      params.putInt("width", 0);
      params.putInt("height", 0);
      promise.resolve(params);
      return;
    }
    // 获取当前应用可用区域大小
    Window window = currentActivity.getWindow();
    Rect rect = new Rect();
    window.getDecorView().getWindowVisibleDisplayFrame(rect);
    // View decorView = window.getDecorView();
    // int width = decorView.getMeasuredWidth();
    // int height = decorView.getMeasuredHeight();
    params.putInt("width", rect.width());
    params.putInt("height", rect.height());
    promise.resolve(params);
  }

  @ReactMethod
  public void isIgnoringBatteryOptimization(Promise promise) {
    new Thread(() -> {
      boolean result = BatteryOptimizationUtil.isIgnoringBatteryOptimization(
        reactContext.getApplicationContext(),
        reactContext.getPackageName()
      );
      promise.resolve(result);
    }).start();
  }

  @ReactMethod
  public void requestIgnoreBatteryOptimization(Promise promise) {
    new Thread(() -> {
      try {
        boolean result = BatteryOptimizationUtil.requestIgnoreBatteryOptimization(
          reactContext.getApplicationContext(),
          reactContext.getPackageName()
        );
        promise.resolve(result);
      } catch (Exception e) {
        promise.reject("ERROR", e);
      }
    }).start();
  }

  /**
   * 用系统文件管理器打开某个目录（用于「打开日志文件夹」）
   * 先尝试 DocumentsUI 直接定位到目录，失败则退回系统「下载」界面
   */
  @ReactMethod
  public void openFolder(String path, Promise promise) {
    try {
      String root = android.os.Environment.getExternalStorageDirectory().getAbsolutePath();
      String relative = path.startsWith(root) ? path.substring(root.length()) : path;
      if (relative.startsWith("/")) relative = relative.substring(1);
      Uri uri = Uri.parse("content://com.android.externalstorage.documents/document/primary%3A" + Uri.encode(relative));

      Intent intent = new Intent(Intent.ACTION_VIEW);
      intent.setDataAndType(uri, "vnd.android.document/directory");
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

      Activity activity = reactContext.getCurrentActivity();
      if (activity != null) activity.startActivity(intent);
      else reactContext.startActivity(intent);
      promise.resolve(true);
      return;
    } catch (Exception ignored) {
      // 部分机型不支持直接打开目录
    }

    try {
      Intent downloads = new Intent(android.app.DownloadManager.ACTION_VIEW_DOWNLOADS);
      downloads.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      Activity activity = reactContext.getCurrentActivity();
      if (activity != null) activity.startActivity(downloads);
      else reactContext.startActivity(downloads);
      promise.resolve(true);
    } catch (Exception e) {
      promise.resolve(false);
    }
  }

  /**
   * 用系统默认播放器/文件管理器打开单个音频文件（「已下载歌曲」里的「打开文件」按钮）
   * 通过 FileProvider 授权 content:// URI 给外部应用，避免 file:// 在 API24+ 被禁止。
   */
  @ReactMethod
  public void openFile(String filePath, Promise promise) {
    try {
      File file = new File(filePath);
      if (!file.exists()) {
        promise.reject("Utils", "openFile: file does not exist '" + filePath + "'");
        return;
      }
      // 根据扩展名给个合理的音频 MIME，未知时退回通用 audio/*，让系统挑合适的处理者
      String mime = "audio/*";
      String name = file.getName().toLowerCase();
      if (name.endsWith(".mp3")) mime = "audio/mpeg";
      else if (name.endsWith(".flac")) mime = "audio/flac";
      else if (name.endsWith(".wav")) mime = "audio/wav";
      else if (name.endsWith(".m4a") || name.endsWith(".aac")) mime = "audio/mp4";
      else if (name.endsWith(".ogg") || name.endsWith(".oga")) mime = "audio/ogg";

      Uri contentUri;
      if (Build.VERSION.SDK_INT >= 24) {
        contentUri = FileProvider.getUriForFile(getReactApplicationContext(),
            getReactApplicationContext().getApplicationInfo().packageName + ".provider", file);
      } else {
        contentUri = Uri.fromFile(file);
      }

      Intent intent = new Intent(Intent.ACTION_VIEW);
      intent.setDataAndType(contentUri, mime);
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
      // 显式把读权限授权给所有能处理这个 Intent 的组件
      intent.addFlags(Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);

      Activity activity = reactContext.getCurrentActivity();
      if (activity != null) activity.startActivity(intent);
      else reactContext.startActivity(intent);
      promise.resolve(true);
    } catch (Exception e) {
      Log.e("Utils", "openFile exception: " + e.getMessage(), e);
      promise.resolve(false);
    }
  }

  /**
   * 设备音频输出能力（设置 → 音源与音质 → 设备音质）
   * 采样率、缓冲帧数、低延迟/ProAudio 特性、当前输出设备、系统解码器支持的格式。
   */
  @ReactMethod
  public void getAudioCapabilities(Promise promise) {
    try {
      AudioManager am = (AudioManager) reactContext.getSystemService(Context.AUDIO_SERVICE);
      WritableMap map = Arguments.createMap();
      int sampleRate = 48000;
      int framesPerBuffer = 0;
      if (am != null) {
        String sr = am.getProperty(AudioManager.PROPERTY_OUTPUT_SAMPLE_RATE);
        String fpb = am.getProperty(AudioManager.PROPERTY_OUTPUT_FRAMES_PER_BUFFER);
        if (sr != null) { try { sampleRate = Integer.parseInt(sr.trim()); } catch (Exception ignored) {} }
        if (fpb != null) { try { framesPerBuffer = Integer.parseInt(fpb.trim()); } catch (Exception ignored) {} }
      }
      PackageManager pm = reactContext.getPackageManager();
      map.putInt("sampleRate", sampleRate);
      map.putInt("framesPerBuffer", framesPerBuffer);
      map.putBoolean("lowLatency", pm.hasSystemFeature(PackageManager.FEATURE_AUDIO_LOW_LATENCY));
      map.putBoolean("proAudio", pm.hasSystemFeature(PackageManager.FEATURE_AUDIO_PRO));
      map.putInt("sdkInt", Build.VERSION.SDK_INT);
      map.putString("device", Build.MODEL != null ? Build.MODEL : "Unknown");

      WritableArray outputs = Arguments.createArray();
      if (am != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        for (AudioDeviceInfo info : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
          WritableMap d = Arguments.createMap();
          d.putInt("type", info.getType());
          d.putString("productName", info.getProductName() != null ? info.getProductName().toString() : "");
          WritableArray rates = Arguments.createArray();
          int[] sampleRates = info.getSampleRates();
          if (sampleRates != null) for (int r : sampleRates) rates.pushInt(r);
          d.putArray("sampleRates", rates);
          outputs.pushMap(d);
        }
      }
      map.putArray("outputs", outputs);

      WritableArray codecs = Arguments.createArray();
      java.util.Set<String> mimes = new java.util.HashSet<>();
      try {
        MediaCodecList list = new MediaCodecList(MediaCodecList.REGULAR_CODECS);
        for (MediaCodecInfo info : list.getCodecInfos()) {
          if (info.isEncoder()) continue;
          for (String mime : info.getSupportedTypes()) {
            if (mime.startsWith("audio/")) mimes.add(mime.toLowerCase(Locale.ROOT));
          }
        }
      } catch (Exception ignored) {}
      String[] ordered = {
        "audio/flac", "audio/mpeg", "audio/mp4a-latm", "audio/opus",
        "audio/vorbis", "audio/raw", "audio/ac3", "audio/eac3", "audio/dts"
      };
      java.util.Set<String> added = new java.util.HashSet<>();
      for (String mime : ordered) {
        if (mimes.contains(mime)) { codecs.pushString(mime); added.add(mime); }
      }
      for (String mime : mimes) if (!added.contains(mime)) codecs.pushString(mime);
      map.putArray("codecs", codecs);
      promise.resolve(map);
    } catch (Exception e) {
      promise.reject("AUDIO_INFO_ERROR", e);
    }
  }

  /** 打开系统「默认应用 → 音乐」设置页；各厂商路径不同，逐个兜底 */
  @ReactMethod
  public void openDefaultMusicSettings(Promise promise) {
    Activity activity = getCurrentActivity();
    if (activity == null) {
      promise.resolve(false);
      return;
    }
    String[] actions = {
      "android.settings.MANAGE_DEFAULT_APPS_SETTINGS",
      android.provider.Settings.ACTION_APPLICATION_SETTINGS,
      android.provider.Settings.ACTION_SOUND_SETTINGS,
    };
    for (String action : actions) {
      try {
        Intent intent = new Intent(action);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        activity.startActivity(intent);
        promise.resolve(true);
        return;
      } catch (Throwable ignored) {
        // 换下一个
      }
    }
    promise.resolve(false);
  }

  /** 软件图标 alias：与 AndroidManifest 中的 activity-alias 一一对应 */
  private static final String[] ICON_ALIASES = {
    "com.synpair.music.MainActivityDefault",
    "com.synpair.music.MainActivitySy",
    "com.synpair.music.MainActivityWaveform",
    "com.synpair.music.MainActivityNote",
    "com.synpair.music.MainActivityHeart",
    "com.synpair.music.MainActivityInfinity",
  };

  /** 运行时切换桌面图标：启用目标 alias、禁用其余 alias，无需重新打包 */
  @ReactMethod
  public void changeAppIcon(String iconKey, Promise promise) {
    try {
      String target = "com.synpair.music.MainActivityDefault";
      if ("sy".equals(iconKey)) target = "com.synpair.music.MainActivitySy";
      else if ("waveform".equals(iconKey)) target = "com.synpair.music.MainActivityWaveform";
      else if ("note".equals(iconKey)) target = "com.synpair.music.MainActivityNote";
      else if ("heart".equals(iconKey)) target = "com.synpair.music.MainActivityHeart";
      else if ("infinity".equals(iconKey)) target = "com.synpair.music.MainActivityInfinity";

      PackageManager pm = reactContext.getPackageManager();
      for (String alias : ICON_ALIASES) {
        int state = alias.equals(target)
          ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED
          : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
        pm.setComponentEnabledSetting(
          new ComponentName(reactContext, alias),
          state,
          PackageManager.DONT_KILL_APP);
      }
      promise.resolve(true);
    } catch (Exception e) {
      promise.reject("CHANGE_ICON_ERROR", e);
    }
  }
}

