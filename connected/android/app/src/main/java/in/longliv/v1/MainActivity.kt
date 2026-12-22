package `in`.longliv.v1

import android.app.Application
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.input.*
import androidx.compose.ui.unit.dp
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.ViewModelProvider
import androidx.navigation.compose.*
import kotlinx.coroutines.*
import org.json.JSONObject
import java.net.URL
import java.security.KeyStore
import java.time.*
import javax.crypto.*
import javax.crypto.spec.GCMParameterSpec
import javax.net.ssl.HttpsURLConnection

fun json(vararg pairs: Pair<String,Any?>)=JSONObject().apply { pairs.forEach { put(it.first,it.second) } }
fun JSONObject.rows(key:String): List<JSONObject> {
    val arr=optJSONArray(key) ?: return emptyList()
    return List(arr.length()){ arr.getJSONObject(it) }
}
fun rupees(p:Long)="₹"+java.math.BigDecimal.valueOf(p,2).toPlainString()
fun paise(x:String)=runCatching { x.toBigDecimal().movePointRight(2).longValueExact() }.getOrNull()
fun instant(text:String)=runCatching { LocalDateTime.parse(text.trim().replace(" ","T")).atZone(ZoneId.systemDefault()).toInstant().toString() }.getOrNull()
fun local(text:String)=runCatching { Instant.parse(text).atZone(ZoneId.systemDefault()).toLocalDateTime().toString().replace("T"," ").take(16) }.getOrDefault(text)

class Session(context:Context){
    private val prefs=context.getSharedPreferences("private",Context.MODE_PRIVATE)
    private val alias="longliv-v1"
    private fun key():SecretKey{
        val ks=KeyStore.getInstance("AndroidKeyStore").apply{load(null)}
        return (ks.getKey(alias,null) as? SecretKey) ?: KeyGenerator.getInstance("AES","AndroidKeyStore").apply{
            init(KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
        }.generateKey()
    }
    fun save(jwt:String,field:String="session",persistNow:Boolean=false){
        val cipher=Cipher.getInstance("AES/GCM/NoPadding").apply{init(Cipher.ENCRYPT_MODE,key())}
        val edit=prefs.edit().putString(field,Base64.encodeToString(cipher.iv+cipher.doFinal(jwt.toByteArray()),Base64.NO_WRAP))
        if(persistNow)check(edit.commit()){"Sign-in state could not be saved."} else edit.apply()
    }
    fun savePending(field:String,value:String,ttlMillis:Long){
        val expires=System.currentTimeMillis()+ttlMillis
        save(json("value" to value,"expires" to expires).toString(),field,persistNow=true)
    }
    fun pending(field:String):String{
        val value=runCatching{JSONObject(token(field))}.getOrNull() ?: return ""
        if(value.optLong("expires")>System.currentTimeMillis()) return value.optString("value")
        clear(field)
        return ""
    }
    fun token(field:String="session")=runCatching{
        val bytes=Base64.decode(prefs.getString(field,null)?:return@runCatching "",Base64.NO_WRAP)
        val cipher=Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE,key(),GCMParameterSpec(128,bytes,0,12))
        cipher.doFinal(bytes,12,bytes.size-12).decodeToString()
    }.getOrDefault("")
    fun clear(field:String="session"){prefs.edit().remove(field).apply()}
}

class Rejected(val status:Int,message:String):Exception(message)
suspend fun send(op:String,d:JSONObject,token:String,workspace:String="client")=withContext(Dispatchers.IO){
    require(BuildConfig.ENDPOINT.startsWith("https://")){"Staging URL required"}
    val con=URL(BuildConfig.ENDPOINT+"/api").openConnection() as HttpsURLConnection
    try{
        con.connectTimeout=10000;con.readTimeout=15000;con.instanceFollowRedirects=false
        con.requestMethod="POST";con.doOutput=true
        con.setRequestProperty("Content-Type","application/json")
        if(token.isNotEmpty())con.setRequestProperty("Authorization","Bearer $token")
        val body=json("op" to op,"d" to d,"native" to true,"workspace" to workspace,"management" to management)
        con.outputStream.use{ it.write(body.toString().toByteArray()) }
        val status=con.responseCode
        val stream=if(status==200) con.inputStream else con.errorStream
        val raw=stream?.bufferedReader()?.use{it.readText()}.orEmpty()
        val response=runCatching{JSONObject(raw)}.getOrNull()?:throw Rejected(status,"Staging server unavailable or protected")
        if(status!=200)throw Rejected(status,response.optString("error","Request failed"))
        response
    }finally{con.disconnect()}
}

class Model(private val app:Application):AndroidViewModel(app){
    val session=Session(app)
    var data by mutableStateOf<JSONObject?>(null)
    var busy by mutableStateOf(false)
    var note by mutableStateOf("")
    private val preferences=app.getSharedPreferences("language",Context.MODE_PRIVATE)
    var pa by mutableStateOf(preferences.getBoolean("pa",false))
    fun language(){pa=!pa; preferences.edit().putBoolean("pa",pa).apply()}
    var offline by mutableStateOf(false)
    var lastReadError by mutableStateOf(false)
    var workspace by mutableStateOf("client")
    private var mfaChallenge = if(management)session.pending("pending_mfa") else ""
    var mfaRequired by mutableStateOf(mfaChallenge.isNotBlank())
        private set
    var adminIdentities by mutableStateOf<JSONObject?>(null)
    var guestAuthOpen by mutableStateOf(false)
    var selectedService by mutableStateOf<String?>(null)
    fun t(en:String,punjabi:String)=if(pa)punjabi else en
    fun cancelMfa(){
        mfaRequired=false
        mfaChallenge=""
        session.clear("pending_mfa")
        note=""
    }
    fun clear(){
        stopSharing(app)
        session.clear()
        session.clear("google_pending")
        data=null
        adminIdentities=null
        cancelMfa()
    }
    fun beginGoogle(open: (String)->Unit){
        cancelMfa()
        call("oauth_native_begin"){result->
            session.savePending("google_pending",result.getString("verifier"),10*60*1000L)
            open(result.getString("url"))
        }
    }
    fun callback(uri:Uri){
        if(!uri.isHierarchical || uri.userInfo!=null)return
        val path=if(management) "/auth/android/management" else "/auth/android/assist"
        val appLink=uri.scheme=="https" && uri.host==Uri.parse(BuildConfig.ENDPOINT).host &&
            uri.port in listOf(-1,443) && uri.path==path
        val returnLink=uri.scheme==BuildConfig.APPLICATION_ID && uri.host=="oauth" &&
            uri.port==-1 && uri.path=="/return"
        if(!appLink && !returnLink)return
        viewModelScope.launch{
            while(busy)delay(100)
            if(session.token().isNotBlank() || mfaRequired)return@launch
            guestAuthOpen=true
            val verifier=session.pending("google_pending")
            if(verifier.isBlank()){
                note=t("Start Google sign-in in this app before opening a return link.","ਵਾਪਸੀ ਲਿੰਕ ਖੋਲ੍ਹਣ ਤੋਂ ਪਹਿਲਾਂ ਇਸ ਐਪ ਵਿੱਚ ਗੂਗਲ ਸਾਈਨ ਇਨ ਸ਼ੁਰੂ ਕਰੋ।")
                return@launch
            }
            val key=if(appLink)"code" else "handoff"
            val value=uri.getQueryParameters(key).singleOrNull().orEmpty()
            val pattern=if(appLink) Regex("[A-Za-z0-9._~-]{16,512}") else Regex("[A-Za-z0-9_-]{32,1400}")
            if(!pattern.matches(value)){
                if(appLink && uri.getQueryParameter("error")=="access_denied")session.clear("google_pending")
                note=t("Google sign-in did not finish. Try signing in again.","ਗੂਗਲ ਸਾਈਨ ਇਨ ਪੂਰਾ ਨਹੀਂ ਹੋਇਆ। ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।")
                return@launch
            }
            call("oauth_native_finish",json(key to value,"verifier" to verifier))
        }
    }
    fun verifyMfa(otp:String){
        mfaChallenge=session.pending("pending_mfa")
        if(mfaChallenge.isBlank()){
            cancelMfa()
            note=t("Verification expired. Sign in again.","ਪੁਸ਼ਟੀ ਦੀ ਮਿਆਦ ਪੁੱਗ ਗਈ। ਦੁਬਾਰਾ ਸਾਈਨ ਇਨ ਕਰੋ।")
            return
        }
        call("mfa_verify",json("challenge" to mfaChallenge,"otp" to otp.trim()))
    }
    init{Punjabi.load(app);if(session.token().isNotBlank())call("read")}
    fun call(op:String,d:JSONObject=json(),success:(JSONObject)->Unit={}){
        if(busy){
            if(op in listOf("logout","offline","revoke")){
                stopSharing(app)
                viewModelScope.launch{while(busy)delay(100);call(op,d,success)}
            }
            return
        }
        busy=true
        if(op!="read")note=""
        if(op in listOf("offline","logout","revoke"))stopSharing(app)
        viewModelScope.launch{
            try{
                val result=send(op,d,session.token(),workspace)
                offline=false
                if(lastReadError){note="";lastReadError=false}
                if(result.optBoolean("mfaRequired")){
                    mfaChallenge=result.getString("challenge")
                    session.savePending("pending_mfa",mfaChallenge,5*60*1000L)
                    session.clear("google_pending")
                    mfaRequired=true
                    return@launch
                }
                val authorizedToken=result.optString("token")
                if(authorizedToken.isNotBlank())try{
                    session.save(authorizedToken,persistNow=true)
                    session.clear("google_pending")
                    cancelMfa()
                }catch(e:Exception){
                    session.clear()
                    throw Rejected(401,"Lock failed. Sign in again.")
                }
                if(op in listOf("finish","release_help"))stopSharing(app)
                if(op=="revoke")clear()
                if(result.has("identityAdmin"))adminIdentities=result.optJSONObject("identityAdmin")
                if(result.has("me")){
                    data=result
                    if(op!="read")note=t("Saved","ਸੰਭਾਲਿਆ")
                }else note=result.optString("reply",result.optString("notice",""))
                success(result)
            }catch(e:Exception){
                if(e is CancellationException)throw e
                if(e is Rejected && e.status in listOf(401,403) && op!="oauth_native_finish" && !(op=="mfa_verify" && e.status==401))clear()
                offline=e !is Rejected || e.status>=500
                lastReadError=op=="read"
                note=if(e is Rejected)e.message.orEmpty() else "Connection failed. Refresh to check the result."
            }finally{
                if(op=="logout"){
                    clear()
                    guestAuthOpen=false
                    selectedService=null
                }
                busy=false
            }
        }
    }
}

class MainActivity:ComponentActivity(){
    private val model by lazy { ViewModelProvider(this)[Model::class.java] }
    private fun handleCallback(incoming:Intent){
        val uri=incoming.data ?: return
        incoming.data=null
        setIntent(incoming)
        model.callback(uri)
    }
    override fun onNewIntent(intent:Intent){
        super.onNewIntent(intent)
        handleCallback(intent)
    }
    override fun onCreate(state:Bundle?){
        super.onCreate(state)
        intent?.let(::handleCallback)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        setContent{
            MaterialTheme(
                colorScheme=lightColorScheme(
                    primary=if(management) Color(0xff152e3b) else Color(0xff123f36),onPrimary=Color.White,
                    background=Color(0xfff7f5ef),surface=Color(0xfff7f5ef),onSurface=Color(0xFF252D29),
                    secondaryContainer=Color(0xFFE5EDE7),onSecondaryContainer=Color(0xFF16483E),
                    onBackground=Color(0xFF252D29),outline=Color(0xFF7A8A80),
                ),
                shapes=Shapes(
                    extraSmall=RoundedCornerShape(4.dp),small=RoundedCornerShape(6.dp),
                    medium=RoundedCornerShape(8.dp),large=RoundedCornerShape(12.dp),
                ),
            ){
                Shell(vm=model)
            }
        }
    }
}

@Composable fun VisitDetails(vm:Model,booking:JSONObject){
    val state=booking.optString("status")
    val op=vm.data?.rows("dispatch")?.firstOrNull {it.optString("booking")==booking.optString("id")}
    val phase=when {
        state in listOf("Rejected","Cancelled")->state
        state=="Released"->vm.t("Historical release","ਪਿਛਲੀ ਰਿਹਾਈ")
        op?.optString("stage")=="Provider Released"->vm.t("Provider released","ਪ੍ਰਦਾਤਾ ਨੂੰ ਛੁੱਟੀ")
        state=="Confirmed"->vm.t("Awaiting release","ਰਿਹਾਈ ਦੀ ਉਡੀਕ")
        state=="Review"->vm.t("Confirm completion","ਸੇਵਾ ਮੁਕੰਮਲ ਹੋਣ ਦੀ ਪੁਸ਼ਟੀ ਕਰੋ")
        state=="Working"->vm.t("Visit in progress","ਸੇਵਾ ਜਾਰੀ ਹੈ")
        state=="Accepted"->vm.t("Payment pending","ਭੁਗਤਾਨ ਬਾਕੀ")
        else->op?.optString("stage")?.takeIf{it.isNotBlank()}?:state
    }
    Title(phase)
    op?.let{Copy(vm.t("Payment","ਭੁਗਤਾਨ")+" · "+it.optString("payment"))}

    if(booking.isNull("kind"))return
    Copy(booking.getString("kind")+" · "+booking.getInt("minutes")+" "+vm.t("minutes","ਮਿੰਟ"))
    if(!booking.isNull("sample")){
        Copy(booking.getString("laboratory")+" · "+vm.t("Simulation only","ਸਿਰਫ਼ ਪਰਖ"))
        Copy(booking.getString("sample"))
        booking.rows("custody").forEach { event ->
            Copy(event.getString("stage")+" · "+local(event.getString("recorded")))
        }
    }
}
@Composable fun Title(text:String){
    Copy(text,style=MaterialTheme.typography.titleLarge,color=MaterialTheme.colorScheme.primary)
}
@Composable fun Tile(highlight:Boolean=false,content:@Composable ColumnScope.()->Unit){
    Card(
        modifier=Modifier.fillMaxWidth(),
        shape=RoundedCornerShape(22.dp),
        elevation=CardDefaults.cardElevation(defaultElevation=2.dp),
        colors=CardDefaults.cardColors(containerColor=if(highlight)Color(0xffdce6dc) else Color.White),
    ){
        Column(Modifier.fillMaxWidth().padding(18.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
            if(highlight) Row(horizontalArrangement=Arrangement.spacedBy(4.dp)){
                Spacer(Modifier.size(35.dp,5.dp).background(Color(0xff087f68),RoundedCornerShape(4.dp)))
                Spacer(Modifier.size(10.dp,5.dp).background(Color(0xffd9a441),RoundedCornerShape(4.dp)))
            }
            content()
        }
    }
}

@Composable fun CountCard(label:String, count:Int, dark:Boolean=false){
    Surface(shape=RoundedCornerShape(16.dp),color=if(dark) MaterialTheme.colorScheme.primary else Color.White,
        contentColor=if(dark) Color.White else Color(0xff123f36)){
        Column(Modifier.fillMaxWidth().padding(14.dp),verticalArrangement=Arrangement.spacedBy(3.dp)){
            Copy(count.toString(),style=MaterialTheme.typography.headlineLarge)
            Copy(label,style=MaterialTheme.typography.titleSmall)
        }
    }
}
@Composable fun Field(label:String,initial:String="",hide:Boolean=false):String{
    var text by remember{mutableStateOf(initial)}
    OutlinedTextField(value=text,onValueChange={text=it},label={Copy(label)},modifier=Modifier.fillMaxWidth(),
        singleLine=true,visualTransformation=if(hide)PasswordVisualTransformation() else VisualTransformation.None)
    return text
}
@Composable fun Action(label:String,ask:Boolean=false,click:()->Unit){
    var dialog by remember{mutableStateOf(false)}
    Button(onClick={if(ask)dialog=true else click()},modifier=Modifier.heightIn(min=48.dp),shape=MaterialTheme.shapes.small){Copy(label)}
    if(dialog)AlertDialog(onDismissRequest={dialog=false},title={Copy("$label?")},confirmButton={
        Button(onClick={dialog=false;click()}){Copy("Confirm · ਹਾਂ")}
    },dismissButton={TextButton(onClick={dialog=false}){Copy("Cancel · ਨਹੀਂ")}})
}
@Composable fun Choices(items:List<String>,selected:String,change:(String)->Unit){
    Column{items.forEach {item-> FilterChip(selected==item,{change(item)},{Copy(item)}) }}
}
@Composable
fun GoogleButton(enabled:Boolean,label:String,onClick:()->Unit){
    OutlinedButton(
        onClick=onClick,enabled=enabled,shape=MaterialTheme.shapes.small,
        modifier=Modifier.fillMaxWidth().heightIn(min=48.dp),
        contentPadding=PaddingValues(horizontal=14.dp,vertical=10.dp),
        colors=ButtonDefaults.outlinedButtonColors(containerColor=Color.White,contentColor=Color(0xFF1F1F1)),
    ){
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(12.dp),verticalAlignment=Alignment.CenterVertically){
            Image(painterResource(R.drawable.google_sign_in),contentDescription=null,modifier=Modifier.size(20.dp))
            Copy(label)
        }
    }
}

@Composable fun Shell(vm:Model){
    val context=androidx.compose.ui.platform.LocalContext.current
    fun openUrl(url:String){context.startActivity(Intent(Intent.ACTION_VIEW,Uri.parse(url)))}
    val state=vm.data
    var large by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf(false) }
    val density=androidx.compose.ui.platform.LocalDensity.current
    CompositionLocalProvider(LocalLanguage provides vm.pa, androidx.compose.ui.platform.LocalDensity provides
        androidx.compose.ui.unit.Density(density.density,density.fontScale * if(large) 1.25f else 1f)){
    Surface(Modifier.fillMaxSize()){
        Column(Modifier.safeDrawingPadding().padding(horizontal=16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
            Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
                Image(painterResource(R.drawable.brand_icon),contentDescription=null,modifier=Modifier.size(36.dp))
                Image(
                    painterResource(R.drawable.brand_wordmark),
                    contentDescription=if(management) "LL Management" else "LongLiv Assist",
                    modifier=Modifier.weight(1f).height(48.dp).padding(horizontal=6.dp),
                    alignment=Alignment.CenterStart,
                )
                TextButton(onClick={large=!large}){Copy(if(large)"A−" else "A+")}
                TextButton(onClick={vm.language()}){Copy(vm.t("ਪੰਜਾਬੀ","English"))}
            }
            if(management || state!=null) Copy(
                vm.t("Staging · Simulated payments","ਪਰਖ · ਨਮੂਨਾ ਭੁਗਤਾਨ"),
                style=MaterialTheme.typography.labelMedium,
                color=MaterialTheme.colorScheme.primary,
            )
            androidx.compose.animation.AnimatedVisibility(visible=vm.busy){LinearProgressIndicator(Modifier.fillMaxWidth())}
            if(vm.note.isNotBlank())Copy(vm.note,modifier=Modifier.heightIn(max=110.dp).verticalScroll(rememberScrollState()))
            if(vm.offline && vm.session.token().isNotEmpty()){
                TextButton(onClick={vm.call("read")}){Copy(vm.t("Retry connection","ਮੁੜ ਕਨੈਕਟ ਕਰੋ"))}
            }
            if(state==null){
                Column(Modifier.verticalScroll(rememberScrollState())){
                    if(!management && !vm.guestAuthOpen) {
                        GuestLanding(vm) { service, provider ->
                            vm.selectedService = service
                            vm.workspace = if(provider) "provider" else "client"
                            vm.guestAuthOpen = true
                        }
                    }else if(management&&vm.mfaRequired){
                        Tile{
                            Title(vm.t("Verify authenticator","ਪ੍ਰਮਾਣਕ ਕੋਡ ਤਸਦੀਕ ਕਰੋ"))
                            val otp=Field(vm.t("Authenticator code","ਪ੍ਰਮਾਣਕ ਐਪ ਦਾ ਛੇ ਅੰਕਾਂ ਦਾ ਕੋਡ"),hide=true)
                            Action(vm.t("Verify","ਤਸਦੀਕ ਕਰੋ")){vm.verifyMfa(otp)}
                            TextButton(onClick={vm.cancelMfa()}){Copy(vm.t("Back to sign in","ਸਾਈਨ ਇਨ ਵੱਲ ਵਾਪਸ ਜਾਓ"))}
                        }
                    }else Tile{
                        Title(if(management)vm.t("Partner access","ਭਾਈਵਾਲਾਂ ਲਈ") else vm.t("Everyday support.","ਹਰ ਰੋਜ਼ ਸਹਾਇਤਾ।"))
                        vm.selectedService?.let { Copy(vm.t("Selected service", "ਚੁਣੀ ਹੋਈ ਸੇਵਾ")+" · "+it) }
                        val email=Field(vm.t("Email","ਈਮੇਲ"))
                        var useCode by remember { mutableStateOf(false) }
                        if(BuildConfig.PILOT_13_READY) TextButton(onClick={useCode=!useCode}){
                            Copy(if(useCode)vm.t("Use password","ਪਾਸਵਰਡ ਵਰਤੋ") else vm.t("Use email code","ਈਮੇਲ ਕੋਡ ਵਰਤੋ"))
                        }
                        if(useCode){
                            Action(vm.t("Send email code","ਈਮੇਲ ਕੋਡ ਭੇਜੋ")){
                                vm.call("email_send",json("email" to email.trim())){
                                    vm.note=vm.t("If eligible, check your inbox for a six-digit code.","ਜੇ ਖਾਤਾ ਯੋਗ ਹੈ ਤਾਂ ਈਮੇਲ ਵਿੱਚ ਛੇ ਅੰਕਾਂ ਦਾ ਕੋਡ ਦੇਖੋ।")
                                }
                            }
                            val emailCode=Field(vm.t("Email code","ਈਮੇਲ ਕੋਡ"),hide=true)
                            Action(vm.t("Verify email code","ਈਮੇਲ ਕੋਡ ਤਸਦੀਕ ਕਰੋ")){
                                vm.call("email_verify",json("email" to email.trim(),"emailCode" to emailCode.trim()))
                            }
                        }else{
                        val password=Field(vm.t("Password","ਪਾਸਵਰਡ"),hide=true)
                        val credentials=json("email" to email.trim(),"password" to password)
                        Action(vm.t("Sign in","ਸਾਈਨ ਇਨ")){vm.call("login",credentials)}
                        if(BuildConfig.EXTERNAL_LOGIN_TESTED) GoogleButton(!vm.busy,vm.t("Continue with Google","ਗੂਗਲ ਨਾਲ ਜਾਰੀ ਰੱਖੋ")){vm.beginGoogle(::openUrl)}
                        if(!management && BuildConfig.EXTERNAL_LOGIN_TESTED)Registration(vm,credentials)
                        }
                        if(BuildConfig.EXTERNAL_LOGIN_TESTED) TextButton(onClick={openUrl(BuildConfig.ENDPOINT+(if(management)"/management" else "/")+"?auth=recover")}){
                            Copy(vm.t("Forgot password?","ਪਾਸਵਰਡ ਭੁੱਲ ਗਏ?"))
                        }
                        if(!management) TextButton(onClick={vm.guestAuthOpen=false}){
                            Copy(vm.t("Back to services","ਸੇਵਾਵਾਂ ਵੱਲ ਵਾਪਸ ਜਾਓ"))
                        }
                    }
                }
            }else{
                val me=state.getJSONObject("me")
                val role=me.getString("role")
                Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween){
                    TextButton(onClick={vm.call("read")}){Copy("↻ "+me.getString("code"))}
                    TextButton(onClick={vm.call("logout")}){Copy(vm.t("Log out","ਬਾਹਰ ਜਾਓ"))}
                }
                Text(me.getString("name")+" · "+if(vm.pa)Punjabi.show(role) else role,style=MaterialTheme.typography.labelLarge)
                val nav=rememberNavController()
                val tabs=sections(role).filter{state.optBoolean("pilot12") || it.first !in listOf("Payouts","Coverage")}
                Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)){
                    val entry by nav.currentBackStackEntryAsState()
                    tabs.forEach { (key,name)->
                        FilterChip(
                            selected=entry?.destination?.route==key,
                            onClick={nav.navigate(key){launchSingleTop=true;popUpTo("Home")}},
                            label={Copy(vm.t(key,name))},
                            modifier=Modifier.heightIn(min=48.dp),
                        )
                    }
                }
                NavHost(nav,"Home",Modifier.weight(1f)){
                    tabs.forEach { (tab,_)->composable(tab){
                        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(14.dp)){
                            Panel(vm,state,tab,role)
                            if(tab=="Home")Action(vm.t("Sign out everywhere","ਸਾਰੇ ਡਿਵਾਈਸਾਂ ਤੋਂ ਬਾਹਰ ਜਾਓ"),true){vm.call("revoke")}
                            Spacer(Modifier.height(20.dp))
                        }
                    }}
                }
                LaunchedEffect(me.getString("id")){while(true){delay(if(vm.offline)20000L else 8000L);vm.call("read")}}
            }
        }
    }
}

}
@Composable fun Alerts(data:JSONObject){
    if(data.rows("alerts").isEmpty()) Copy("No new alerts · ਕੋਈ ਨਵੀਂ ਸੂਚਨਾ ਨਹੀਂ")
    data.rows("alerts").forEach{ Copy(local(it.getString("created"))+" · "+it.getString("event")) }
}
@Composable fun Assistant(vm:Model,names:List<String>){
    Tile{
        Title("Deterministic · Read only")
        names.forEach { name-> TextButton(onClick={vm.call("assistant",json("value" to name))}){Copy(name)} }
    }
}
