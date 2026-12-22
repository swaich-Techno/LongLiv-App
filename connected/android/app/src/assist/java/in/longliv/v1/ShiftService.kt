package `in`.longliv.v1

import android.Manifest
import android.annotation.SuppressLint
import android.app.*
import android.content.*
import android.content.pm.PackageManager
import android.location.*
import android.os.*
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.*
import org.json.JSONObject

fun stopSharing(ctx:Context){
    ctx.getSharedPreferences("shift",Context.MODE_PRIVATE).edit().remove("live").apply()
    ctx.stopService(Intent(ctx,ShiftService::class.java))}
private fun permitted(ctx:Context)=ctx.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED &&
    ctx.getSystemService(NotificationManager::class.java).areNotificationsEnabled() &&
    ctx.getSystemService(LocationManager::class.java).isLocationEnabled

@Composable fun ShiftControls(vm:Model,profile:JSONObject){
    val ctx=LocalContext.current
    val permission=rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()){
        if(permitted(ctx)){
            vm.call("shift",json("value" to "consent","shareAssignedClient" to "yes")){result->
                val shift=result.rows("providers").first().getString("shift")
                runCatching{ctx.startForegroundService(Intent(ctx,ShiftService::class.java).putExtra("shift",shift))}
                    .onFailure{vm.note="Tracking unavailable. End shift and retry."}
            }
        }else vm.note="Enable precise location, GPS and notifications or choose a shift without GPS."
    }
    if(profile.optBoolean("tracking") && ctx.getSharedPreferences("shift",Context.MODE_PRIVATE).getString("live",null)!=profile.optString("shift")){
        Copy("Tracking stopped. End the shift or start again with consent.")
    }
    if(profile.isNull("shift")){
        Action(vm.t("Start without location","ਬਿਨਾਂ ਟਿਕਾਣੇ ਸ਼ੁਰੂ ਕਰੋ")){vm.call("shift")}
        Copy(vm.t("Optional GPS shares your location with operations during your shift and with the assigned client during service. Sharing continues with the screen closed. Stop from the notification or end your shift. Sharing stops at completion or after 12 hours.",
            "ਇਜਾਜ਼ਤ ਨਾਲ ਟਿਕਾਣਾ ਸ਼ਿਫ਼ਟ ਦੌਰਾਨ ਪ੍ਰਬੰਧਕਾਂ ਅਤੇ ਕੰਮ ਦੌਰਾਨ ਸੰਬੰਧਿਤ ਗਾਹਕ ਨਾਲ ਸਾਂਝਾ ਹੁੰਦਾ ਹੈ। ਸਕਰੀਨ ਬੰਦ ਹੋਣ ਤੇ ਵੀ ਜਾਰੀ ਰਹਿੰਦਾ ਹੈ। ਸੂਚਨਾ ਤੋਂ ਰੋਕੋ ਜਾਂ ਸ਼ਿਫ਼ਟ ਖਤਮ ਕਰੋ। ਵੱਧ ਤੋਂ ਵੱਧ 12 ਘੰਟੇ।"))
        Action(vm.t("I consent · start with GPS","ਸਹਿਮਤ ਹਾਂ · ਟਿਕਾਣਾ ਸਾਂਝਾ ਕਰੋ"),true){
            permission.launch(buildList{
                add(Manifest.permission.ACCESS_COARSE_LOCATION);add(Manifest.permission.ACCESS_FINE_LOCATION)
                if(Build.VERSION.SDK_INT>=33)add(Manifest.permission.POST_NOTIFICATIONS)
            }.toTypedArray())
        }
    }else{
        Action(vm.t("Withdraw consent and end shift","ਸਹਿਮਤੀ ਵਾਪਸ ਲੈ ਕੇ ਸ਼ਿਫ਼ਟ ਖਤਮ ਕਰੋ")){vm.call("offline")}
        Choices(listOf("Available","Assigned","Travelling","Arrived","On break"),profile.optString("state")){vm.call("state",json("value" to it))}
    }
}

class ShiftService:Service(),LocationListener{
    private val scope=CoroutineScope(SupervisorJob()+Dispatchers.Main)
    private lateinit var gps:LocationManager
    private var shift=""
    private var closing=false
    private val started=SystemClock.elapsedRealtimeNanos()
    private val channel="longliv_shift"
    override fun onBind(intent:Intent?)=null
    @SuppressLint("MissingPermission")
    override fun onStartCommand(intent:Intent?,flags:Int,startId:Int):Int{
        gps=getSystemService(LocationManager::class.java)
        if(intent?.action=="stop"){end();return START_NOT_STICKY}
        shift=intent?.getStringExtra("shift").orEmpty()
        if(shift.isEmpty()||!permitted(this)){end();return START_NOT_STICKY}
        Punjabi.load(this)
        fun label(s:String)=if(getSharedPreferences("language",MODE_PRIVATE).getBoolean("pa",false)) Punjabi.show(s) else s
        val nm=getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(channel,label("Shift location"),NotificationManager.IMPORTANCE_DEFAULT))
        val stop=PendingIntent.getService(this,1,Intent(this,ShiftService::class.java).setAction("stop"),PendingIntent.FLAG_IMMUTABLE)
        val notice=Notification.Builder(this,channel).setContentTitle(label("LongLiv · Location sharing active"))
            .setContentText(label("On duty · Tap to stop and end shift")).setContentIntent(stop)
            .setSmallIcon(android.R.drawable.ic_menu_mylocation).setOngoing(true).build()
        runCatching{
            startForeground(71,notice)
            check(nm.getNotificationChannel(channel).importance!=NotificationManager.IMPORTANCE_NONE)
            gps.requestLocationUpdates(LocationManager.GPS_PROVIDER,30000L,0f,this)
            getSharedPreferences("shift",MODE_PRIVATE).edit().putString("live",shift).apply()
        }.onFailure{end();return START_NOT_STICKY}
        scope.launch{
            while(isActive&&!closing){
                val token=Session(this@ShiftService).token()
                if(token.isEmpty()||!permitted(this@ShiftService)||nm.getNotificationChannel(channel).importance==NotificationManager.IMPORTANCE_NONE){end();break}
                val active=runCatching{send("read",json(),token).rows("providers").first()}.getOrNull()
                if(active==null){end();break}
                if(active.optString("shift")!=shift||!active.optBoolean("tracking")){stopSelf();break}
                delay(15000)
            }
        }
        return START_NOT_STICKY
    }
    override fun onLocationChanged(location:Location){
        if(closing||!permitted(this)||SystemClock.elapsedRealtimeNanos()-started>=43200000000000L){end();return}
        if(location.elapsedRealtimeNanos<started||location.isFromMockProvider||!location.hasAccuracy())return
        scope.launch{
            val payload=json("id" to shift,"lat" to location.latitude,"lon" to location.longitude,"accuracy" to location.accuracy)
            runCatching{send("location",payload,Session(this@ShiftService).token())}.onFailure{end()}
        }
    }
    override fun onProviderDisabled(provider:String){end()}
    private fun end(){
        if(closing)return
        getSharedPreferences("shift",MODE_PRIVATE).edit().remove("live").apply()
        closing=true
        runCatching{gps.removeUpdates(this)}
        scope.launch{
            val jwt=Session(this@ShiftService).token()
            if(jwt.isNotBlank())runCatching{
                if(send("read",json(),jwt).rows("providers").firstOrNull()?.optString("shift")==shift)
                    send("offline",json(),jwt)
            }
            stopSelf()
        }
    }
    override fun onDestroy(){
        getSharedPreferences("shift",MODE_PRIVATE).edit().remove("live").apply()
        closing=true
        runCatching{gps.removeUpdates(this)}
        scope.cancel()
        super.onDestroy()
    }
}
