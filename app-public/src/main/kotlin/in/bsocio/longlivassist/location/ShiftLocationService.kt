package `in`.bsocio.longlivassist.location

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.IBinder
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import `in`.bsocio.longlivassist.MainActivity
import `in`.bsocio.longlivassist.R
import java.time.Instant

class ShiftLocationService : Service(), LocationListener {
    private lateinit var locationManager: LocationManager

    override fun onCreate() {
        super.onCreate()
        locationManager = getSystemService(LocationManager::class.java)
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopShiftTracking()
            return START_NOT_STICKY
        }

        startForeground(NOTIFICATION_ID, buildNotification(getString(R.string.tracking_notification_text)))
        beginVisibleUpdates()
        return START_NOT_STICKY
    }

    private fun beginVisibleUpdates() {
        val coarseGranted = ActivityCompat.checkSelfPermission(
            this,
            Manifest.permission.ACCESS_COARSE_LOCATION,
        ) == PackageManager.PERMISSION_GRANTED
        val fineGranted = ActivityCompat.checkSelfPermission(
            this,
            Manifest.permission.ACCESS_FINE_LOCATION,
        ) == PackageManager.PERMISSION_GRANTED

        if (!coarseGranted && !fineGranted) {
            stopShiftTracking()
            return
        }

        val provider = when {
            fineGranted && locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER) ->
                LocationManager.GPS_PROVIDER
            locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER) ->
                LocationManager.NETWORK_PROVIDER
            else -> null
        }

        if (provider == null) {
            updateNotification("Shift active • location currently unavailable")
            return
        }

        locationManager.requestLocationUpdates(
            provider,
            UPDATE_INTERVAL_MS,
            MIN_DISTANCE_METRES,
            this,
        )
    }

    override fun onLocationChanged(location: Location) {
        val accuracy = location.accuracy.toInt().coerceAtLeast(0)
        updateNotification("Shift active • update received • accuracy about ${accuracy} m")
        // The demonstration intentionally does not persist or transmit coordinates.
        // Production builds must send only to an authenticated, ownership-checked endpoint.
    }

    override fun onProviderDisabled(provider: String) {
        updateNotification("Shift active • location unavailable")
    }

    override fun onProviderEnabled(provider: String) = Unit

    @Deprecated("Deprecated in the platform but retained for API 26 compatibility")
    override fun onStatusChanged(provider: String?, status: Int, extras: android.os.Bundle?) = Unit

    override fun onDestroy() {
        if (::locationManager.isInitialized) locationManager.removeUpdates(this)
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun stopShiftTracking() {
        if (::locationManager.isInitialized) locationManager.removeUpdates(this)
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun createNotificationChannel() {
        val channel = NotificationChannel(
            CHANNEL_ID,
            getString(R.string.tracking_channel_name),
            NotificationManager.IMPORTANCE_LOW,
        ).apply {
            description = "Visible notice while a provider has deliberately started a LongLiv shift."
            setShowBadge(false)
        }
        getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
    }

    private fun buildNotification(message: String) = NotificationCompat.Builder(this, CHANNEL_ID)
        .setSmallIcon(R.drawable.ic_launcher_longliv)
        .setContentTitle(getString(R.string.tracking_notification_title))
        .setContentText(message)
        .setStyle(NotificationCompat.BigTextStyle().bigText(message))
        .setContentIntent(openAppIntent())
        .addAction(0, "End shift", stopServiceIntent())
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setCategory(NotificationCompat.CATEGORY_SERVICE)
        .setWhen(Instant.now().toEpochMilli())
        .build()

    private fun updateNotification(message: String) {
        if (ActivityCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED || android.os.Build.VERSION.SDK_INT < 33
        ) {
            NotificationManagerCompat.from(this).notify(NOTIFICATION_ID, buildNotification(message))
        }
    }

    private fun openAppIntent(): PendingIntent {
        val intent = Intent(this, MainActivity::class.java)
        return PendingIntent.getActivity(
            this,
            10,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    private fun stopServiceIntent(): PendingIntent {
        val intent = Intent(this, ShiftLocationService::class.java).setAction(ACTION_STOP)
        return PendingIntent.getService(
            this,
            11,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    companion object {
        const val ACTION_START = "in.bsocio.longlivassist.action.START_SHIFT"
        const val ACTION_STOP = "in.bsocio.longlivassist.action.STOP_SHIFT"
        private const val CHANNEL_ID = "longliv_shift_location"
        private const val NOTIFICATION_ID = 4040
        private const val UPDATE_INTERVAL_MS = 60_000L
        private const val MIN_DISTANCE_METRES = 50f
    }
}
