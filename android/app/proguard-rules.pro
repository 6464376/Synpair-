# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Add any project specific keep options here:

-keep class com.reactnativenavigation.views.element.animators.** { *; }
# -keepclassmembers class com.reactnativenavigation.views.element.animators.** { *; }


-keep class org.jaudiotagger.tag.** { *; }


-keep public class com.dylanvann.fastimage.* {*;}
-keep public class com.dylanvann.fastimage.** {*;}
-keep public class * implements com.bumptech.glide.module.GlideModule
-keep public class * extends com.bumptech.glide.module.AppGlideModule
-keep public enum com.bumptech.glide.load.ImageHeaderParser$** {
  **[] $VALUES;
  public *;
}

# 桌面小组件：AppWidgetProvider 的回调是系统反射调用的，R8 混淆后类名/方法名被改
# 会导致桌面「无法添加组件」或组件添加后空白。这里整体保留 widget 包。
-keep class com.tunewithu.music.widget.** { *; }

# 小组件的 RemoteViews 通过反射调用 setXxx 方法，保留其引用的自定义 View 与资源。
-keepclassmembers class com.tunewithu.music.widget.NowPlayingWidgetProvider {
  public *;
}
