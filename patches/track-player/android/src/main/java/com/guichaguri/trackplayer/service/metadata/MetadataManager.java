package com.guichaguri.trackplayer.service.metadata;

import static android.support.v4.media.MediaMetadataCompat.METADATA_KEY_ALBUM;
import static android.support.v4.media.MediaMetadataCompat.METADATA_KEY_ARTIST;
import static android.support.v4.media.MediaMetadataCompat.METADATA_KEY_ART_URI;
import static android.support.v4.media.MediaMetadataCompat.METADATA_KEY_DURATION;
import static android.support.v4.media.MediaMetadataCompat.METADATA_KEY_TITLE;

import android.annotation.SuppressLint;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.RatingCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationCompat.Action;
import androidx.media.app.NotificationCompat.MediaStyle;
import androidx.media.session.MediaButtonReceiver;
import androidx.media3.common.util.UnstableApi;

import com.bumptech.glide.Glide;
import com.bumptech.glide.RequestManager;
import com.bumptech.glide.load.DataSource;
import com.bumptech.glide.load.engine.GlideException;
import com.bumptech.glide.load.model.GlideUrl;
import com.bumptech.glide.load.model.LazyHeaders;
import com.bumptech.glide.request.RequestListener;
import com.bumptech.glide.request.RequestOptions;
import com.bumptech.glide.request.target.CustomTarget;
import com.bumptech.glide.request.target.Target;
import com.bumptech.glide.request.transition.Transition;
import com.facebook.react.views.imagehelper.ResourceDrawableIdHelper;
import com.guichaguri.trackplayer.R;
import com.guichaguri.trackplayer.service.MediaControlLogger;
import com.guichaguri.trackplayer.service.MusicManager;
import com.guichaguri.trackplayer.service.MusicService;
import com.guichaguri.trackplayer.service.Utils;
import com.guichaguri.trackplayer.service.models.Track;
import com.guichaguri.trackplayer.service.models.TrackMetadata;
import com.guichaguri.trackplayer.service.player.ExoPlayback;

import java.util.ArrayList;
import java.util.List;

/**
 * @author Guichaguri
 */
@UnstableApi
public class MetadataManager {

    private final MusicService service;
    private final MusicManager manager;
    private final MediaSessionCompat session;

    private int ratingType = RatingCompat.RATING_NONE;
    private int forwardJumpInterval = 15;
    private int backwardJumpInterval = 15;
    private long actions = 0;
    private long compactActions = 0;
    private CustomTarget<Bitmap> artworkTarget;
    private NotificationCompat.Builder builder;
    private MediaMetadataCompat.Builder prevMetadata = null;
    private Uri prevArtwork = null;
    private Bitmap prevArtResource = null;
    private int artworkColor = NotificationCompat.COLOR_DEFAULT;

    private Action previousAction, rewindAction, playAction, pauseAction, stopAction, forwardAction, nextAction;

    // Parallax：通知栏按钮的顺序与自定义按钮（收藏 / 桌面歌词 / 歌词锁定）
    private Action loveAction, lyricAction, lockLyricAction;
    private List<Integer> notificationOrder = null;
    private List<String> notificationCustom = null;
    public static final int ACTION_CUSTOM_LOVE = 9001;
    public static final int ACTION_CUSTOM_LYRIC = 9002;
    public static final int ACTION_CUSTOM_LOCK_LYRIC = 9003;

    @SuppressLint("UnspecifiedImmutableFlag")
    public MetadataManager(MusicService service, MusicManager manager) {
        this.service = service;
        this.manager = manager;

        String channel = Utils.getNotificationChannel(service);
        this.builder = new NotificationCompat.Builder(service, channel);
        this.session = new MediaSessionCompat(service, "TrackPlayer", null, null);

        session.setFlags(MediaSessionCompat.FLAG_HANDLES_QUEUE_COMMANDS);
        session.setCallback(new ButtonEvents(service, manager));

        Context context = service.getApplicationContext();
        String packageName = context.getPackageName();
        Intent openApp = context.getPackageManager().getLaunchIntentForPackage(packageName);

        if (openApp == null) {
            openApp = new Intent();
            openApp.setPackage(packageName);
            openApp.addCategory(Intent.CATEGORY_LAUNCHER);
        }

        // Prevent the app from launching a new instance
        openApp.setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

        // Add the Uri data so apps can identify that it was a notification click
        openApp.setAction(Intent.ACTION_VIEW);
        openApp.setData(Uri.parse("trackplayer://notification.click"));

        builder.setContentIntent(PendingIntent.getActivity(context, 0, openApp, PendingIntent.FLAG_CANCEL_CURRENT));

        builder.setSmallIcon(R.drawable.play);
        builder.setCategory(NotificationCompat.CATEGORY_TRANSPORT);

        // Stops the playback when the notification is swiped away
        builder.setDeleteIntent(MediaButtonReceiver.buildMediaButtonPendingIntent(service, PlaybackStateCompat.ACTION_STOP));

        // Make it visible in the lockscreen
        builder.setVisibility(NotificationCompat.VISIBILITY_PUBLIC);
    }

    public MediaSessionCompat getSession() {
        return session;
    }

    /**
     * Updates the metadata options
     * @param options The options
     */
    public void updateOptions(Bundle options) {
        List<Integer> capabilities = options.getIntegerArrayList("capabilities");
        List<Integer> notification = options.getIntegerArrayList("notificationCapabilities");
        List<Integer> compact = options.getIntegerArrayList("compactCapabilities");

        actions = 0;
        compactActions = 0;

        if(capabilities != null) {
            // Create the actions mask
            for(int cap : capabilities) actions |= cap;

            // If there is no notification capabilities defined, we'll show all capabilities available
            if(notification == null) notification = capabilities;

            // Initialize all actions based on the options

            previousAction = createAction(notification, PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS, "Previous",
                    getIcon(options, "previousIcon", R.drawable.previous));
            rewindAction = createAction(notification, PlaybackStateCompat.ACTION_REWIND, "Rewind",
                    getIcon(options, "rewindIcon", R.drawable.rewind));
            playAction = createAction(notification, PlaybackStateCompat.ACTION_PLAY, "Play",
                    getIcon(options, "playIcon", R.drawable.play));
            pauseAction = createAction(notification, PlaybackStateCompat.ACTION_PAUSE, "Pause",
                    getIcon(options, "pauseIcon", R.drawable.pause));
            stopAction = createAction(notification, PlaybackStateCompat.ACTION_STOP, "Stop",
                    getIcon(options, "stopIcon", R.drawable.stop));
            forwardAction = createAction(notification, PlaybackStateCompat.ACTION_FAST_FORWARD, "Forward",
                    getIcon(options, "forwardIcon", R.drawable.forward));
            nextAction = createAction(notification, PlaybackStateCompat.ACTION_SKIP_TO_NEXT, "Next",
                    getIcon(options, "nextIcon", R.drawable.next));

            // Update the action mask for the compact view
            if(compact != null) {
                for(int cap : compact) compactActions |= cap;
            }

            // 用户自定义的按钮顺序 / 额外按钮
            notificationOrder = options.getIntegerArrayList("notificationOrder");
            notificationCustom = options.getStringArrayList("notificationCustom");
            loveAction = createCustomAction("love", ACTION_CUSTOM_LOVE, R.drawable.ic_tw_love, "喜欢");
            lyricAction = createCustomAction("desktopLyric", ACTION_CUSTOM_LYRIC, R.drawable.ic_tw_lyric, "桌面歌词");
            lockLyricAction = createCustomAction("lockLyric", ACTION_CUSTOM_LOCK_LYRIC, R.drawable.ic_tw_lock, "锁定歌词");
        }

        // Update the color（没显式传 color 时保留封面取色，避免改通知按钮后背景色丢失）
        if (options.containsKey("color")) {
            artworkColor = Utils.getInt(options, "color", NotificationCompat.COLOR_DEFAULT);
            builder.setColor(artworkColor);
        }

        // Update the icon
        builder.setSmallIcon(getIcon(options, "icon", R.drawable.play));

        // Update the jump interval
        forwardJumpInterval = Utils.getInt(options, "forwardJumpInterval", 15);
        backwardJumpInterval = Utils.getInt(options, "backwardJumpInterval", 15);

        // Update the rating type
        ratingType = Utils.getInt(options, "ratingType", RatingCompat.RATING_NONE);
        session.setRatingType(ratingType);

        // 设置页改了按钮/顺序后需要立刻重建通知，否则要等下一次播放状态变化
        try {
            ExoPlayback playback = manager.getPlayback();
            updatePlayback(Utils.isPlaying(playback.getState()));
            updatePlaybackState(playback);
        } catch (Exception ignored) {
        }

        updateNotification();
    }

    public int getRatingType() {
        return ratingType;
    }

    public int getForwardJumpInterval() {
        return forwardJumpInterval;
    }

    public int getBackwardJumpInterval() {
        return backwardJumpInterval;
    }

    public void removeNotifications() {
        String ns = Context.NOTIFICATION_SERVICE;
        Context context = service.getApplicationContext();
        NotificationManager manager = (NotificationManager) context.getSystemService(ns);
        manager.cancelAll();
    }

    /**
     * Updates the artwork
     * @param bitmap The new artwork
     */
    protected void updateArtwork(Bitmap bitmap) {
        Track track = manager.getPlayback().getCurrentTrack();
        if(track == null) return;

        MediaMetadataCompat.Builder metadata = track.toMediaMetadata();

        applyArtwork(metadata, bitmap);

        session.setMetadata(metadata.build());
        updateNotification();
    }

    /**
     * 把封面写入所有系统会读取的元数据字段：
     * - 不同 Android 版本 / 厂商 SystemUI 读取的 key 不一样（ART / ALBUM_ART / DISPLAY_ICON），
     *   只写 ALBUM_ART 会导致部分机型控制栏拿不到封面，背景保持系统黑色。
     * - 同时用封面主色给通知着色（Android 12 及以下 / 部分厂商 ROM 靠 colorized + color 显示背景）。
     */
    private void applyArtwork(MediaMetadataCompat.Builder metadata, Bitmap bitmap) {
        metadata.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, bitmap);
        metadata.putBitmap(MediaMetadataCompat.METADATA_KEY_ART, bitmap);
        metadata.putBitmap(MediaMetadataCompat.METADATA_KEY_DISPLAY_ICON, bitmap);

        builder.setLargeIcon(bitmap);
        artworkColor = extractArtworkColor(bitmap);
        builder.setColor(artworkColor);
        builder.setColorized(true);
    }

    private void clearArtwork() {
        builder.setLargeIcon((Bitmap) null);
        artworkColor = NotificationCompat.COLOR_DEFAULT;
        builder.setColor(NotificationCompat.COLOR_DEFAULT);
        builder.setColorized(false);
    }

    /** 取封面平均色并压到偏深的中等明度，保证通知栏白色文字/按钮可读 */
    private static int extractArtworkColor(Bitmap bitmap) {
        int width = bitmap.getWidth();
        int height = bitmap.getHeight();
        if (width <= 0 || height <= 0) return NotificationCompat.COLOR_DEFAULT;

        int stepX = Math.max(1, width / 24);
        int stepY = Math.max(1, height / 24);
        long r = 0, g = 0, b = 0;
        long count = 0;
        for (int y = stepY / 2; y < height; y += stepY) {
            for (int x = stepX / 2; x < width; x += stepX) {
                int pixel = bitmap.getPixel(x, y);
                if (Color.alpha(pixel) < 128) continue;
                r += Color.red(pixel);
                g += Color.green(pixel);
                b += Color.blue(pixel);
                count++;
            }
        }
        if (count == 0) return NotificationCompat.COLOR_DEFAULT;

        float[] hsv = new float[3];
        Color.RGBToHSV((int) (r / count), (int) (g / count), (int) (b / count), hsv);
        // 灰度封面也给一点饱和度，避免变成系统灰黑
        hsv[1] = Math.max(hsv[1], 0.45f);
        hsv[2] = Math.max(0.28f, Math.min(hsv[2], 0.55f));
        return Color.HSVToColor(hsv);
    }

    public void updateTitles(Bundle data) {
      if (prevMetadata == null) return;
      if (data.containsKey("title")) {
        prevMetadata.putString(METADATA_KEY_TITLE, data.getString("title"));
      }
      if (data.containsKey("artist")) {
        prevMetadata.putString(METADATA_KEY_ARTIST, data.getString("artist"));
      }
      if (data.containsKey("album")) {
        prevMetadata.putString(METADATA_KEY_ALBUM, data.getString("album"));
      }
      if (data.containsKey("lyric")) {
        prevMetadata.putString("android.media.metadata.LYRICS", data.getString("lyric"));
      }
      session.setMetadata(prevMetadata.build());
      updatePlaybackState(manager.getPlayback());
    }

    /**
     * Updates the current track
     * @param track The new track
     */
    public void updateMetadata(ExoPlayback playback, TrackMetadata track, boolean isPlaying) {
        MediaMetadataCompat.Builder metadata = track.toMediaMetadata();
        prevMetadata = metadata;

        // 把封面 URI 也补齐到各字段，部分系统会直接按 URI 自己加载封面
        if (track.artwork != null) {
            String artworkUri = track.artwork.toString();
            metadata.putString(MediaMetadataCompat.METADATA_KEY_ART_URI, artworkUri);
            metadata.putString(MediaMetadataCompat.METADATA_KEY_ALBUM_ART_URI, artworkUri);
            metadata.putString(MediaMetadataCompat.METADATA_KEY_DISPLAY_ICON_URI, artworkUri);
        }

        RequestManager rm = Glide.with(service.getApplicationContext());
        if(artworkTarget != null) rm.clear(artworkTarget);

        if(track.artwork == null) {
            prevArtwork = null;
            prevArtResource = null;
            clearArtwork();
        } else if (track.artwork.equals(prevArtwork) && prevArtResource != null) {
            applyArtwork(metadata, prevArtResource);
        } else {
            final Uri targetArtwork = track.artwork;
            prevArtwork = targetArtwork;
            prevArtResource = null;
            MediaControlLogger.info(service, "开始加载封面：" + targetArtwork);

            // 部分封面 CDN 会拒绝没有浏览器 UA 的请求，这里显式带上，避免有些机型/网络拿不到封面
            Object artworkModel = targetArtwork;
            String scheme = targetArtwork.getScheme();
            if (scheme != null && (scheme.equalsIgnoreCase("http") || scheme.equalsIgnoreCase("https"))) {
                artworkModel = new GlideUrl(targetArtwork.toString(), new LazyHeaders.Builder()
                        .addHeader("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36")
                        .addHeader("Accept", "image/*,*/*;q=0.8")
                        .build());
            }

            artworkTarget = rm.asBitmap()
                .load(artworkModel)
                .apply(RequestOptions.timeoutOf(15000))
                .override(256, 256)
                .centerCrop()
                .addListener(new RequestListener<Bitmap>() {
                    @Override
                    public boolean onLoadFailed(@Nullable GlideException e, Object model, Target<Bitmap> target, boolean isFirstResource) {
                        MediaControlLogger.warn(service, "封面加载失败：" + targetArtwork
                                + (e == null ? "" : "，" + e.getMessage()));
                        return false;
                    }

                    @Override
                    public boolean onResourceReady(Bitmap resource, Object model, Target<Bitmap> target, DataSource dataSource, boolean isFirstResource) {
                        return false;
                    }
                })
                .into(new CustomTarget<Bitmap>() {
                    @Override
                    public void onResourceReady(@NonNull Bitmap resource, Transition<? super Bitmap> transition) {
                        // 快速切歌时旧请求的延迟回调不能覆盖新歌封面
                        if (!targetArtwork.equals(prevArtwork)) return;
                        prevArtResource = resource;

                        applyArtwork(metadata, resource);
                        MediaControlLogger.info(service, "封面已加载：" + resource.getWidth() + "x" + resource.getHeight()
                                + "，通知背景色=#" + Integer.toHexString(artworkColor));

                        // 重新同步 session + playbackState + 通知：部分机型（如荣耀）只在播放状态变化时刷新媒体卡片
                        updatePlayback(playback, isPlaying);
                        artworkTarget = null;
                    }

                    @Override
                    public void onLoadFailed(@Nullable Drawable errorDrawable) {
                        if (!targetArtwork.equals(prevArtwork)) return;
                        artworkTarget = null;
                        clearArtwork();
                        updateNotification();
                    }

                    @Override
                    public void onLoadCleared(@Nullable Drawable placeholder) { }
                });
        }

        builder.setContentTitle(track.title);
        builder.setContentText(track.artist);
        builder.setSubText(track.album);

        session.setMetadata(metadata.build());

        updatePlayback(isPlaying);
        updatePlaybackState(playback);
        updateNotification();
    }

    /**
     * Updates the playback state and notification buttons
     */
    @SuppressLint("RestrictedApi")
    public void updatePlayback(boolean playing) {
        List<Integer> compact = new ArrayList<>();
        builder.mActions.clear();

        // Adds the media buttons to the notification

        if (notificationOrder != null && !notificationOrder.isEmpty()) {
            // 按用户在设置里排的顺序逐个加按钮
            for (Integer item : notificationOrder) {
                if (item == null) continue;
                int id = item;
                if (id == PlaybackStateCompat.ACTION_PLAY || id == PlaybackStateCompat.ACTION_PAUSE) {
                    addAction(playing ? pauseAction : playAction, id, compact);
                } else {
                    addAction(actionForId(id, playing), id, compact);
                }
            }
        } else {
            addAction(previousAction, PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS, compact);
            addAction(rewindAction, PlaybackStateCompat.ACTION_REWIND, compact);

            if(playing) {
                addAction(pauseAction, PlaybackStateCompat.ACTION_PAUSE, compact);
            } else {
                addAction(playAction, PlaybackStateCompat.ACTION_PLAY, compact);
            }

            addAction(stopAction, PlaybackStateCompat.ACTION_STOP, compact);
            addAction(forwardAction, PlaybackStateCompat.ACTION_FAST_FORWARD, compact);
            addAction(nextAction, PlaybackStateCompat.ACTION_SKIP_TO_NEXT, compact);
        }

        // Prevent the media style from being used in older Huawei devices that don't support custom styles
        if(!Build.MANUFACTURER.toLowerCase().contains("huawei") || Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {

            MediaStyle style = new MediaStyle();

            if(playing) {
                style.setShowCancelButton(false);
            } else {
                // Shows the cancel button on pre-lollipop versions due to a bug
                style.setShowCancelButton(true);
                style.setCancelButtonIntent(MediaButtonReceiver.buildMediaButtonPendingIntent(service,
                        PlaybackStateCompat.ACTION_STOP));
            }

            // Links the media session
            style.setMediaSession(session.getSessionToken());

            // Updates the compact media buttons for the notification
            if (!compact.isEmpty()) {
                int[] compactIndexes = new int[compact.size()];

                for (int i = 0; i < compact.size(); i++) compactIndexes[i] = compact.get(i);

                style.setShowActionsInCompactView(compactIndexes);
            }

            builder.setStyle(style);

        }

        // updatePlaybackState(playback);
        // updateNotification();
    }

    @SuppressLint("RestrictedApi")
    public void updatePlayback(ExoPlayback playback, boolean playing) {
        if (prevMetadata != null) session.setMetadata(prevMetadata.build());
        updatePlayback(playing);
        updatePlaybackState(playback);
        updateNotification();
    }

    /**
     * Updates the playback state
     * @param playback The player
     */
    private void updatePlaybackState(ExoPlayback playback) {
        // Updates the media session state
        PlaybackStateCompat.Builder pb = new PlaybackStateCompat.Builder();
        pb.setActions(actions);
        pb.setState(playback.getState(), playback.getPosition(), playback.getRate());
        pb.setBufferedPosition(playback.getBufferedPosition());

        session.setPlaybackState(pb.build());
    }

    public void setActive(boolean active) {
        if (session.isActive() == active) return;
        this.session.setActive(active);

        updateNotification();
    }

    public void destroy() {
        service.stopForeground(true);

        session.setActive(false);
        session.release();
    }

    private void updateNotification() {
        // Log.d(Utils.LOG, "updateNotification");
        // Log.e(Utils.LOG, Log.getStackTraceString(new Throwable()));
        if(session.isActive()) {
            service.startForeground(1, builder.build());
        } else {
            service.stopForeground(true);
        }
    }

    private int getIcon(Bundle options, String propertyName, int defaultIcon) {
        if(!options.containsKey(propertyName)) return defaultIcon;

        Bundle bundle = options.getBundle(propertyName);
        if(bundle == null) return defaultIcon;

        ResourceDrawableIdHelper helper = ResourceDrawableIdHelper.getInstance();
        int icon = helper.getResourceDrawableId(service, bundle.getString("uri"));
        if(icon == 0) return defaultIcon;

        return icon;
    }

    private Action createAction(List<Integer> caps, long action, String title, int icon) {
        if(!caps.contains((int)action)) return null;

        return new Action(icon, title, MediaButtonReceiver.buildMediaButtonPendingIntent(service, action));
    }

    @SuppressLint("UnspecifiedImmutableFlag")
    private Action createCustomAction(String key, int requestCode, int icon, String title) {
        if(notificationCustom == null || !notificationCustom.contains(key)) return null;
        Intent intent = new Intent(service, MusicService.class);
        intent.setAction(MusicService.ACTION_NOTIFICATION_BUTTON);
        intent.putExtra("customAction", key);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pendingIntent = PendingIntent.getService(service, requestCode, intent, flags);
        return new Action(icon, title, pendingIntent);
    }

    private Action actionForId(int id, boolean playing) {
        if (id == ACTION_CUSTOM_LOVE) return loveAction;
        if (id == ACTION_CUSTOM_LYRIC) return lyricAction;
        if (id == ACTION_CUSTOM_LOCK_LYRIC) return lockLyricAction;
        if (id == PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS) return previousAction;
        if (id == PlaybackStateCompat.ACTION_REWIND) return rewindAction;
        if (id == PlaybackStateCompat.ACTION_STOP) return stopAction;
        if (id == PlaybackStateCompat.ACTION_FAST_FORWARD) return forwardAction;
        if (id == PlaybackStateCompat.ACTION_SKIP_TO_NEXT) return nextAction;
        return null;
    }

    @SuppressLint("RestrictedApi")
    private void addAction(Action action, long id, List<Integer> compact) {
        if(action == null) return;

        if((compactActions & id) != 0) compact.add(builder.mActions.size());
        builder.mActions.add(action);
    }

}
