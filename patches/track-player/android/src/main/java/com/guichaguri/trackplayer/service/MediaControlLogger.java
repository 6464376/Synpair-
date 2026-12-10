package com.guichaguri.trackplayer.service;

import android.content.Context;
import android.util.Log;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.nio.charset.StandardCharsets;

/**
 * 媒体控制诊断日志。
 *
 * 独立于 React JS 写文件：退出前台、JS 尚未恢复或 JS 已销毁时，仍能记录系统实际
 * 发来的按键以及原生播放器是否收到命令。JS 日志页会合并读取这个文件。
 */
public final class MediaControlLogger {
    private static final String TAG = "SynpairMediaControl";
    private static final long MAX_FILE_SIZE = 256 * 1024;
    private static long sequence = 0;

    private MediaControlLogger() { }

    public static void info(Context context, String message) {
        write(context, "info", message);
    }

    public static void warn(Context context, String message) {
        write(context, "warn", message);
    }

    public static void error(Context context, String message) {
        write(context, "error", message);
    }

    private static synchronized void write(Context context, String level, String message) {
        Writer writer = null;
        try {
            File dir = new File(context.getFilesDir(), "logs");
            if (!dir.exists() && !dir.mkdirs()) {
                throw new IllegalStateException("无法创建日志目录");
            }

            File file = new File(dir, "media-control.log");
            if (file.length() > MAX_FILE_SIZE) {
                File previous = new File(dir, "media-control.old.log");
                if (previous.exists() && !previous.delete()) {
                    Log.w(TAG, "无法删除旧媒体日志");
                }
                if (!file.renameTo(previous)) {
                    // 改名失败也不能影响播放，清空后继续记录最新事件。
                    new FileOutputStream(file, false).close();
                }
            }

            long now = System.currentTimeMillis();
            sequence += 1;
            JSONObject entry = new JSONObject();
            entry.put("id", "native-" + now + "-" + sequence);
            entry.put("time", now);
            entry.put("level", level);
            entry.put("cat", "feature");
            entry.put("msg", "[媒体控制·原生] " + message);

            writer = new OutputStreamWriter(new FileOutputStream(file, true), StandardCharsets.UTF_8);
            writer.write(entry.toString());
            writer.write('\n');
        } catch (Exception error) {
            // 日志故障不能反过来中断媒体按钮；至少保留 logcat 证据。
            Log.e(TAG, "写入媒体控制日志失败: " + message, error);
        } finally {
            if (writer != null) {
                try {
                    writer.close();
                } catch (Exception error) {
                    Log.w(TAG, "关闭媒体控制日志失败", error);
                }
            }
        }
    }
}
