package com.synpair.music.video;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.facebook.react.uimanager.SimpleViewManager;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.uimanager.annotations.ReactProp;

/**
 * 全屏歌词背景视频的 ViewManager。
 * JS 侧：requireNativeComponent("SynpairVideoBackground")。
 */
public class VideoBackgroundManager extends SimpleViewManager<VideoBackgroundView> {

  public static final String REACT_CLASS = "SynpairVideoBackground";

  @NonNull
  @Override
  public String getName() {
    return REACT_CLASS;
  }

  @NonNull
  @Override
  protected VideoBackgroundView createViewInstance(@NonNull ThemedReactContext reactContext) {
    return new VideoBackgroundView(reactContext);
  }

  @ReactProp(name = "src")
  public void setSrc(VideoBackgroundView view, @Nullable String src) {
    view.setSrc(src);
  }

  @ReactProp(name = "dim", defaultFloat = 0.35f)
  public void setDim(VideoBackgroundView view, float dim) {
    view.setDim(dim);
  }

  @ReactProp(name = "playing", defaultBoolean = true)
  public void setPlaying(VideoBackgroundView view, boolean playing) {
    view.setPlaying(playing);
  }
}
