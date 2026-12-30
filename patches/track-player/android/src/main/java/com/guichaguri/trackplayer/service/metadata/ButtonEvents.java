package com.guichaguri.trackplayer.service.metadata;

import android.annotation.SuppressLint;
import android.content.Intent;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.KeyEvent;
import android.support.v4.media.RatingCompat;
import android.support.v4.media.session.MediaSessionCompat;

import androidx.media3.common.util.UnstableApi;

import com.guichaguri.trackplayer.module.MusicEvents;
import com.guichaguri.trackplayer.service.MediaControlLogger;
import com.guichaguri.trackplayer.service.MusicManager;
import com.guichaguri.trackplayer.service.MusicService;
import com.guichaguri.trackplayer.service.Utils;
import com.guichaguri.trackplayer.service.models.Track;
import com.guichaguri.trackplayer.service.player.ExoPlayback;
import java.util.List;

/**
 * @author Guichaguri
 */
@UnstableApi
public class ButtonEvents extends MediaSessionCompat.Callback {

    private final MusicService service;
    private final MusicManager manager;

    public ButtonEvents(MusicService service, MusicManager manager) {
        this.service = service;
        this.manager = manager;
    }

    @Override
    public boolean onMediaButtonEvent(Intent mediaButtonEvent) {
        KeyEvent keyEvent = mediaButtonEvent.getParcelableExtra(Intent.EXTRA_KEY_EVENT);
        if (keyEvent != null && keyEvent.getAction() == KeyEvent.ACTION_DOWN) {
            MediaControlLogger.info(service, "收到系统按键 keyCode=" + keyEvent.getKeyCode()
                    + "，repeat=" + keyEvent.getRepeatCount());
        }
        boolean handled = super.onMediaButtonEvent(mediaButtonEvent);
        // 已知媒体键（播放/暂停/切歌等）在部分 ROM 上 ACTION_UP 或重复事件会被基类返回 false，
        // 但对应命令已经执行过；这里只对「真正的未知按键」记一次 WARN，避免刷屏日志。
        if (!handled && keyEvent != null && keyEvent.getAction() == KeyEvent.ACTION_DOWN
                && !isKnownMediaKey(keyEvent.getKeyCode())) {
            MediaControlLogger.warn(service, "未识别的媒体按键 keyCode=" + keyEvent.getKeyCode()
                    + "，action=" + keyEvent.getAction());
        }
        return handled;
    }

    private static boolean isKnownMediaKey(int keyCode) {
        return keyCode == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE
                || keyCode == KeyEvent.KEYCODE_MEDIA_PLAY
                || keyCode == KeyEvent.KEYCODE_MEDIA_PAUSE
                || keyCode == KeyEvent.KEYCODE_MEDIA_STOP
                || keyCode == KeyEvent.KEYCODE_MEDIA_NEXT
                || keyCode == KeyEvent.KEYCODE_MEDIA_PREVIOUS
                || keyCode == KeyEvent.KEYCODE_MEDIA_FAST_FORWARD
                || keyCode == KeyEvent.KEYCODE_MEDIA_REWIND
                || keyCode == KeyEvent.KEYCODE_HEADSETHOOK;
    }

    @Override
    public void onPlay() {
        MediaControlLogger.info(service, "收到播放命令，转交 JS 检查歌曲和播放链接");
        service.emit(MusicEvents.BUTTON_PLAY, null);
    }

    @Override
    public void onPause() {
        MediaControlLogger.info(service, "收到暂停命令");
        ExoPlayback playback = manager.getPlayback();
        if (playback == null) {
            MediaControlLogger.error(service, "暂停失败：原生播放器不存在");
        } else {
            try {
                // 暂停不依赖 JS 存活。原先只发 remote-pause，退出前台后 JS 事件丢失时，
                // 用户看到的就是「按了没反应」；通知栏状态和实际播放也可能因此错位。
                playback.pause();
                MediaControlLogger.info(service, "原生暂停已执行，state=" + playback.getState());
            } catch (RuntimeException error) {
                MediaControlLogger.error(service, "原生暂停异常：" + error);
            }
        }
        // 保留原事件，让 App 内播放状态、歌词和自定义逻辑继续同步；重复 pause 是幂等的。
        service.emit(MusicEvents.BUTTON_PAUSE, null);
    }

    @Override
    public void onStop() {
        MediaControlLogger.info(service, "收到停止命令");
        service.emit(MusicEvents.BUTTON_STOP, null);
    }


    @Override
    public void onPlayFromMediaId(String mediaId, Bundle extras) {
        Bundle bundle = new Bundle();
        bundle.putString("id", mediaId);
        service.emit(MusicEvents.BUTTON_PLAY_FROM_ID, bundle);
    }

    @SuppressLint("InlinedApi")
    @Override
    public void onPlayFromSearch(String query, Bundle extras) {
        Bundle bundle = new Bundle();
        bundle.putString("query", query);

        if(extras.containsKey(MediaStore.EXTRA_MEDIA_FOCUS)) {
            String focus = extras.getString(MediaStore.EXTRA_MEDIA_FOCUS);

            if(MediaStore.Audio.Artists.ENTRY_CONTENT_TYPE.equals(focus)) {
                focus = "artist";
            } else if(MediaStore.Audio.Albums.ENTRY_CONTENT_TYPE.equals(focus)) {
                focus = "album";
            } else if(MediaStore.Audio.Playlists.ENTRY_CONTENT_TYPE.equals(focus)) {
                focus = "playlist";
            } else if(MediaStore.Audio.Genres.ENTRY_CONTENT_TYPE.equals(focus)) {
                focus = "genre";
            } else if(MediaStore.Audio.Media.ENTRY_CONTENT_TYPE.equals(focus)) {
                focus = "title";
            }

            bundle.putString("focus", focus);
        }

        if(extras.containsKey(MediaStore.EXTRA_MEDIA_TITLE))
            bundle.putString("title", extras.getString(MediaStore.EXTRA_MEDIA_TITLE));
        if(extras.containsKey(MediaStore.EXTRA_MEDIA_ARTIST))
            bundle.putString("artist", extras.getString(MediaStore.EXTRA_MEDIA_ARTIST));
        if(extras.containsKey(MediaStore.EXTRA_MEDIA_ALBUM))
            bundle.putString("album", extras.getString(MediaStore.EXTRA_MEDIA_ALBUM));
        if(extras.containsKey(MediaStore.EXTRA_MEDIA_GENRE))
            bundle.putString("genre", extras.getString(MediaStore.EXTRA_MEDIA_GENRE));
        if(extras.containsKey(MediaStore.EXTRA_MEDIA_PLAYLIST))
            bundle.putString("playlist", extras.getString(MediaStore.EXTRA_MEDIA_PLAYLIST));

        service.emit(MusicEvents.BUTTON_PLAY_FROM_SEARCH, bundle);
    }

    @Override
    public void onSkipToQueueItem(long id) {
        List<Track> tracks = manager.getPlayback().getQueue();

        for(int i = 0; i < tracks.size(); i++) {
            if(tracks.get(i).queueId != id) continue;

            Bundle bundle = new Bundle();
            bundle.putInt("index", i);
            service.emit(MusicEvents.BUTTON_SKIP, bundle);
            break;
        }
    }

    @Override
    public void onSkipToPrevious() {
        MediaControlLogger.info(service, "收到上一首命令");
        service.emit(MusicEvents.BUTTON_SKIP_PREVIOUS, null);
    }

    @Override
    public void onSkipToNext() {
        MediaControlLogger.info(service, "收到下一首命令");
        service.emit(MusicEvents.BUTTON_SKIP_NEXT, null);
    }

    @Override
    public void onRewind() {
        Bundle bundle = new Bundle();
        bundle.putInt("interval", manager.getMetadata().getBackwardJumpInterval());
        service.emit(MusicEvents.BUTTON_JUMP_BACKWARD, bundle);
    }

    @Override
    public void onFastForward() {
        Bundle bundle = new Bundle();
        bundle.putInt("interval", manager.getMetadata().getForwardJumpInterval());
        service.emit(MusicEvents.BUTTON_JUMP_FORWARD, bundle);
    }

    @Override
    public void onSeekTo(long pos) {
        Bundle bundle = new Bundle();
        bundle.putDouble("position", Utils.toSeconds(pos));
        service.emit(MusicEvents.BUTTON_SEEK_TO, bundle);
    }

    @Override
    public void onCustomAction(String action, Bundle extras) {
        Bundle bundle = new Bundle();
        bundle.putString("action", extras != null ? extras.getString("customAction", action) : action);
        service.emit("remote-custom-action", bundle);
    }

    @Override
    public void onSetRating(RatingCompat rating) {
        Bundle bundle = new Bundle();
        Utils.setRating(bundle, "rating", rating);
        service.emit(MusicEvents.BUTTON_SET_RATING, bundle);
    }
}
