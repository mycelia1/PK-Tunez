package com.pktunez.mobile

import android.app.ActivityManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

/**
 * Keeps the process in the foreground while a download or its report upload runs.
 * Android 14 and later require the dataSync type. A partial wake lock keeps the CPU on
 * when the screen is off, so the download thread can still use the network.
 */
class PkDownloadService : Service() {
  private var wakeLock: PowerManager.WakeLock? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    // startForegroundService must reach startForeground even when the next action is stop.
    promoteToForeground()
    if (intent?.action == ACTION_STOP) {
      finish()
      return START_NOT_STICKY
    }
    holdWakeLock()
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    releaseWakeLock()
    super.onDestroy()
  }

  override fun onTimeout(startId: Int, fgsType: Int) {
    DownloadWork.reset()
    finish()
  }

  private fun promoteToForeground() {
    val notification = notification()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
  }

  private fun finish() {
    releaseWakeLock()
    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  private fun holdWakeLock() {
    if (wakeLock?.isHeld == true) return
    val manager = getSystemService(POWER_SERVICE) as PowerManager
    wakeLock = manager.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "pktunez:download").apply {
      setReferenceCounted(false)
      acquire(WAKE_LIMIT_MS)
    }
  }

  private fun releaseWakeLock() {
    val lock = wakeLock
    wakeLock = null
    if (lock?.isHeld == true) lock.release()
  }

  private fun notification(): Notification {
    val manager = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        CHANNEL_ID,
        getString(R.string.download_channel),
        NotificationManager.IMPORTANCE_LOW
      )
      channel.setShowBadge(false)
      manager.createNotificationChannel(channel)
    }
    val builder = NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.stat_sys_download)
      .setContentTitle(getString(R.string.download_title))
      .setContentText(getString(R.string.download_text))
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setCategory(NotificationCompat.CATEGORY_PROGRESS)
    val launch = packageManager.getLaunchIntentForPackage(packageName)
    if (launch != null) {
      val pending = PendingIntent.getActivity(
        this,
        0,
        launch,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      builder.setContentIntent(pending)
    }
    return builder.build()
  }

  companion object {
    const val ACTION_START = "com.pktunez.mobile.DOWNLOAD_START"
    const val ACTION_STOP = "com.pktunez.mobile.DOWNLOAD_STOP"
    private const val CHANNEL_ID = "pk_download"
    private const val NOTIFICATION_ID = 4101
    private const val WAKE_LIMIT_MS = 10L * 60L * 60L * 1000L

    fun start(context: Context) {
      val intent = Intent(context, PkDownloadService::class.java).setAction(ACTION_START)
      ContextCompat.startForegroundService(context, intent)
    }

    fun stop(context: Context) {
      val intent = Intent(context, PkDownloadService::class.java).setAction(ACTION_STOP)
      ContextCompat.startForegroundService(context, intent)
    }
  }
}

/** Nested begin and end calls share one service. The service stops at the last end. */
internal object DownloadWork {
  private val gate = Any()
  private var count = 0

  fun begin(context: Context): Boolean {
    synchronized(gate) {
      count += 1
      if (count != 1) return true
      return try {
        PkDownloadService.start(context)
        true
      } catch (_: Exception) {
        count -= 1
        false
      }
    }
  }

  fun end(context: Context) {
    synchronized(gate) {
      if (count == 0) return
      count -= 1
      if (count == 0) PkDownloadService.stop(context)
    }
  }

  fun reset() {
    synchronized(gate) {
      count = 0
    }
  }
}

/** One local notice after a download finishes. A different id keeps the progress notice intact. */
internal object ReadyNotice {
  private const val CHANNEL_ID = "pk_ready"
  const val NOTIFICATION_ID = 4102

  fun show(context: Context, title: String, body: String): Boolean {
    if (appIsOpen()) return true
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        CHANNEL_ID,
        context.getString(R.string.ready_channel),
        NotificationManager.IMPORTANCE_DEFAULT
      )
      manager.createNotificationChannel(channel)
    }
    val builder = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.stat_sys_download_done)
      .setContentTitle(title)
      .setContentText(body)
      .setAutoCancel(true)
      .setCategory(NotificationCompat.CATEGORY_STATUS)
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
    if (launch != null) {
      val pending = PendingIntent.getActivity(
        context,
        1,
        launch,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      builder.setContentIntent(pending)
    }
    return try {
      manager.notify(NOTIFICATION_ID, builder.build())
      true
    } catch (_: SecurityException) {
      false
    }
  }

  private fun appIsOpen(): Boolean {
    val info = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(info)
    return info.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
  }
}
