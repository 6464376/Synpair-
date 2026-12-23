package com.synpair.music.video;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Matrix;
import android.net.Uri;
import android.util.Log;
import android.view.TextureView;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.File;

import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.VideoSize;
import androidx.media3.exoplayer.ExoPlayer;

/**
 * 全屏歌词 / 全局主题「背景视频」原生 View：
 * 用 media3-ExoPlayer 循环、静音、无控件播放一段本地或网络视频，铺满父容器，
 * 再叠加一层可调透明度的暗色蒙版，保证歌词清晰可读。
 *
 * JS 侧通过 requireNativeComponent("SynpairVideoBackground") 使用，
 * 属性：src（视频地址，支持 file:// / content:// / http(s)://）、dim（蒙版透明度 0~1）、
 * playing（是否播放，多页面栈下仅顶层页面为 true）。
 * 本 View 不拦截任何触摸事件（pointerEvents=none），视频只作视觉背景。
 *
 * 关于「被压扁」：TextureView 默认会把视频纹理直接拉伸铺满整个 Surface，
 * 所以横屏视频放进竖屏容器时画面会被拉变形。之前靠 AspectRatioFrameLayout /
 * PlayerView 的 resize_mode=zoom 都无效（它们作用于视图尺寸，而 TextureView
 * 的纹理映射始终是拉伸的）。
 * 正确做法是给 TextureView 设一个缩放矩阵，把「拉伸」这一步在纹理映射层补回来：
 * 让 内容宽高比 == 视频原始宽高比，超出的部分自然被父容器裁掉，即 cover 效果。
 */
public class VideoBackgroundView extends FrameLayout {

  private static final String TAG = "SynpairVideo";

  private ExoPlayer player;
  private TextureView textureView;
  private ViewGroup dimLayer;

  private String src = "";
  private float dim = 0.35f;
  private boolean playing = true;

  private int videoW = 0;
  private int videoH = 0;
  private int rotDeg = 0;

  private final Player.Listener playerListener = new Player.Listener() {
    @Override
    public void onVideoSizeChanged(VideoSize videoSize) {
      videoW = videoSize.width;
      videoH = videoSize.height;
      rotDeg = videoSize.unappliedRotationDegrees;
      applyCoverTransform();
    }

    @Override
    public void onIsPlayingChanged(boolean isPlaying) {
      Log.d(TAG, "onIsPlayingChanged playing=" + isPlaying + " src=" + src);
    }

    @Override
    public void onPlayerError(PlaybackException error) {
      Log.e(TAG, "onPlayerError code=" + error.getErrorCodeName() + " msg=" + error.getMessage()
        + " src=" + src, error);
      toast("视频加载失败 " + error.getErrorCodeName());
      // 加载失败时去掉黑底、隐藏蒙版，露出 JS 侧主题背景，避免黑屏
      setBackgroundColor(Color.TRANSPARENT);
      if (dimLayer != null) dimLayer.setVisibility(GONE);
    }
  };

  public VideoBackgroundView(Context context) {
    super(context);
    // 透明底：视频首帧/换源瞬间还没画面时，露出 JS 侧的主题背景，
    // 而不是一块黑/白（之前黑底会造成整块闪一下）
    setBackgroundColor(Color.TRANSPARENT);

    // 视频层：TextureView 而不是 SurfaceView，全屏歌词横屏整体旋转 90° 时才会跟着转
    textureView = new TextureView(context);
    addView(textureView, new LayoutParams(
      ViewGroup.LayoutParams.MATCH_PARENT,
      ViewGroup.LayoutParams.MATCH_PARENT
    ));

    // 暗色蒙版：盖在视频之上，保证歌词可读
    dimLayer = new FrameLayout(context);
    dimLayer.setBackgroundColor(Color.argb((int) (dim * 255), 0, 0, 0));
    dimLayer.setClickable(false);
    dimLayer.setFocusable(false);
    addView(dimLayer, new LayoutParams(
      ViewGroup.LayoutParams.MATCH_PARENT,
      ViewGroup.LayoutParams.MATCH_PARENT
    ));
  }

  @Override
  protected void onAttachedToWindow() {
    super.onAttachedToWindow();
    if (src != null && !src.isEmpty()) {
      ensurePlayer();
      startIfNeeded();
    }
  }

  @Override
  protected void onDetachedFromWindow() {
    super.onDetachedFromWindow();
    // 离开窗口只释放播放器，不要在这里 removeView 掉自己的子 View：
    // React Native 会按自己的记录管理这个 View 容器的子节点，若我们在
    // detach/attach 时偷偷增删子 View，原生侧就可能报
    // 「remove view index above child count」或 measure 时断言失败直接崩溃。
    releasePlayer();
  }

  @Override
  protected void onSizeChanged(int w, int h, int oldw, int oldh) {
    super.onSizeChanged(w, h, oldw, oldh);
    // 容器尺寸变化（横竖屏、Modal 变化）时重算一次裁切矩阵
    applyCoverTransform();
  }

  /** 供 ViewManager 设置视频地址（本地路径 / content uri / 网络链接） */
  public void setSrc(String value) {
    src = value == null ? "" : value.trim();
    Log.d(TAG, "setSrc src=" + src + " attached=" + isAttachedToWindow());
    if (src.isEmpty()) {
      releasePlayer();
      textureView.setVisibility(INVISIBLE);
      return;
    }
    textureView.setVisibility(VISIBLE);
    if (player == null) {
      if (isAttachedToWindow()) {
        ensurePlayer();
      }
      // 未挂载时先存着，onAttachedToWindow 里再初始化
      return;
    }
    // 换源：停掉旧的，设置新 MediaItem 再播放
    player.stop();
    player.clearMediaItems();
    try {
      player.setMediaItem(MediaItem.fromUri(buildUri(src)));
    } catch (Exception ignored) {
      return;
    }
    player.prepare();
    player.setPlayWhenReady(playing);
  }

  /** 供 ViewManager 控制播放/暂停（多页面栈下只让顶层页面播放，避免多个 ExoPlayer 同时解码） */
  public void setPlaying(boolean value) {
    playing = value;
    if (player != null) {
      player.setPlayWhenReady(value);
    }
  }

  /**
   * 把视频地址转成可被 ExoPlayer 正确识别的 Uri。
   * openVideoGallery 返回的是私有目录绝对路径（形如 /data/user/0/.../x.mp4），
   * 直接 Uri.parse 会得到无 scheme 的 Uri，ExoPlayer 的 DefaultDataSource 无法识别（白屏）。
   * 这里对以 / 开头的本地路径用 Uri.fromFile 生成 file://，其余（content/http 等）原样解析。
   */
  private static Uri buildUri(String value) {
    if (value.startsWith("/")) {
      return Uri.fromFile(new File(value));
    }
    return Uri.parse(value);
  }

  private void toast(String msg) {
    try {
      Toast.makeText(getContext(), "[SynpairVideo] " + msg, Toast.LENGTH_LONG).show();
    } catch (Throwable ignored) {
    }
  }

  /** 供 ViewManager 设置蒙版透明度（0~1） */
  public void setDim(float value) {
    dim = Math.max(0f, Math.min(1f, value));
    if (dimLayer != null) {
      dimLayer.setBackgroundColor(Color.argb((int) (dim * 255), 0, 0, 0));
    }
  }

  /**
   * 给 TextureView 设 cover 缩放矩阵。
   *
   * TextureView 默认把纹理拉伸铺满整个视图，所以内容宽高比 = 容器宽高比。
   * 要让内容回到视频原始宽高比：sx / sy = 视频宽高比 / 容器宽高比。
   * 取其中一个方向为 1、另一个方向放大，内容就会溢出容器，溢出的部分被裁掉（cover）。
   */
  private void applyCoverTransform() {
    if (textureView == null) return;
    int cw = getWidth();
    int ch = getHeight();
    int vw = videoW;
    int vh = videoH;
    if (rotDeg == 90 || rotDeg == 270) {
      int tmp = vw;
      vw = vh;
      vh = tmp;
    }
    if (cw <= 0 || ch <= 0 || vw <= 0 || vh <= 0) return;

    float videoAspect = (float) vw / (float) vh;
    float containerAspect = (float) cw / (float) ch;
    Matrix matrix = new Matrix();
    if (videoAspect > containerAspect) {
      // 视频比容器更宽：横向已被拉伸，按比例再横向放大 → 左右裁切
      matrix.setScale(videoAspect / containerAspect, 1f, cw / 2f, ch / 2f);
    } else {
      // 视频比容器更高：纵向已被拉伸，按比例再纵向放大 → 上下裁切
      matrix.setScale(1f, containerAspect / videoAspect, cw / 2f, ch / 2f);
    }
    textureView.setTransform(matrix);
  }

  private void ensurePlayer() {
    if (player != null) return;
    try {
      player = new ExoPlayer.Builder(getContext()).build();
    } catch (Throwable t) {
      // media3 初始化失败（极端机型）时静默降级：只留黑底 + 蒙版
      return;
    }
    player.setRepeatMode(Player.REPEAT_MODE_ONE);
    player.setVolume(0f); // 静音循环，只作视觉背景
    player.setPlayWhenReady(playing);
    player.addListener(playerListener);
    player.setVideoTextureView(textureView);
  }

  private void startIfNeeded() {
    if (player == null || src == null || src.isEmpty()) return;
    if (player.getMediaItemCount() == 0) {
      try {
        player.setMediaItem(MediaItem.fromUri(buildUri(src)));
      } catch (Exception ignored) {
        return;
      }
      player.prepare();
    }
    player.setPlayWhenReady(playing);
  }

  private void releasePlayer() {
    if (player != null) {
      player.removeListener(playerListener);
      player.clearVideoTextureView(textureView);
      player.stop();
      player.release();
      player = null;
    }
  }
}
