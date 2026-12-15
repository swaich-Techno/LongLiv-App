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
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.input.*
import androidx.compose.ui.unit.dp
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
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
    fun save(jwt:String,field:String="session"){
        val cipher=Cipher.getInstance("AES/GCM/NoPadding").apply{init(Cipher.ENCRYPT_MODE,key())}
        prefs.edit().putString(field,Base64.encodeToString(cipher.iv+cipher.doFinal(jwt.toByteArray()),Base64.NO_WRAP)).apply()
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
    var googleCode by mutableStateOf("")
    var adminIdentities by mutableStateOf<JSONObject?>(null)
    var guestAuthOpen by mutableStateOf(false)
    var selectedService by mutableStateOf<String?>(null)
    fun t(en:String,punjabi:String)=if(pa)punjabi else en
    fun clear(){stopSharing(app);session.clear();data=null;adminIdentities=null;note=""}
    fun beginGoogle(open: (String)->Unit){
        call("oauth_native_begin"){result->
            session.save(result.getString("verifier"),"google_verifier")
            open(result.getString("url"))
        }
    }
    fun callback(uri:Uri?){
        val path=if(management)"/auth/android/management" else "/auth/android/assist"
        if(uri?.scheme!="https"||uri.host!="longliv-assist-v12.vercel.app"||uri.path!=path)return
        guestAuthOpen=true
        googleCode=uri.getQueryParameter("code").orEmpty()
        if(googleCode.isEmpty()){session.clear("google_verifier");note="Google sign-in cancelled";return}
        if(!management)finishGoogle("")
    }
    fun finishGoogle(otp:String){
        val verifier=session.token("google_verifier")
        if(verifier.isBlank()||googleCode.isBlank()){note="Start Google sign-in again";return}
        val code=googleCode
        googleCode=""
        session.clear("google_verifier")
        call("oauth_native_finish",json("code" to code,"verifier" to verifier,"otp" to otp))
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
                if(op in listOf("login","oauth_native_finish"))try{session.save(result.getString("token"))}catch(e:Exception){
                    session.clear();throw Rejected(401,"Lock failed. Sign in again.")
                }
                if(op=="revoke")clear()
                if(result.has("identityAdmin"))adminIdentities=result.optJSONObject("identityAdmin")
                if(result.has("me")){
                    data=result
                    if(op!="read")note=t("Saved","ਸੰਭਾਲਿਆ")
                }else note=result.optString("reply",result.optString("notice",""))
                success(result)
            }catch(e:Exception){
                if(e is CancellationException)throw e
                if(e is Rejected && e.status in listOf(401,403))clear()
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
    private var latestLink by mutableStateOf<Uri?>(null)
    override fun onNewIntent(intent:Intent){
        super.onNewIntent(intent)
        setIntent(intent)
        latestLink=intent.data
    }
    override fun onCreate(state:Bundle?){
        super.onCreate(state)
        latestLink=intent?.data
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        setContent{
            MaterialTheme(
                colorScheme=lightColorScheme(
                    primary=Color(0xFF16483E),onPrimary=Color.White,
                    background=Color(0xFFFAF9F5),surface=Color(0xFFFAF9F5),onSurface=Color(0xFF252D29),
                    secondaryContainer=Color(0xFFE5EDE7),onSecondaryContainer=Color(0xFF16483E),
                    onBackground=Color(0xFF252D29),outline=Color(0xFF7A8A80),
                ),
                shapes=Shapes(
                    extraSmall=RoundedCornerShape(4.dp),small=RoundedCornerShape(6.dp),
                    medium=RoundedCornerShape(8.dp),large=RoundedCornerShape(12.dp),
                ),
            ){
                Shell(link=latestLink)
            }
        }
    }
}

@Composable fun Title(text:String){
    Copy(text,style=MaterialTheme.typography.titleLarge,color=MaterialTheme.colorScheme.primary)
}
@Composable fun Tile(highlight:Boolean=false,content:@Composable ColumnScope.()->Unit){
    val colors=MaterialTheme.colorScheme
    OutlinedCard(
        modifier=Modifier.fillMaxWidth(),
        shape=MaterialTheme.shapes.medium,
        colors=CardDefaults.outlinedCardColors(containerColor=if(highlight)colors.secondaryContainer else Color.White),
        border=BorderStroke(1.dp,Color(0xFFD4DDD5)),
    ){
        Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(10.dp),content=content)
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
@Composable fun Shell(vm:Model=viewModel(),link:Uri?=null){
    val context=androidx.compose.ui.platform.LocalContext.current
    LaunchedEffect(link){vm.callback(link)}
    fun openUrl(url:String){context.startActivity(Intent(Intent.ACTION_VIEW,Uri.parse(url)))}
    val state=vm.data
    CompositionLocalProvider(LocalLanguage provides vm.pa){
    Surface(Modifier.fillMaxSize()){
        Column(Modifier.safeDrawingPadding().padding(horizontal=16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween){
                Copy(if(management)vm.t("LL Management","ਐੱਲਐੱਲ ਪ੍ਰਬੰਧਨ") else vm.t("LongLiv Assist","ਲੌਂਗਲਿਵ ਅਸਿਸਟ"),style=MaterialTheme.typography.titleLarge,color=MaterialTheme.colorScheme.primary,modifier=Modifier.padding(top=8.dp))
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
                    } else Tile{
                        Title(if(management)vm.t("Partner access","ਭਾਈਵਾਲਾਂ ਲਈ") else vm.t("Everyday support.","ਹਰ ਰੋਜ਼ ਸਹਾਇਤਾ।"))
                        vm.selectedService?.let { Copy(vm.t("Selected service", "ਚੁਣੀ ਹੋਈ ਸੇਵਾ")+" · "+it) }
                        val email=Field(vm.t("Email","ਈਮੇਲ"))
                        val password=Field(vm.t("Password","ਪਾਸਵਰਡ"),hide=true)
                        val otp=if(management) Field(vm.t("Authenticator code","ਪ੍ਰਮਾਣਕ ਐਪ ਦਾ ਛੇ ਅੰਕਾਂ ਦਾ ਕੋਡ"),hide=true) else ""
                        val credentials=json("email" to email.trim(),"password" to password,"otp" to otp.trim())
                        if(management&&vm.googleCode.isNotEmpty()){
                            Action(vm.t("Verify authenticator","ਪ੍ਰਮਾਣਕ ਕੋਡ ਤਸਦੀਕ ਕਰੋ")){vm.finishGoogle(otp)}
                        }else Action(vm.t("Sign in","ਸਾਈਨ ਇਨ")){vm.call("login",credentials)}
                        Action(vm.t("Continue with Google","ਗੂਗਲ ਨਾਲ ਜਾਰੀ ਰੱਖੋ")){vm.beginGoogle(::openUrl)}
                        Registration(vm,credentials)
                        TextButton(onClick={openUrl(BuildConfig.ENDPOINT+(if(management)"/management" else "/")+"?auth=recover")}){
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
