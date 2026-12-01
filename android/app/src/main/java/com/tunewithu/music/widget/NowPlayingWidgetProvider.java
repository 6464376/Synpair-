package com.tunewithu.music.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioManager;
import android.os.SystemClock;
import android.view.KeyEvent;
import android.widget.RemoteViews;

import com.tunewithu.music.MainActivity;
import com.tunewithu.music.R;

import java.io.File;

/**
 * 桌面小组件：显示当前播放的歌曲（含专辑封面），并提供播放控制按钮。
 *
 * 数据来源是 SharedPreferences（由 RN 侧 NowPlayingWidgetModule 写入），
 * 所以进程被杀掉、小组件刷新时也能显示最后一次的状态。
 *
 * 按键控制走 AudioManager.dispatchMediaKeyEvent，由系统转交给持有媒体会话的
 * 播放服务（react-native-track-player），不需要自己再起一个 Service。
 *
 * 左、右两个按钮的功能可自定义（见 KEY_LEFT_ACTION / KEY_RIGHT_ACTION），
 * 中间固定为播放 / 暂停。
 */
public class NowPlayingWidgetProvider extends AppWidgetProvider {

  public static final String ACTION_PREV = "com.tunewithu.music.widget.PREV";
  public static final String ACTION_TOGGLE = "com.tunewithu.music.widget.TOGGLE";
  public static final String ACTION_NEXT = "com.tunewithu.music.widget.NEXT";
  public static final String ACTION_REWIND = "com.tunewithu.music.widget.REWIND";
  public static final String ACTION_FORWARD = "com.tunewithu.music.widget.FORWARD";
  public static final String ACTION_STOP = "com.tunewithu.music.widget.STOP";

  public static final String PREFS = "synpair_now_playing";
  public static final String KEY_TITLE = "title";
  public static final String KEY_ARTIST = "artist";
  public static final String KEY_PLAYING = "playing";
  public static final String KEY_COVER = "cover";
  public static final String KEY_LEFT_ACTION = "left_action";
  public static final String KEY_RIGHT_ACTION = "right_action";
  public static final String KEY_SHOW_COVER = "show_cover";
  public static final String KEY_THEME = "theme";

  @Override
  public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
    for (int id : ids) {
      manager.updateAppWidget(id, buildViews(context));
    }
  }

  @Override
  public void onReceive(Context context, Intent intent) {
    super.onReceive(context, intent);
    String action = intent.getAction();
    if (action == null) return;

    if (ACTION_PREV.equals(action)) {
      dispatch(context, KeyEvent.KEYCODE_MEDIA_PREVIOUS);
    } else if (ACTION_NEXT.equals(action)) {
      dispatch(context, KeyEvent.KEYCODE_MEDIA_NEXT);
    } else if (ACTION_REWIND.equals(action)) {
      dispatch(context, KeyEvent.KEYCODE_MEDIA_REWIND);
    } else if (ACTION_FORWARD.equals(action)) {
      dispatch(context, KeyEvent.KEYCODE_MEDIA_FAST_FORWARD);
    } else if (ACTION_STOP.equals(action)) {
      dispatch(context, KeyEvent.KEYCODE_MEDIA_STOP);
    } else if (ACTION_TOGGLE.equals(action)) {
      dispatch(context, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE);
      // 立即翻转本地状态，等播放服务回调再校正，避免按钮看起来没反应
      SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
      boolean playing = prefs.getBoolean(KEY_PLAYING, false);
      prefs.edit().putBoolean(KEY_PLAYING, !playing).apply();
      refresh(context);
    }
  }

  private void dispatch(Context context, int keyCode) {
    try {
      AudioManager audio = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
      if (audio == null) return;
      long now = SystemClock.uptimeMillis();
      audio.dispatchMediaKeyEvent(new KeyEvent(now, now, KeyEvent.ACTION_DOWN, keyCode, 0));
      audio.dispatchMediaKeyEvent(new KeyEvent(now, now, KeyEvent.ACTION_UP, keyCode, 0));
    } catch (Throwable ignored) {
      // 没有音频焦点时（例如刚开机）忽略，不要因为小组件崩掉整个进程
    }
  }

  /** 供 RN 侧调用：状态变了就刷新所有小组件 */
  public static void refresh(Context context) {
    AppWidgetManager manager = AppWidgetManager.getInstance(context);
    ComponentName name = new ComponentName(context, NowPlayingWidgetProvider.class);
    int[] ids = manager.getAppWidgetIds(name);
    if (ids == null || ids.length == 0) return;
    for (int id : ids) {
      manager.updateAppWidget(id, buildViews(context));
    }
  }

  private static PendingIntent broadcast(Context context, String action, int code) {
    Intent intent = new Intent(context, NowPlayingWidgetProvider.class);
    intent.setAction(action);
    int flags = PendingIntent.FLAG_UPDATE_CURRENT;
    if (android.os.Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
    return PendingIntent.getBroadcast(context, code, intent, flags);
  }

  private static PendingIntent openApp(Context context) {
    Intent intent = new Intent(context, MainActivity.class);
    intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
    int flags = PendingIntent.FLAG_UPDATE_CURRENT;
    if (android.os.Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
    return PendingIntent.getActivity(context, 99, intent, flags);
  }

  /** 尝试从本地文件读取专辑封面（RN 侧下载缓存后把路径写进来） */
  private static Bitmap loadCover(Context context) {
    String path = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_COVER, "");
    if (path == null || path.isEmpty()) return null;
    try {
      File file = new File(path);
      if (!file.exists() || file.length() == 0) return null;
      return BitmapFactory.decodeFile(file.getAbsolutePath());
    } catch (Throwable ignored) {
      return null;
    }
  }

  /** 从封面采样一个主色调（取中心几个像素的平均值，避免引入 Palette 依赖） */
  private static int sampleCoverColor(Bitmap cover) {
    if (cover == null) return 0;
    try {
      int w = cover.getWidth();
      int h = cover.getHeight();
      if (w <= 0 || h <= 0) return 0;
      int cx = w / 2;
      int cy = h / 2;
      int r = 0, g = 0, b = 0, n = 0;
      for (int dx = -w / 4; dx <= w / 4; dx += Math.max(1, w / 8)) {
        for (int dy = -h / 4; dy <= h / 4; dy += Math.max(1, h / 8)) {
          int x = cx + dx;
          int y = cy + dy;
          if (x < 0 || x >= w || y < 0 || y >= h) continue;
          int pixel = cover.getPixel(x, y);
          r += (pixel >> 16) & 0xFF;
          g += (pixel >> 8) & 0xFF;
          b += pixel & 0xFF;
          n++;
        }
      }
      if (n == 0) return 0;
      // 稍微压暗，保证白色文字可读
      r = (int) (r / (double) n * 0.35);
      g = (int) (g / (double) n * 0.35);
      b = (int) (b / (double) n * 0.35);
      return 0xFF000000 | (r << 16) | (g << 8) | b;
    } catch (Throwable ignored) {
      return 0;
    }
  }

  /**
   * 应用背景样式
   *  - 默认 / auto / light：奶油粉蓝渐变贴纸 + 深色文字（迷你卡通风格）
   *  - dark：深紫玻璃 + 白色文字
   *
   * 说明：以前 auto 会把整块底色替换成封面取色，方形纯色会破坏圆角，
   * 也不再是「卡通贴纸」的观感，所以现在统一用固定的奶油渐变，
   * auto 与 light 视觉一致（主题项仍保留，方便以后扩展）。
   */
  private static void applyTheme(RemoteViews views, String theme, Bitmap cover) {
    if ("dark".equals(theme)) {
      views.setInt(R.id.widget_root, "setBackgroundResource", R.drawable.widget_bg_dark);
      views.setTextColor(R.id.widget_title, 0xFFFFFFFF);
      views.setTextColor(R.id.widget_artist, 0xFFB9AFC7);
      return;
    }
    views.setInt(R.id.widget_root, "setBackgroundResource",
        "light".equals(theme) ? R.drawable.widget_bg_light : R.drawable.widget_bg);
    views.setTextColor(R.id.widget_title, 0xFF3A2E44);
    views.setTextColor(R.id.widget_artist, 0xFF8B8199);
  }

  /** 动作 key → 图标资源 id（dark 用于浅色背景） */
  private static int iconFor(String action, boolean isLeft, boolean dark) {
    if (dark) {
      if ("next".equals(action)) return R.drawable.widget_ic_next_dark;
      if ("rewind".equals(action)) return R.drawable.widget_ic_rewind_dark;
      if ("forward".equals(action)) return R.drawable.widget_ic_forward_dark;
      if ("stop".equals(action)) return R.drawable.widget_ic_stop_dark;
      if ("love".equals(action)) return R.drawable.widget_ic_love_dark;
      return R.drawable.widget_ic_prev_dark;
    }
    if ("prev".equals(action)) return R.drawable.widget_ic_prev;
    if ("next".equals(action)) return R.drawable.widget_ic_next;
    if ("rewind".equals(action)) return R.drawable.widget_ic_rewind;
    if ("forward".equals(action)) return R.drawable.widget_ic_forward;
    if ("stop".equals(action)) return R.drawable.widget_ic_stop;
    if ("love".equals(action)) return R.drawable.widget_ic_love;
    return isLeft ? R.drawable.widget_ic_prev : R.drawable.widget_ic_next;
  }

  /** 动作 key → 广播 action */
  private static String broadcastActionFor(String action, boolean isLeft) {
    if ("next".equals(action)) return ACTION_NEXT;
    if ("rewind".equals(action)) return ACTION_REWIND;
    if ("forward".equals(action)) return ACTION_FORWARD;
    if ("stop".equals(action)) return ACTION_STOP;
    if ("prev".equals(action)) return ACTION_PREV;
    return isLeft ? ACTION_PREV : ACTION_NEXT;
  }

  private static RemoteViews buildViews(Context context) {
    SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    String title = prefs.getString(KEY_TITLE, "");
    String artist = prefs.getString(KEY_ARTIST, "");
    boolean playing = prefs.getBoolean(KEY_PLAYING, false);
    boolean showCover = prefs.getBoolean(KEY_SHOW_COVER, true);
    String leftAction = prefs.getString(KEY_LEFT_ACTION, "prev");
    String rightAction = prefs.getString(KEY_RIGHT_ACTION, "next");
    String theme = prefs.getString(KEY_THEME, "auto");

    RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_now_playing);
    views.setTextViewText(R.id.widget_title, title.isEmpty() ? "Synpair" : title);
    views.setTextViewText(R.id.widget_artist, artist.isEmpty() ? "点开继续听" : artist);

    // 封面：读一次，既用于显示，也用于 auto 主题取色
    Bitmap cover = showCover ? loadCover(context) : null;

    // 背景样式
    applyTheme(views, theme, cover);

    // 封面：有图且用户开启显示，则显示图；否则隐藏整个封面区域
    if (cover != null) {
      views.setImageViewBitmap(R.id.widget_cover, cover);
      views.setViewVisibility(R.id.widget_cover, android.view.View.VISIBLE);
      views.setViewVisibility(R.id.widget_cover_placeholder, android.view.View.GONE);
      views.setViewVisibility(R.id.widget_cover_wrap, android.view.View.VISIBLE);
    } else {
      views.setViewVisibility(R.id.widget_cover, android.view.View.GONE);
      views.setViewVisibility(R.id.widget_cover_placeholder, android.view.View.VISIBLE);
      if (showCover) {
        views.setViewVisibility(R.id.widget_cover_wrap, android.view.View.VISIBLE);
      } else {
        views.setViewVisibility(R.id.widget_cover_wrap, android.view.View.GONE);
      }
    }

    // 播放 / 暂停图标切换
    views.setViewVisibility(R.id.widget_btn_play, playing ? android.view.View.GONE : android.view.View.VISIBLE);
    views.setViewVisibility(R.id.widget_btn_pause, playing ? android.view.View.VISIBLE : android.view.View.GONE);

    // 左右按钮：图标 + 动作（浅色卡用深色图标，深色卡用白色图标）
    boolean darkIcons = !"dark".equals(theme);
    views.setImageViewResource(R.id.widget_btn_left, iconFor(leftAction, true, darkIcons));
    views.setImageViewResource(R.id.widget_btn_right, iconFor(rightAction, false, darkIcons));

    views.setOnClickPendingIntent(R.id.widget_root, openApp(context));
    views.setOnClickPendingIntent(R.id.widget_btn_left, broadcast(context, broadcastActionFor(leftAction, true), 11));
    views.setOnClickPendingIntent(R.id.widget_btn_play, broadcast(context, ACTION_TOGGLE, 12));
    views.setOnClickPendingIntent(R.id.widget_btn_pause, broadcast(context, ACTION_TOGGLE, 12));
    views.setOnClickPendingIntent(R.id.widget_btn_right, broadcast(context, broadcastActionFor(rightAction, false), 13));
    return views;
  }
}
