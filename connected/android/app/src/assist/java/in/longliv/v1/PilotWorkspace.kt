package `in`.longliv.v1

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Checkbox
import androidx.compose.runtime.*
import org.json.JSONObject

@Composable fun AddressChoice(data:JSONObject,label:String):String?{
    var id by remember{mutableStateOf<String?>(null)}
    val places=data.rows("places").filter{it.optBoolean("eligible")}
    Copy(label)
    if(places.isEmpty())Copy("No reviewed addresses")
    places.forEach { place ->
        val key=place.getString("id")
        androidx.compose.material3.FilterChip(id==key,{id=key},{androidx.compose.material3.Text(place.getString("address"))})
    }
    return id?.takeIf{chosen->places.any{it.getString("id")==chosen}}
}

@Composable fun ServiceAddresses(vm:Model,data:JSONObject){
    Tile{
        Title("Service coverage")
        val area=data.getJSONObject("coverage")
        Copy(area.getString("name")+" · "+area.getInt("radius_metres")/1000+" km")
        Copy(area.rows("localities").joinToString(" · "){it.getString("name")})
        CoverageArtwork(vm)
    }
    Tile{
        Title("Request service address review")
        val address=Field("Service address")
        val lat=Field("Latitude")
        val lon=Field("Longitude")
        val accuracy=Field("Accuracy in metres")
        Action("Submit for address review",true){
            vm.call("submit_place",json("address" to address,"latitude" to lat,"longitude" to lon,"accuracy" to accuracy))
        }
        val locality=Field("Interested in another locality?")
        Action("Register interest"){vm.call("coverage_interest",json("value" to locality))}
    }
    data.rows("places").forEach{row->Tile{
        androidx.compose.material3.Text(row.getString("address"))
        Copy(if(row.optBoolean("eligible"))"Verified service address" else if(row.isNull("checked"))"Address review pending" else "Review expired or outside coverage")
    }}
}

@Composable fun ProviderEarnings(vm:Model,data:JSONObject){
    val eligible=data.rows("eligibleItems")
    var selected by remember{mutableStateOf(setOf<String>())}
    val valid=eligible.map{it.getString("id")}.filter{it in selected}
    Tile {
        Title("My Earnings and Payouts")
        Copy("Simulation only")
        Copy("Eligible payout balance · "+rupees(eligible.sumOf{it.getLong("fee")}))
        eligible.forEach{row->
            val id=row.getString("id")
            androidx.compose.foundation.layout.Row{
                Checkbox(id in selected,{on->selected=if(on)selected+id else selected-id})
                Copy(id.take(8)+" · "+rupees(row.getLong("fee")))
            }
        }
        if(valid.isNotEmpty())Action("Request selected payout",true){vm.call("provider_payout",json("bookings" to org.json.JSONArray(valid)))}
        if(eligible.isNotEmpty())Action("Request eligible balance",true){vm.call("provider_payout")}
    }
    Tile{
        Title("Payout destination")
        val saved=data.optJSONObject("providerUpi")
        Copy(if(saved==null)"UPI not configured" else if(saved.optBoolean("verified"))"Verified UPI · masked" else "UPI ownership review pending")
        val holder=Field("Account holder")
        val upi=Field("Private UPI address",hide=true)
        Action("Submit for ownership review",true){
            vm.call("payout_destination",json("holder" to holder,"upi" to upi))
        }
    }
    data.rows("providerPayouts").forEach{row->Tile{
        Title(row.getString("status")+" · "+rupees(row.getLong("amount")))
        Copy(row.getString("destination")+" · "+local(row.getString("requested")))
        if(!row.isNull("settlement_reference"))Copy(row.getString("settlement_reference"))
    }}
}

@Composable fun ProviderDispatch(vm:Model, row:JSONObject){
    val id=row.getString("booking")
    val stage=row.getString("stage")
    Copy(stage+" · "+row.getString("payment"))
    if(!row.isNull("help"))Copy(row.getString("help")+" · "+local(row.getString("response_due")))
    if(stage=="Accepted")Action("Mark en route"){vm.call("en_route",json("id" to id))}
    if(stage=="En Route")Action("Mark arrived"){vm.call("arrive",json("id" to id))}
    if(stage !in listOf("Provider Released","Cancelled")&&row.isNull("help")){
        var open by remember{mutableStateOf(false)}
        Action("Request Release Assistance"){open=!open}
        if(open){
            var reason by remember{mutableStateOf("Unsafe location")}
            Copy("You can leave, end your shift or withdraw location permission at any time.")
            Choices(releaseReasons,reason){reason=it}
            Action("Send assistance request",true){
                stopSharing(vm.getApplication())
                vm.call("release_help",json("id" to id,"value" to reason))
            }
        }
    }
}
