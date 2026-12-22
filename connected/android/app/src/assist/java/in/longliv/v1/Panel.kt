package `in`.longliv.v1

import android.content.*
import android.net.Uri
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import org.json.JSONObject

const val management=false
fun sections(role:String)=listOf("Home" to "ਮੁੱਖ","Bookings" to "ਬੁਕਿੰਗਾਂ","Profile" to "ਪ੍ਰੋਫ਼ਾਈਲ","LIVA" to "ਲੀਵਾ","Support" to "ਸਹਾਇਤਾ","Alerts" to "ਸੂਚਨਾਵਾਂ")+if(role=="provider") listOf("Payouts" to "ਅਦਾਇਗੀਆਂ") else listOf("Coverage" to "ਸੇਵਾ ਖੇਤਰ")
@Composable fun Registration(vm:Model,credentials:JSONObject){
    Copy("New account · Verify by email · 12+ characters")
    Choices(listOf("Client","Service provider"),if(vm.workspace=="client")"Client" else "Service provider"){
        vm.workspace=if(it=="Client")"client" else "provider"
    }
    if(vm.workspace=="provider"){
        var showCoverage by remember{mutableStateOf(false)}
        TextButton(onClick={showCoverage=!showCoverage}){Copy(vm.t("Pilot coverage","ਪਾਇਲਟ ਸੇਵਾ ਖੇਤਰ"))}
        if(showCoverage)CoverageArtwork(vm)
    }
    Action(vm.t("Create account","ਖਾਤਾ ਬਣਾਓ")){vm.call("register",credentials)}
}
@Composable fun Panel(vm:Model,data:JSONObject,tab:String,role:String){
    val client=role=="client"
    val pilot=data.optBoolean("pilot12")
    val providers=data.rows("providers")
    val own=providers.firstOrNull()
    val me=data.getJSONObject("me")
    val ctx=LocalContext.current
    val bookings=data.rows("bookings")
    val assignments=data.rows("dispatch").associateBy{it.optString("booking")}
    val current=bookings.firstOrNull {
        it.optString("status") in listOf("Accepted","Paid","Working","Review","Confirmed") &&
            assignments[it.optString("id")]?.optString("stage")!="Provider Released"
    }
    when(tab){
        "Home"->{
            Tile(highlight=true){
                Title(if(client)vm.t("Current booking","ਮੌਜੂਦਾ ਬੁਕਿੰਗ") else vm.t("Current assignment","ਮੌਜੂਦਾ ਕੰਮ"))
                if(current==null)Copy(if(client)vm.t("You have no active bookings.","ਇਸ ਵੇਲੇ ਕੋਈ ਬੁਕਿੰਗ ਨਹੀਂ ਹੈ।") else vm.t("You have no active assignments.","ਇਸ ਵੇਲੇ ਕੋਈ ਕੰਮ ਨਹੀਂ ਹੈ।"))
                else{
                    val status=assignments[current.optString("id")]
                    Copy(current.getString("title")+" · "+(status?.optString("stage")?:current.getString("status")))
                    Copy(local(current.getString("starts"))+" · "+rupees(current.getLong("total")))
                }
            }
            if(client){
            Title(vm.t("Find support","ਸੇਵਾ ਲੱਭੋ"))
            val search=Field(vm.t("Search by service or name","ਸੇਵਾ ਜਾਂ ਨਾਮ"))
            var category by remember{mutableStateOf(vm.selectedService ?: "All")}
            val catalog = serviceCatalog()
            val available = data.rows("services").map { serviceName(it.getString("title")) }
            TextButton(onClick = { category = "All" }) { Copy(vm.t("All services","ਸਾਰੀਆਂ ਸੇਵਾਵਾਂ")) }
            for(index in 0 until catalog.length()){
                val item = catalog.getJSONObject(index)
                val name = item.getString("name")
                if (name in available) ServiceCard(vm, item, filter = category == name) {
                    category = if (category == name) "All" else name
                }
            }
            if(providers.isEmpty())Copy("No test approvals yet · ਅਜੇ ਕੋਈ ਮਨਜ਼ੂਰੀ ਨਹੀਂ")
            providers.filter{(category=="All"||serviceName(it.getString("title"))==category)&&
                (it.getString("title")+Punjabi.show(it.getString("title"))+it.getString("name")).contains(search,true)}.forEach{p->
                val id=p.getString("id")
                key(id){Tile{
                    Title(p.getString("name")+" · "+p.getString("code"))
                    Copy("✓ Test approved · "+p.getString("title")+" · "+p.getString("state"))
                    Copy(p.optInt("experience").toString()+" years · "+p.optInt("radius")+" km")
                    val fee=p.getLong("fee")
                    Copy(rupees(fee)+" + 20% "+rupees(fee/5))
                    data.rows("hours").filter{it.getString("provider")==id}.forEach{Copy(local(it.getString("starts"))+" – "+local(it.getString("ends")))}
                    if(p.getString("state")=="Available"&&data.getJSONObject("config").getBoolean("bookings_open")){
                        val time=Field("Local time YYYY-MM-DD HH:mm")
                        val pickup=if(pilot)AddressChoice(data,"Verified pickup") else null
                        val title=p.getString("title")
                        val minutes=p.optInt("minutes",60)
                        val options=when(title){
                            "Day Carer" -> listOf(if(minutes==480)"Daily care" else "Hourly")
                            "Physiotherapy" -> listOf("Consultation","Follow-up")
                            "Driver with Taxi" -> listOf("One-way","Round trip")
                            "Driver Only" -> listOf(if(minutes==480)"Daily hire" else "Hourly","Journey")
                            "Blood Sample Collection" -> listOf("Collection")
                            else -> emptyList()
                        }
                        var kind by remember(title,minutes){mutableStateOf(options.firstOrNull().orEmpty())}
                        if(data.optBoolean("pilot13")){
                            Copy("$minutes "+vm.t("minutes","ਮਿੰਟ"))
                            Choices(options,kind){kind=it}
                            if(kind=="Collection")Copy("Benipal Laboratory · Simulation only")
                        }
                        val needsDestination=pilot&&title.lowercase() in listOf("driver only","driver with taxi")
                        val destination=if(needsDestination)AddressChoice(data,"Verified destination") else null
                        val requestId=remember(time,kind,pickup,destination,fee,minutes){java.util.UUID.randomUUID().toString()}
                        Action(vm.t("Book for ","ਬੁੱਕ ਕਰੋ ")+rupees(fee+fee/5),true){
                            if(instant(time)==null)vm.note="Check the date and time"
                            else if(pilot&&(pickup==null||needsDestination&&destination==null))vm.note="Verified service address required"
                            else vm.call("book",json("id" to id,"kind" to kind,"requestId" to requestId,"service" to p.getString("service"),"minutes" to minutes,"amount" to fee,"confirm" to "yes","starts" to instant(time),"pickup" to pickup,"destination" to destination))
                        }
                    }
                }}
            }
        }else{
            if(own==null)Copy("Complete your Day Care profile")
            else{
                Tile{
                    Title(serviceName(own.getString("title")))
                    Copy(vm.t("Shift status","ਸ਼ਿਫ਼ਟ ਦੀ ਸਥਿਤੀ")+" · "+own.getString("state"))
                    if(own.getBoolean("verified"))ShiftControls(vm,own) else Copy("Pending agreement and verification")
                }
                Tile{
                    Title(vm.t("Availability","ਉਪਲਬਧਤਾ"))
                    val start=Field("From YYYY-MM-DD HH:mm")
                    val end=Field("Until YYYY-MM-DD HH:mm")
                    Action("Add hours"){vm.call("hours",json("starts" to instant(start),"ends" to instant(end)))}
                    data.rows("hours").forEach{Copy(local(it.getString("starts"))+" – "+local(it.getString("ends")))}
                }
                Tile{
                    Title("Earnings · "+rupees(data.rows("payouts").sumOf{it.getLong("amount")}))
                    data.rows("payouts").forEach{Copy(local(it.getString("created"))+" · "+rupees(it.getLong("amount")))}
                }
            }
        }
        }
        "Profile"->{
            Tile{
                val name=Field(vm.t("Name","ਨਾਮ"),me.getString("name"))
                val phone=Field("Optional private phone")
                Action(vm.t("Save profile","ਸੰਭਾਲੋ")){vm.call("profile",json("value" to name,"phone" to phone))}
            }
            if(!client){
                Tile{
                    val services=data.rows("services")
                    var title by remember{ mutableStateOf(own?.optString("title")?:services.first().getString("title")) }
                    Choices(services.map{it.getString("title")},title){title=it}
                    val years=Field("Years of experience",own?.optString("experience").orEmpty())
                    val radius=Field("Radius km",own?.optString("radius").orEmpty())
                    data.rows("savedOffers").forEach { offer ->
                        val saved=services.firstOrNull{it.optString("id")==offer.optString("service")}
                        Copy(saved?.optString("title").orEmpty()+" · "+offer.optInt("minutes")+" minutes · "+rupees(offer.getLong("fee")))
                    }
                    var minutes by remember(title){mutableStateOf("60")}
                    if(data.optBoolean("pilot13")&&title !in listOf("Physiotherapy","Blood Sample Collection")){
                        Copy(vm.t("Visit duration in minutes","ਮੁਲਾਕਾਤ ਦੇ ਮਿੰਟ"))
                        Choices(listOf("60","120","240","480"),minutes){minutes=it}
                    }
                    val fee=Field(vm.t("Total visit fee ₹","ਮੁਲਾਕਾਤ ਦੀ ਕੁੱਲ ਫ਼ੀਸ ₹"),own?.let{rupees(it.getLong("fee")).drop(1)}.orEmpty())
                    var daily by remember{mutableStateOf(own?.optBoolean("daily")?:false)}
                    FilterChip(daily,{daily=!daily},{Copy("Daily payouts")})
                    Action("Save offer"){vm.call("offer",json("id" to services.first{it.getString("title")==title}.getString("id"),
                        "minutes" to minutes,"years" to years,"amount" to paise(fee),"radius" to radius,"daily" to daily))}
                }
                Tile{
                    Title("Physical verification")
                    Copy("Aadhaar Card · PAN Card · blank cheque · notary-attested mishap affidavit · experience letter · professional qualifications")
                    Copy("Never provide a signed blank cheque. Seek legal advice on safer options. No document uploads.")
                    Copy(if(own?.optBoolean("verified")==true)"Test approved" else "Pending")
                }
                val lang=if(vm.pa)"PA" else "EN"
                val text=remember(lang){ctx.assets.open("$lang.md").bufferedReader().use{it.readText()}}
                Tile{
                    Title("Agreement 1.0 · "+lang)
                    Text(text.replace("#","").replace("**",""))
                    Action("Download PDF"){ctx.startActivity(Intent(Intent.ACTION_VIEW,Uri.parse(BuildConfig.ENDPOINT+"/$lang.pdf")))}
                    if(own?.optBoolean("agreed")==false)Action(vm.t("I agree","ਮੈਂ ਸਹਿਮਤ ਹਾਂ"),true){
                        val doc=data.rows("agreements").first{it.getString("lang")==lang}
                        vm.call("agree",json("value" to doc.getString("hash")))
                    }else if(own!=null)Copy("Accepted")
                }
            }
        }
        "Coverage"->if(pilot&&client)ServiceAddresses(vm,data)
        "Payouts"->if(pilot&&!client)ProviderEarnings(vm,data)
        "Bookings"->{
            Copy("Keep payments in LongLiv. Never share phone numbers. Call emergency services directly for urgent help.")
            if(bookings.isEmpty())Copy(vm.t("No bookings yet","ਹਾਲੇ ਕੋਈ ਬੁਕਿੰਗ ਨਹੀਂ ਹੈ।"))
            bookings.sortedBy{it.optString("id")!=current?.optString("id")}.forEach{b->
                val id=b.getString("id")
                val status=b.getString("status")
                fun run(op:String,value:String?=null){vm.call(op,json("id" to id,"value" to value))}
                key(id){Tile{
                    Title(b.getString("title")+" · "+status)
                    Copy(local(b.getString("starts"))+" · "+rupees(b.getLong("total")))
                    VisitDetails(vm,b)
                    if(client)data.rows("locations").firstOrNull{it.optString("booking")==id}?.let{pos->
                        Copy(if(pos.optBoolean("stale"))vm.t("Stale position","ਪੁਰਾਣਾ ਟਿਕਾਣਾ") else vm.t("Provider location","ਪ੍ਰਦਾਤਾ ਦਾ ਟਿਕਾਣਾ"))
                        Copy(local(pos.getString("recorded"))+" ±"+pos.optDouble("accuracy")+" m")
                        Copy(pos.getDouble("lat").toString()+", "+pos.getDouble("lon"))
                    }
                    if(client&&status=="Accepted")PaymentPanel(vm,data,b)
                    val dispatch=if(pilot)data.rows("dispatch").firstOrNull{it.getString("booking")==id} else null
                    if(dispatch!=null){
                        if(client)Copy(dispatch.getString("stage")+" · "+dispatch.getString("payment")) else ProviderDispatch(vm,dispatch)
                    }
                    if(!client&&!pilot&&status=="Confirmed"){
                        if(data.getJSONArray("signals").toString().contains(id)) Copy("Payout requested")
                        else Action("Request payout",true){run("payout_signal")}
                    }
                    if(client&&status=="Review")Action("Confirm completion",true){run("confirm")}
                    if(!client&&status=="Requested"){
                        Action("Accept"){run("accept")}
                        Action("Reject",true){run("reject")}
                    }
                    if(!client&&status=="Paid"&&(!pilot||dispatch?.optString("stage")=="Arrived"))Action("Start service"){run("start")}
                    if(!client&&status=="Working"){
                        when {
                            b.isNull("sample")||b.rows("custody").size==2 -> Action("Finish service",true){run("finish")}
                            b.rows("custody").isEmpty() -> Action(vm.t("Record collection","ਨਮੂਨਾ ਦਰਜ ਕਰੋ"),true){run("collect_sample")}
                            else -> Action(vm.t("Record handover","ਲੈਬ ਨੂੰ ਸੌਂਪਣਾ ਦਰਜ ਕਰੋ"),true){run("handover_sample")}
                        }
                    }
                    if(status in listOf("Requested","Accepted")){
                        Action("Cancel",true){run("cancel")}
                        if(client){
                            val time=Field("New time YYYY-MM-DD HH:mm")
                            Action("Reschedule",true){vm.call("reschedule",json("id" to id,"starts" to instant(time)))}
                        }
                    }
                    if(client&&status in listOf("Confirmed","Released")&&b.isNull("stars")){
                        val stars=Field("Stars 1–5")
                        Action("Rate"){run("rate",stars)}
                    }
                    data.rows("messages").filter{it.optString("booking")==id}.forEach{Text(vm.t(if(it.getBoolean("mine"))"You · " else "Reply · ",if(it.getBoolean("mine"))"ਤੁਸੀਂ · " else "ਜਵਾਬ · ")+it.getString("body"))}
                    val message=Field("Message · words only")
                    Action("Send"){run("message",message)}
                    Action("Report complaint",true){run("complain",message)}
                }}
            }
        }
        "Support"->Tile{
            Title("Company support")
            data.rows("messages").filter{!it.isNull("owner")}.forEach{Text(it.getString("body"))}
            val message=Field("Words only · no private details")
            Action("Send"){vm.call("support",json("value" to message))}
            data.rows("complaints").forEach{Text(vm.t(if(it.getBoolean("resolved"))"Closed · " else "Open · ",if(it.getBoolean("resolved"))"ਬੰਦ · " else "ਖੁੱਲ੍ਹਾ · ")+it.getString("body"))}
        }
        "LIVA"->Assistant(vm,(if(client)listOf("Service Navigator","Provider Matcher","Booking Assistant","Appointment Coordinator","Price Explainer","Customer Booking Tracker")
            else listOf("Provider Registration Assistant","Verification Assistant","Provider Policy Assistant","Shift and Availability Assistant","Location Privacy Assistant","Earnings Assistant"))+
            listOf("Secure Communication Assistant","Complaint Assistant","Safety and Emergency Assistant"))
        "Alerts"->Alerts(data)
    }
}
