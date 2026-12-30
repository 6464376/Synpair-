package com.synpair.music.capture;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;

import androidx.core.content.FileProvider;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableArray;
import com.facebook.react.bridge.ReadableMap;

import java.io.File;
import java.io.FileOutputStream;
import java.util.Locale;

/**
 * 把听歌报告绘制成一张可以直接发出去的图片。
 *
 * 为什么不用截屏：截屏要拿 RN 的 view tag，跨 RN 版本容易失效，
 * 而且会把滚动位置、半截卡片一起截进去。这里是原生按固定版式画一张
 * 1080 宽的卡片，稳定、清晰、可以直接分享。
 */
public class CaptureModule extends ReactContextBaseJavaModule {

  private static final int WIDTH = 1080;
  private static final int HEIGHT = 1800;
  private static final int PADDING = 80;

  CaptureModule(ReactApplicationContext context) {
    super(context);
  }

  @Override
  public String getName() {
    return "SynpairCapture";
  }

  @ReactMethod
  public void exportReport(ReadableMap data, Promise promise) {
    try {
      String path = draw(data);
      promise.resolve(path);
    } catch (Throwable err) {
      promise.reject("EXPORT_FAILED", err.getMessage() == null ? "导出失败" : err.getMessage());
    }
  }

  /** 把已导出的报告图片交给系统分享面板，可选择 QQ / 微信 / 抖音等已安装应用 */
  @ReactMethod
  public void shareImage(String filePath, String title, Promise promise) {
    try {
      File file = new File(filePath);
      if (!file.exists()) {
        promise.reject("SHARE_FAILED", "分享的图片不存在");
        return;
      }
      Uri uri;
      if (Build.VERSION.SDK_INT >= 24) {
        String authority = getReactApplicationContext().getApplicationInfo().packageName + ".provider";
        uri = FileProvider.getUriForFile(getReactApplicationContext(), authority, file);
      } else {
        uri = Uri.fromFile(file);
      }
      Intent intent = new Intent(Intent.ACTION_SEND);
      intent.setType("image/png");
      intent.putExtra(Intent.EXTRA_STREAM, uri);
      if (title != null && !title.isEmpty()) {
        intent.putExtra(Intent.EXTRA_SUBJECT, title);
        intent.putExtra(Intent.EXTRA_TITLE, title);
      }
      intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
      Intent chooser = Intent.createChooser(intent, "分享听歌报告");
      chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
      Activity activity = getCurrentActivity();
      if (activity != null) {
        activity.startActivity(chooser);
      } else {
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getReactApplicationContext().startActivity(chooser);
      }
      promise.resolve(true);
    } catch (Throwable err) {
      promise.reject("SHARE_FAILED", err.getMessage() == null ? "分享失败" : err.getMessage());
    }
  }

  private String draw(ReadableMap data) throws Exception {
    Bitmap bitmap = Bitmap.createBitmap(WIDTH, HEIGHT, Bitmap.Config.ARGB_8888);
    Canvas canvas = new Canvas(bitmap);

    int accent = parseColor(data.hasKey("accent") ? data.getString("accent") : null, 0xFFA899FF);

    // 背景：深蓝渐变 + 底部轻微提亮，层次更丰富
    Paint bg = new Paint();
    bg.setShader(new LinearGradient(0, 0, 0, HEIGHT,
      new int[]{0xFF0B1020, 0xFF161C33, 0xFF1E2746}, null, Shader.TileMode.CLAMP));
    canvas.drawRect(0, 0, WIDTH, HEIGHT, bg);

    // 右上角一团强调色光晕 + 左下角淡光晕，制造景深
    Paint glow = new Paint();
    glow.setColor(accent);
    glow.setAlpha(42);
    glow.setMaskFilter(new android.graphics.BlurMaskFilter(180, android.graphics.BlurMaskFilter.Blur.NORMAL));
    canvas.drawCircle(WIDTH - 120, 120, 320, glow);

    Paint glow2 = new Paint();
    glow2.setColor(accent);
    glow2.setAlpha(20);
    glow2.setMaskFilter(new android.graphics.BlurMaskFilter(220, android.graphics.BlurMaskFilter.Blur.NORMAL));
    canvas.drawCircle(60, HEIGHT - 200, 340, glow2);

    Paint paint = new Paint();
    paint.setAntiAlias(true);

    // 标题
    text(canvas, paint, data.hasKey("title") ? data.getString("title") : "听歌报告",
      PADDING, 170, 68, Color.WHITE, true);

    text(canvas, paint, data.hasKey("subtitle") ? data.getString("subtitle") : "",
      PADDING, 232, 30, 0xFF9AA4BC, false);

    // 三个核心数字
    long plays = readLong(data, "totalPlays");
    long seconds = readLong(data, "totalSeconds");
    long days = readLong(data, "activeDays");

    drawCard(canvas, PADDING, 300, WIDTH - PADDING * 2, 200);

    drawMetric(canvas, paint, accent, PADDING + 40, 380, "播放次数", format(plays) + " 次");
    drawMetric(canvas, paint, accent, PADDING + 340, 380, "累计时长", formatDuration(seconds));
    drawMetric(canvas, paint, accent, PADDING + 660, 380, "活跃天数", days + " 天");

    int y = 620;
    y = drawSongList(canvas, paint, data, accent, y);
    y = drawArtistList(canvas, paint, data, accent, y + 10);
    y = drawCityList(canvas, paint, data, accent, y + 10);
    drawHours(canvas, paint, data, accent, Math.min(y + 20, HEIGHT - 260));

    text(canvas, paint, "Synpair · 听歌报告", PADDING, HEIGHT - 70, 26, 0xFF6D7896, false);
    text(canvas, paint, data.hasKey("stamp") ? data.getString("stamp") : "", WIDTH - PADDING,
      HEIGHT - 70, 26, 0xFF6D7896, false, Paint.Align.RIGHT);

    return save(bitmap);
  }

  private int drawSongList(Canvas canvas, Paint paint, ReadableMap data, int accent, int startY) {
    int y = startY;
    sectionTitle(canvas, paint, "最常听", y, accent);
    y += 56;

    ReadableArray songs = data.hasKey("topSongs") ? data.getArray("topSongs") : null;
    int count = songs == null ? 0 : Math.min(songs.size(), 5);
    if (count == 0) {
      text(canvas, paint, "还没有足够的播放记录", PADDING, y + 20, 30, 0xFF8C96AE, false);
      return y + 70;
    }

    for (int i = 0; i < count; i++) {
      ReadableMap song = songs.getMap(i);
      if (song == null) continue;
      String name = song.hasKey("name") ? song.getString("name") : "";
      String singer = song.hasKey("singer") ? song.getString("singer") : "";
      String times = song.hasKey("count") ? format(song.getDouble("count")) : "0";

      text(canvas, paint, String.format(Locale.US, "%02d", i + 1), PADDING, y + 32, 30,
        i == 0 ? accent : 0xFF6D7896, true);

      int maxWidth = WIDTH - PADDING * 2 - 240;
      String title = ellipsize(paint, name, maxWidth, 34, true);
      text(canvas, paint, title, PADDING + 60, y + 32, 34, 0xFFF2F4FF, true);

      if (!singer.isEmpty()) {
        text(canvas, paint, ellipsize(paint, singer, maxWidth, 26, false),
          PADDING + 60, y + 70, 26, 0xFF8C96AE, false);
      }

      text(canvas, paint, times + " 次", WIDTH - PADDING, y + 40, 28, 0xFFB9C2D8, false, Paint.Align.RIGHT);
      y += 92;
    }
    return y;
  }

  private int drawArtistList(Canvas canvas, Paint paint, ReadableMap data, int accent, int startY) {
    int y = startY;
    sectionTitle(canvas, paint, "最常听歌手", y, accent);
    y += 56;

    ReadableArray artists = data.hasKey("topArtists") ? data.getArray("topArtists") : null;
    int count = artists == null ? 0 : Math.min(artists.size(), 3);
    if (count == 0) {
      text(canvas, paint, "暂无", PADDING, y + 20, 30, 0xFF8C96AE, false);
      return y + 60;
    }

    for (int i = 0; i < count; i++) {
      ReadableMap artist = artists.getMap(i);
      if (artist == null) continue;
      String name = artist.hasKey("name") ? artist.getString("name") : "";
      String times = artist.hasKey("count") ? format(artist.getDouble("count")) : "0";
      text(canvas, paint, ellipsize(paint, name, WIDTH - PADDING * 2 - 200, 32, true),
        PADDING, y + 30, 32, 0xFFE4E9F6, true);
      text(canvas, paint, times + " 次", WIDTH - PADDING, y + 30, 28, 0xFFB9C2D8, false, Paint.Align.RIGHT);
      y += 62;
    }
    return y;
  }

  /** 听歌城市：横向胶囊标签，最多两行 */
  private int drawCityList(Canvas canvas, Paint paint, ReadableMap data, int accent, int startY) {
    ReadableArray cities = data.hasKey("cities") ? data.getArray("cities") : null;
    int count = cities == null ? 0 : Math.min(cities.size(), 6);
    if (count == 0) return startY;

    int y = startY;
    sectionTitle(canvas, paint, "听歌城市", y, accent);
    y += 56;

    float x = PADDING;
    float maxX = WIDTH - PADDING;
    int chipH = 56;
    int gap = 16;
    for (int i = 0; i < count; i++) {
      ReadableMap city = cities.getMap(i);
      if (city == null) continue;
      String name = city.hasKey("name") ? city.getString("name") : "";
      double rawCount = city.hasKey("count") ? city.getDouble("count") : 0;
      String times = rawCount > 0 ? format(rawCount) : "当前";
      String label = name + "  " + times;

      Paint measure = new Paint();
      measure.setAntiAlias(true);
      measure.setTextSize(26);
      float textW = measure.measureText(label);
      float chipW = textW + 56f;
      if (x + chipW > maxX && x > PADDING) {
        x = PADDING;
        y += chipH + gap;
      }

      Paint chip = new Paint();
      chip.setAntiAlias(true);
      chip.setColor(0x1FFFFFFF);
      canvas.drawRoundRect(new RectF(x, y, x + chipW, y + chipH), chipH / 2f, chipH / 2f, chip);

      text(canvas, paint, name, x + 28, y + 36, 26, 0xFFE4E9F6, true);
      text(canvas, paint, times, x + 28 + measure.measureText(name + "  "), y + 36, 24, accent, false);

      x += chipW + gap;
    }

    return y + chipH + 10;
  }

  /** 24 小时分布：细柱图，不标每个刻度，只看形状 */
  private void drawHours(Canvas canvas, Paint paint, ReadableMap data, int accent, int startY) {
    sectionTitle(canvas, paint, "一天里什么时候听歌", startY, accent);
    int top = startY + 60;
    int bottom = top + 150;

    ReadableArray hours = data.hasKey("hours") ? data.getArray("hours") : null;
    int max = 1;
    int[] values = new int[24];
    if (hours != null) {
      for (int i = 0; i < Math.min(hours.size(), 24); i++) {
        values[i] = hours.getInt(i);
        if (values[i] > max) max = values[i];
      }
    }

    float gap = 6f;
    float barWidth = (WIDTH - PADDING * 2 - gap * 23) / 24f;
    Paint bar = new Paint();
    bar.setAntiAlias(true);

    for (int i = 0; i < 24; i++) {
      float left = PADDING + i * (barWidth + gap);
      float h = 8 + (bottom - top - 8) * (values[i] / (float) max);
      bar.setColor(values[i] == max && max > 0 ? accent : 0xFF3A4468);
      canvas.drawRoundRect(new RectF(left, bottom - h, left + barWidth, bottom), 4, 4, bar);
    }

    text(canvas, paint, "0 点", PADDING, bottom + 32, 22, 0xFF6D7896, false);
    text(canvas, paint, "23 点", WIDTH - PADDING, bottom + 32, 22, 0xFF6D7896, false, Paint.Align.RIGHT);
  }

  private void sectionTitle(Canvas canvas, Paint paint, String title, int y, int accent) {
    Paint dot = new Paint();
    dot.setAntiAlias(true);
    dot.setColor(accent);
    canvas.drawRoundRect(new RectF(PADDING, y - 22, PADDING + 8, y + 6), 4, 4, dot);
    text(canvas, paint, title, PADDING + 24, y, 32, 0xFFF2F4FF, true);
  }

  private void drawMetric(Canvas canvas, Paint paint, int accent, int x, int y, String label, String value) {
    text(canvas, paint, label, x, y, 24, 0xFF8C96AE, false);
    text(canvas, paint, value, x, y + 56, 44, accent, true);
  }

  private void drawCard(Canvas canvas, int x, int y, int w, int h) {
    Paint card = new Paint();
    card.setAntiAlias(true);
    card.setColor(0x1FFFFFFF);
    canvas.drawRoundRect(new RectF(x, y, x + w, y + h), 32, 32, card);
  }

  private void text(Canvas canvas, Paint paint, String value, float x, float y, float size,
                     int color, boolean bold) {
    text(canvas, paint, value, x, y, size, color, bold, Paint.Align.LEFT);
  }

  private void text(Canvas canvas, Paint paint, String value, float x, float y, float size,
                     int color, boolean bold, Paint.Align align) {
    paint.setTextSize(size);
    paint.setColor(color);
    paint.setTypeface(bold ? Typeface.create(Typeface.DEFAULT, Typeface.BOLD) : Typeface.DEFAULT);
    paint.setTextAlign(align);
    canvas.drawText(value == null ? "" : value, x, y, paint);
  }

  private String ellipsize(Paint paint, String value, float maxWidth, float size, boolean bold) {
    if (value == null) return "";
    paint.setTextSize(size);
    paint.setTypeface(bold ? Typeface.create(Typeface.DEFAULT, Typeface.BOLD) : Typeface.DEFAULT);
    if (paint.measureText(value) <= maxWidth) return value;
    String ellipsis = "…";
    int end = value.length();
    while (end > 0 && paint.measureText(value.substring(0, end) + ellipsis) > maxWidth) {
      end--;
    }
    return value.substring(0, Math.max(end, 1)) + ellipsis;
  }

  private long readLong(ReadableMap data, String key) {
    if (!data.hasKey(key)) return 0;
    try {
      return (long) data.getDouble(key);
    } catch (Throwable ignored) {
      return 0;
    }
  }

  private int parseColor(String hex, int fallback) {
    if (hex == null) return fallback;
    try {
      return Color.parseColor(hex);
    } catch (Throwable ignored) {
      return fallback;
    }
  }

  private String format(double value) {
    return String.format(Locale.US, "%,d", (long) value);
  }

  private String formatDuration(long seconds) {
    long hours = seconds / 3600;
    long minutes = (seconds % 3600) / 60;
    if (hours > 0) return hours + " 小时";
    return minutes + " 分";
  }

  private String save(Bitmap bitmap) throws Exception {
    File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Synpair/share");
    if (!dir.exists() && !dir.mkdirs()) {
      dir = new File(getReactApplicationContext().getExternalFilesDir(null), "share");
      //noinspection ResultOfMethodCallIgnored
      dir.mkdirs();
    }
    File file = new File(dir, "Synpair-report-" + System.currentTimeMillis() + ".png");
    FileOutputStream out = new FileOutputStream(file);
    try {
      bitmap.compress(Bitmap.CompressFormat.PNG, 100, out);
      out.flush();
    } finally {
      out.close();
      bitmap.recycle();
    }
    return file.getAbsolutePath();
  }
}
