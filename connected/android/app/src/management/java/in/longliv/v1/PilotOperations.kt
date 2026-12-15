package `in`.longliv.v1

import androidx.compose.runtime.*
import org.json.JSONObject

@Composable fun ManagerDispatch(vm:Model,row:JSONObject,booking:JSONObject){
    val id=row.getString("booking")
    val stage=row.getString("stage")
    Copy(stage+" · "+row.getString("payment")+" · "+local(row.getString("updated")))
    if(!row.isNull("help"))Copy(row.getString("help")+" · "+local(row.getString("response_due")))
    if(stage=="Awaiting Management Release"&&booking.getString("status")=="Confirmed"){
        Action("Release Service Provider",true){vm.call("release_provider",json("id" to id))}
    }
    if(stage !in listOf("Provider Released","Cancelled")&&!row.isNull("help")){
        var reason by remember{mutableStateOf(releaseReasons.first())}
        Choices(releaseReasons,reason){reason=it}
        Action("Record exception release",true){vm.call("release_exception",json("id" to id,"value" to reason))}
    }
}

@Composable fun ManagerPayouts(vm:Model,data:JSONObject){
    Title("Provider Payout Requests")
    Copy("Simulation only")
    val me=data.getJSONObject("me").getString("id")
    data.rows("providerPayouts").forEach{row->
        val id=row.getString("id")
        val status=row.getString("status")
        key(id){Tile{
            Title(row.getString("provider_code")+" · "+rupees(row.getLong("amount")))
            Copy(status+" · "+row.getString("destination")+" · "+local(row.getString("requested")))
            if(!row.isNull("settlement_reference"))Copy(row.getString("settlement_reference"))
            when(status){
                "Requested"->Action("Review payout",true){vm.call("payout_review",json("id" to id))}
                "Awaiting Approval"->if(row.optString("maker")!=me){
                    Action("Approve as other partner",true){vm.call("payout_approve",json("id" to id))}
                }else Copy("Waiting for other partner")
                "Approved"->Action("Record processing",true){vm.call("payout_process",json("id" to id))}
                "Processing"->if(row.optString("checker")==me){
                    val ref=Field("Simulation settlement reference")
                    Action("Record simulated settlement",true){vm.call("payout_settle",json("id" to id,"ref" to ref))}
                }
            }
            if(status !in listOf("Settled","Rejected")){
                var open by remember{mutableStateOf(false)}
                Action("Reject or request correction"){open=!open}
                if(open){
                    var reason by remember{mutableStateOf("Correction required")}
                    Choices(listOf("Correction required","Disputed earnings","Duplicate evidence"),reason){reason=it}
                    Action("Record rejection",true){vm.call("payout_reject",json("id" to id,"value" to reason))}
                }
            }
        }}
    }
    data.rows("destinationReviews").forEach{row->Tile{
        Title(row.getString("provider")+" · "+row.getString("masked"))
        androidx.compose.material3.Text(row.getString("holder"))
        when {
            !row.isNull("checker")->Copy("Verified UPI · masked")
            row.isNull("reviewer")->Action("Record verified ownership",true){vm.call("destination_review",json("id" to row.getString("id"),"value" to "Ownership verified"))}
            row.optString("reviewer")!=me->Action("Confirm independent ownership review",true){vm.call("destination_approve",json("id" to row.getString("id")))}
            else->Copy("Waiting for other partner")
        }
    }}
}

@Composable fun ManagerCoverage(vm:Model,data:JSONObject){
    val area=data.getJSONObject("coverage")
    val nearby=area.rows("localities")
    Title("Service coverage")
    CoverageArtwork(vm)
    Copy(area.getString("name")+" · "+area.getInt("radius_metres")/1000+" km · "+area.getString("status"))
    Copy(nearby.joinToString(" · "){it.getString("name")})
    data.rows("places").filter{it.isNull("checked")}.forEach{row->Tile{
        androidx.compose.material3.Text(row.getString("address"))
        Copy(row.getDouble("latitude").toString()+", "+row.getDouble("longitude")+" · ±"+row.getDouble("accuracy")+" m")
        if(nearby.isNotEmpty()){
            var locality by remember{mutableStateOf(nearby.first().getString("name"))}
            Choices(nearby.map{it.getString("name")},locality){locality=it}
            Copy("Independently verify address, boundaries and coordinates before recording.")
            Action("Record address verification",true){
                val key=nearby.first{it.getString("name")==locality}.getString("locality_id")
                vm.call("place_review",json("id" to row.getString("id"),"value" to key,"confirmed" to "verified"))
            }
        }
    }}
}
