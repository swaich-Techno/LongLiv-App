package `in`.longliv.v1

import android.content.Intent
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import org.json.JSONObject

private fun partner(i:Int)=when(i){1->"Harkirat Singh";2->"Gurpreet Singh Benipal";else->"Not configured"}
@Composable fun CollectionsPanel(vm:Model,data:JSONObject){
    val me=data.getJSONObject("me").getString("id")
    val seat=data.getInt("seat")
    val rotation=data.getJSONObject("rotation")
    val balances=data.rows("balances")
    val versions=data.rows("versions")
    val ctx=LocalContext.current
    val stats=mapOf("today" to "Today","verified" to "Verified collection","simulated" to "Simulated","liabilities" to "Provider liabilities","payouts" to "Payouts","refund_due" to "Refunds due","refunds" to "Refunds","gross" to "Gross collected","allocation" to "Gross allocation","expenses" to "Approved expenses","transfers" to "Settlements","week" to "This week","last_week" to "Last week","month" to "Month to date","net" to "Outstanding")
    Tile{
        Title(vm.t("UPI Collection Management","ਯੂਪੀਆਈ ਉਗਰਾਹੀ ਪ੍ਰਬੰਧਨ"))
        Text(data.getString("today")+" · IST · "+data.getString("mode"))
        if(!data.getBoolean("upiReady"))Text("UPI payment collection is not yet activated.")
        Text("Yesterday · "+partner(rotation.optInt("previous")))
        Text("Today · "+partner(rotation.optInt("active")))
        Text("Tomorrow · "+partner(rotation.optInt("next")))
        Text("Effective · "+rotation.optString("effective","Unscheduled"))
        val v=versions.find{it.getLong("version")==rotation.optLong("version",-1)}
        for(i in 1..2) Text(partner(i)+" · "+(v?.optString("upi"+i,"Not configured")?:"Not configured"))
        var open by remember{mutableStateOf(false)}
        Action(vm.t("Rotation calendar","ਵਾਰੀ ਕੈਲੰਡਰ")){open=!open}
        if(open)rotation.rows("preview").forEach{row->
            Text(row.getString("day")+" · "+if(row.isNull("seat"))"Simulation P"+row.getInt("simulation") else partner(row.getInt("seat")))
        }
    }
    Tile{
        var edit by remember{mutableStateOf(false)}
        Action(vm.t("Propose configuration","ਸੰਰਚਨਾ ਬਦਲੋ")){edit=!edit}
        if(edit){
            Text("Full replacement. Keep IDs blank for testing. No PIN or bank details.")
            val h1=Field("First holder",partner(1))
            val v1=Field("First UPI ID · optional")
            val h2=Field("Second holder",partner(2))
            val v2=Field("Second UPI ID · optional")
            val start=Field("Start date IST",data.getString("today"))
            var first by remember{mutableStateOf("1")}
            Text("Starting partner")
            Choices(listOf("1","2"),first){first=it}
            val day=Field("One-day override YYYY-MM-DD · optional")
            val change=Field("Override partner 1 or 2 · optional")
            var ownership by remember{mutableStateOf(false)}
            var reviewed by remember{mutableStateOf(false)}
            FilterChip(ownership,{ownership=!ownership},{Text("Ownership checked")})
            FilterChip(reviewed,{reviewed=!reviewed},{Text("Accounting and legal review complete")})
            Text("Manual pilot locked. Daily rotation at midnight IST.")
            Action("Submit to other partner",true){vm.call("configure",json("holder1" to h1,"holder2" to h2,"upi1" to v1,"upi2" to v2,"start" to start,"first" to first,"override_day" to day,"override_seat" to change,"ownership" to ownership,"reviewed" to reviewed,"pilot" to false))}
        }
        versions.forEach{v->
            Title("Version "+v.getLong("version")+" · "+v.getString("start_day")+" · P"+v.getInt("first_seat"))
            for(i in 1..2)Text(v.getString("holder"+i)+" · "+v.optString("upi"+i,"Not configured"))
            Text("Override "+v.optString("override_day","none")+" · "+v.optString("override_seat","—"))
            if(!v.isNull("checker"))Text((if(v.getBoolean("approved"))"Approved " else "Declined ")+local(v.getString("decided")))
            else if(v.getString("maker")==me)Text("Waiting for the other partner")
            else listOf(true,false).forEach{ok->Action(if(ok)"Approve" else "Decline",true){vm.call("decide",json("version" to v.getLong("version"),"approve" to ok))}}
        }
    }
    balances.forEachIndexed{i,s->Tile{
        Title(s.getString("partner"))
        stats.forEach{(k,label)->Text(label+" · "+rupees(s.getLong(k)))}
        Text("Previous closing · "+rupees(data.rows("previousClose")[i].getLong("net")))
        Text("Unreconciled · "+s.getInt("unreconciled"))
    }}
    Tile{
        Title(vm.t("Partner settlements","ਭਾਈਵਾਲਾਂ ਦਾ ਹਿਸਾਬ"))
        Text("Simulation only · positive balances are owed to the other partner.")
        val sender=Field("Sending partner 1 or 2")
        val amount=Field("Settlement amount ₹")
        val ref=Field("Unique test reference · 8+ characters")
        Action("Request settlement",true){vm.call("settle",json("sender" to sender,"amount" to paise(amount),"ref" to ref))}
        data.rows("settlements").forEach{s->
            Text(s.getString("ref")+" · P"+s.getInt("sender")+" · "+rupees(s.getLong("amount")))
            if(!s.isNull("checker"))Text("Approved simulation")
            else if(s.getString("maker")==me)Text("Awaiting review")
            else Action("Approve settlement",true){vm.call("sign_settlement",json("id" to s.getString("id")))}
        }
        Action("Close previous IST day",true){vm.call("close")}
        data.rows("closings").forEach{c->Text(c.getString("day")+" · "+c.rows("report").joinToString(" / "){rupees(it.getLong("net"))})}
        Action("Export partner report"){
            val csv="Partner,"+stats.keys.joinToString(",")+"\n"+balances.joinToString("\n"){s->s.getString("partner")+","+stats.keys.joinToString(","){k->s.getLong(k).toString()}}
            ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply{type="text/plain";putExtra(Intent.EXTRA_TEXT,csv)},"Share CSV · amounts in paise"))
        }
    }
    Tile{
        Title(vm.t("Payment verification","ਭੁਗਤਾਨ ਤਸਦੀਕ"))
        if(data.rows("orders").isEmpty())Text("No manual orders")
        data.rows("orders").forEach{o->key(o.getString("id")){
            Text(o.optString("ref","—")+" · "+o.getString("status")+" · "+rupees(o.getLong("amount")))
            Text(o.optString("evidence","No evidence"))
            if(o.getString("status") in listOf("Matched","Pending Verification")){
                val observed=Field("Observed amount ₹")
                val hint=Field("Bank record locator only")
                listOf(if(seat==o.getInt("seat"))"Matched" else "Verified","Failed","Disputed","Incorrect").forEach{stage->
                    Action(stage,true){vm.call("review_payment",json("id" to o.getString("id"),"amount" to paise(observed),"evidence" to hint,"stage" to stage))}
                }
            }
        }}
    }
}
