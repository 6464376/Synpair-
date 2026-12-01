package com.tunewithu.music.widget;

import android.content.Context;
import android.content.SharedPreferences;

import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

/**
 * RN 侧推送当前播放信息到桌面小组件。
 * 只写 SharedPreferences + 触发刷新，不做任何耗时操作。
 * 封面图由 RN 侧下载到本地缓存文件，这里只存文件路径。
 */
public class NowPlayingWidgetModule extends ReactContextBaseJavaModule {

  NowPlayingWidgetModule(ReactApplicationContext context) {
    super(context);
  }

  @Override
  public String getName() {
    return "NowPlayingWidget";
  }

  @ReactMethod
  public void save(String title, String artist, boolean playing, String cover) {
    Context context = getReactApplicationContext();
    SharedPreferences prefs = context.getSharedPreferences(NowPlayingWidgetProvider.PREFS, Context.MODE_PRIVATE);
    prefs.edit()
      .putString(NowPlayingWidgetProvider.KEY_TITLE, title == null ? "" : title)
      .putString(NowPlayingWidgetProvider.KEY_ARTIST, artist == null ? "" : artist)
      .putBoolean(NowPlayingWidgetProvider.KEY_PLAYING, playing)
      .putString(NowPlayingWidgetProvider.KEY_COVER, cover == null ? "" : cover)
      .apply();
    NowPlayingWidgetProvider.refresh(context);
  }

  @ReactMethod
  public void saveConfig(String leftAction, String rightAction, boolean showCover, String theme) {
    Context context = getReactApplicationContext();
    SharedPreferences prefs = context.getSharedPreferences(NowPlayingWidgetProvider.PREFS, Context.MODE_PRIVATE);
    prefs.edit()
      .putString(NowPlayingWidgetProvider.KEY_LEFT_ACTION, leftAction == null ? "" : leftAction)
      .putString(NowPlayingWidgetProvider.KEY_RIGHT_ACTION, rightAction == null ? "" : rightAction)
      .putBoolean(NowPlayingWidgetProvider.KEY_SHOW_COVER, showCover)
      .putString(NowPlayingWidgetProvider.KEY_THEME, theme == null ? "" : theme)
      .apply();
    NowPlayingWidgetProvider.refresh(context);
  }

  @ReactMethod
  public void clear() {
    Context context = getReactApplicationContext();
    context.getSharedPreferences(NowPlayingWidgetProvider.PREFS, Context.MODE_PRIVATE)
      .edit().clear().apply();
    NowPlayingWidgetProvider.refresh(context);
  }
}
