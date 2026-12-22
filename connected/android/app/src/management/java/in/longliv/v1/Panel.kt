package `in`.longliv.v1

import android.content.Context
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import org.json.JSONArray
import org.json.JSONObject
import org.osmdroid.config.Configuration
import org.osmdroid.views.MapView
import org.osmdroid.views.overlay.Marker
import org.osmdroid.views.overlay.Polygon
import org.osmdroid.util.GeoPoint

const val management=true
fun stopSharing(ctx:Context){}
@Composable fun Registration(vm:Model,credentials:JSONObject){Copy("Invitation only · ਸਿਰਫ਼ ਸੱਦੇ ਲਈ")}
fun sections(role:String)=listOf("Home" to "ਮੁੱਖ","Live" to "ਨਕਸ਼ਾ","Team" to "ਟੀਮ","Bookings" to "ਬੁਕਿੰਗਾਂ","Finance" to "ਵਿੱਤ","Payouts" to "ਅਦਾਇਗੀਆਂ","Coverage" to "ਸੇਵਾ ਖੇਤਰ","UPI" to "ਯੂਪੀਆਈ",
    "Support" to "ਸਹਾਇਤਾ","ATLAS" to "ਐਟਲਸ","Alerts" to "ਸੂਚਨਾਵਾਂ")+
    if(role=="super") listOf("System" to "ਸਿਸਟਮ") else emptyList()

private val atlas=listOf("Executive Briefing","Operations Manager","Live Workforce Intelligence","Recruitment Manager","Verification Auditor",
    "Financial Analyst","Payment Reconciliation Auditor","Payout Inspector","Dual Approval Monitor","Expense Controller","Partnership Transparency Auditor",
    "Policy Compliance Assistant","Complaint Analyst","Business Growth Strategist","Marketing Assistant","Report Generator","Technology Assistant","Financial Risk Assistant")
private val extra=listOf("Laboratory Accountant","Security Monitor")
private val checks=listOf("Aadhaar Card","PAN Card","Blank cheque · unsigned only","Notary-attested mishap affidavit","Experience letter","Applicable professional licence / qualifications")

@Composable fun LiveMap(locations:List<JSONObject>,providers:List<JSONObject>,area:JSONObject?=null){
    if(locations.isEmpty()&&area==null){Copy("No shared GPS positions. List view below.");return}
    AndroidView(modifier=Modifier.fillMaxWidth().height(270.dp),factory={ctx->
        Configuration.getInstance().userAgentValue="LLManagement/1.1 ("+BuildConfig.APPLICATION_ID+")"
        MapView(ctx).apply{
            setMultiTouchControls(true)
            controller.setZoom(13.0)
            if(area!=null){
                controller.setZoom(10.5)
                controller.setCenter(GeoPoint(area.getDouble("latitude"),area.getDouble("longitude")))
            }else controller.setCenter(GeoPoint(locations.first().getDouble("lat"),locations.first().getDouble("lon")))
        }
    },onRelease={it.onDetach()},update={map->
        map.overlays.clear()
        if(area!=null){
            val centre=GeoPoint(area.getDouble("latitude"),area.getDouble("longitude"))
            map.overlays.add(Polygon(map).apply{
                setPoints(Polygon.pointsAsCircle(centre,area.getDouble("radius_metres")))
                fillPaint.color=0x20338468
                outlinePaint.color=0xff08745f.toInt()
                outlinePaint.strokeWidth=3f
            })
            area.rows("localities").forEach{town->map.overlays.add(Marker(map).apply{
                position=GeoPoint(town.getDouble("reference_latitude"),town.getDouble("reference_longitude"))
                title=town.getString("name")
            })}
        }
        locations.forEach{row->
            val provider=providers.firstOrNull{it.optString("id")==row.optString("provider")}
            map.overlays.add(Marker(map).apply{
                position=GeoPoint(row.getDouble("lat"),row.getDouble("lon"))
                title=provider?.optString("code")+" · "+(if(row.getBoolean("stale"))"STALE" else provider?.optString("state"))
            })
        }
        map.invalidate()
    })
    Copy("© OpenStreetMap contributors · openstreetmap.org/copyright")
}

@Composable fun Panel(vm:Model,data:JSONObject,tab:String,role:String){
    val bookings=data.rows("bookings")
    val pilot=data.optBoolean("pilot12")
    val providers=data.rows("providers")
    val requests=data.rows("requests")
    val locations=data.rows("locations")
    val superuser=role=="super"
    val me=data.getJSONObject("me").getString("id")
    fun act(op:String,id:String?=null,value:String?=null){vm.call(op,json("id" to id,"value" to value))}
    when(tab){
        "Home"->Tile(highlight=true){
            Title(vm.t("Operations centre","ਪ੍ਰਬੰਧ ਕੇਂਦਰ"))
            val counts = listOf(
                vm.t("Available providers","ਉਪਲਬਧ ਪ੍ਰਦਾਤਾ") to providers.count { it.getString("state")=="Available" },
                vm.t("Bookings","ਬੁਕਿੰਗਾਂ") to bookings.size,
                vm.t("Pending verification","ਤਸਦੀਕ ਬਾਕੀ") to providers.count { !it.getBoolean("verified") },
                vm.t("Joint approvals","ਸਾਂਝੀ ਮਨਜ਼ੂਰੀ ਬਾਕੀ") to requests.count { it.isNull("checker") },
            )
            counts.chunked(2).forEachIndexed { index, pair ->
                androidx.compose.foundation.layout.Row(horizontalArrangement=androidx.compose.foundation.layout.Arrangement.spacedBy(10.dp)){
                    pair.forEach { (label, count) ->
                        androidx.compose.foundation.layout.Box(androidx.compose.ui.Modifier.weight(1f)){
                            CountCard(label, count, dark = index == 0)
                        }
                    }
                }
            }
            Copy(data.rows("complaints").count{!it.getBoolean("resolved")}.toString()+" open complaints")
            if(pilot){
                val dispatch=data.rows("dispatch")
                Copy("Awaiting management release · "+dispatch.count{it.optString("stage")=="Awaiting Management Release"})
                Copy("Release assistance · "+dispatch.count{!it.isNull("help")&&it.optString("stage")!="Provider Released"})
                Copy("Pending customer payments · "+dispatch.count{it.optString("payment")=="Pending"})
                Copy("Provider payout reviews · "+data.rows("providerPayouts").count{it.optString("status") in listOf("Requested","Awaiting Approval")})
            }
            Copy("Database connected · "+role)
        }
        "Live"->{
            LiveMap(locations,providers,data.optJSONObject("coverage"))
            providers.forEach{p->Tile{
                Title(p.getString("code")+" · "+p.getString("state"))
                val loc=locations.firstOrNull{it.getString("provider")==p.getString("id")}
                if(loc==null)Copy("No GPS shared") else{
                    if(loc.getBoolean("stale"))Title("Stale position")
                    Copy(local(loc.getString("recorded"))+" ±"+loc.optDouble("accuracy").toInt()+" m")
                }
                bookings.filter{it.getString("provider")==p.getString("id")&&it.getString("status") in listOf("Requested","Paid","Accepted","Working","Review")}.forEach{
                    Copy(local(it.getString("starts"))+" "+it.getString("status"))
                }
            }}
        }
        "Team"->{
            providers.forEach{p->
                val id=p.getString("id")
                key(id){Tile{
                    Title(p.getString("name")+" · "+p.getString("code"))
                    Copy(p.getString("title")+" · "+p.getInt("experience")+" years · "+rupees(p.getLong("fee")))
                    if(p.getBoolean("verified"))Copy("Test approval only")
                    else if(!p.getBoolean("agreed"))Copy("Awaiting agreement")
                    else{
                        Copy(vm.t("Simulation only. No documents or qualifications verified.","ਸਿਰਫ਼ ਟੈਸਟ। ਕੋਈ ਅਸਲੀ ਤਸਦੀਕ ਨਹੀਂ।"))
                        Copy(when(p.getString("title")){
                            "Driver with Taxi" -> "Driving licence, registration, insurance, permit and passenger capacity"
                            "Driver Only" -> "Driving licence for the customer's vehicle"
                            "Physiotherapy" -> "Professional qualification and registration"
                            "Blood Sample Collection" -> "Collection qualification and laboratory approval"
                            else -> "Non-clinical care and experience"
                        })
                        Action(vm.t("Approve for testing","ਟੈਸਟ ਮਨਜ਼ੂਰ ਕਰੋ"),true){vm.call("verify",json("id" to id,"scope" to "simulation","service" to p.getString("service"),"review" to "category_checked"))}
                    }
                }}
            }
            data.rows("people").forEach{person->
                val id=person.getString("id")
                key(id){Tile{
                    Title(person.getString("code")+" · "+person.getString("role"))
                    if(!person.isNull("masked")){
                        Copy(person.getString("masked"))
                        var number by remember{mutableStateOf("")}
                        Action("Emergency safety disclosure · audited",true){
                            vm.call("disclose",json("id" to id,"value" to "Emergency safety")){number=it.optString("phone")}
                        }
                        if(number.isNotEmpty()){
                            AlertDialog(onDismissRequest={number=""},text={Copy(number)},confirmButton={TextButton(onClick={number=""}){Copy("Hide")}})
                            LaunchedEffect(number){kotlinx.coroutines.delay(15000);number=""}
                        }
                    }
                    if(superuser&&person.getString("role") in listOf("client","provider")){
                        Action(if(person.getBoolean("active"))"Suspend" else "Reactivate",true){act("suspend",id)}
                    }
                }}
            }
        }
        "Payouts"->if(pilot)ManagerPayouts(vm,data)
        "Coverage"->if(pilot)ManagerCoverage(vm,data)
        "Bookings"->if(bookings.isEmpty())Copy("No bookings yet · ਅਜੇ ਕੋਈ ਬੁਕਿੰਗ ਨਹੀਂ") else bookings.forEach{b->
            val id=b.getString("id")
            key(id){Tile{
                Title(b.getString("status")+" · "+rupees(b.getLong("total")))
                Copy(b.getString("title")+" · "+local(b.getString("starts")))
                VisitDetails(vm,b)
                Copy(b.getString("provider_code")+" / "+b.getString("client_code"))
                if(data.getJSONArray("signals").toString().contains(id)) Copy("Provider requested payout")
                if(pilot)data.rows("dispatch").firstOrNull{it.getString("booking")==id}?.let{ManagerDispatch(vm,it,b)}
                val kind=when(b.getString("status")){"Paid"->"Refund";"Confirmed"->if(pilot)null else "Payout";else->null}
                if(kind!=null&&requests.none{it.optString("booking")==id}){
                    Action("Request "+kind+" · "+rupees(b.getLong(if(kind=="Payout")"fee" else "total")),true){
                        vm.call("request",json("kind" to kind,"id" to id,"value" to "Booking settlement"))
                    }
                }
            }}
        }
        "UPI"->CollectionsPanel(vm,data)
        "Finance"->{
            Tile{
                Title(vm.t("Shared finances","ਸਾਂਝਾ ਵਿੱਤ"))
                val ledger=data.rows("ledger")
                Copy("Collected "+rupees(data.rows("journal").filter{it.getString("credit")=="Service escrow"}.sumOf{it.getLong("amount")}))
                Copy("Liabilities "+rupees(bookings.filter{it.getString("status")=="Confirmed"}.sumOf{it.getLong("fee")}))
                Copy("Released "+rupees(data.rows("payouts").sumOf{it.getLong("amount")}))
                Copy("Gross "+rupees(ledger.sumOf{it.getLong("gross")}))
                Copy("Harkirat Singh "+rupees(ledger.sumOf{it.getLong("harkirat")}))
                Copy("Gurpreet Singh Benipal "+rupees(ledger.sumOf{it.getLong("gurpreet")}))
                Copy("Differences "+rupees(data.rows("reconciliation").sumOf{it.getLong("expected")-it.getLong("actual")}))
            }
            Tile{
                var kind by remember{mutableStateOf("Expense")}
                Choices(listOf("Expense","Withdrawal","Distribution","Adjustment","Beneficiary"),kind){kind=it}
                val amount=Field("Value or limit ₹")
                val memo=Field("Reason · no bank details")
                Action("Request joint approval",true){vm.call("request",json("kind" to kind,"amount" to paise(amount),"value" to memo))}
            }
            requests.forEach{f->key(f.getString("id")){Tile{
                Title(f.getString("kind")+" · "+rupees(f.getLong("amount")))
                Text(f.getString("memo")+" · "+local(f.getString("created")))
                if(!f.isNull("checker"))Copy("Approved · simulated")
                else if(f.getString("maker")==me)Copy("Waiting for partner")
                else Action("Approve simulation",true){act("approve",f.getString("id"))}
            }}}
        }
        "Support"->{
            data.rows("complaints").forEach{c->Tile{
                Text(c.getString("body"))
                if(!c.getBoolean("resolved"))Action("Resolve",true){act("resolve",c.getString("id"))}
            }}
            data.rows("messages").groupBy{it.getString("owner")}.forEach{(id,thread)->key(id){Tile{
                Title("Support · "+id.take(8))
                thread.forEach{Text(it.getString("body"))}
                val reply=Field("Reply · no private details")
                Action("Send"){act("support",id,reply)}
            }}}
        }
        "ATLAS"->Assistant(vm,atlas+if(superuser)extra else emptyList())
        "Alerts"->Alerts(data)
        "System"->if(superuser){
            Tile {
                Title("Management access")
                Action("Review Google identities"){vm.call("admin_identities")}
                vm.adminIdentities?.optJSONObject("seat")?.let{ seat ->
                    val active=seat.getBoolean("active")
                    Action(if(active)"Suspend Admin seat" else "Restore Admin seat",true){
                        vm.call("admin_control",json("id" to seat.getString("id"),"value" to if(active)"suspend_seat" else "restore_seat"))
                    }
                }
                vm.adminIdentities?.rows("identities")?.forEach{ entry ->
                    androidx.compose.material3.Text(entry.getString("email"))
                    val operations=when(entry.getString("state")){
                        "pending"->listOf("Approve Admin identity" to "approve","Revoke Admin identity" to "revoke")
                        "approved"->listOf("Suspend Admin identity" to "suspend","Revoke Admin identity" to "revoke")
                        "suspended"->listOf("Restore Admin identity" to "restore","Revoke Admin identity" to "revoke")
                        else->emptyList()
                    }
                    operations.forEach{(title,op)->Action(title,true){vm.call("admin_control",json("id" to entry.getString("subject"),"value" to op))}}
                }
            }
            Tile{
                Title("Benipal Laboratory")
                val fee=Field("Pickup fee ₹")
                listOf("Blood","Urine").forEach{type->Action("Record "+type,true){vm.call("lab",json("amount" to paise(fee),"value" to type))}}
                Copy("Harkirat Singh · "+rupees(data.rows("lab").sumOf{it.getLong("amount")}))
            }
            Tile{
                val config=data.getJSONObject("config")
                Action(if(config.getBoolean("bookings_open"))"Pause bookings" else "Resume bookings",true){act("toggle")}
                Title("ATLAS skills")
                (atlas+extra).forEach{name->Action((if(config.getJSONArray("disabled_skills").toString().contains(name))"Enable " else "Disable ")+name,true){act("skill",value=name)}}
            }
            Title("Audit log")
            data.rows("audit").forEach{Copy(local(it.getString("created"))+" · "+it.getString("op")+" · "+it.getString("actor").take(8))}
        }
    }
}
