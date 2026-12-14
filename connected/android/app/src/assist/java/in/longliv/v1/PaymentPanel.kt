package `in`.longliv.v1

import android.content.*
import android.graphics.Bitmap
import android.net.Uri
import androidx.compose.foundation.Image
import androidx.compose.runtime.*
import androidx.compose.material3.Text
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import org.json.JSONObject

@Composable fun PaymentPanel(vm:Model,data:JSONObject,b:JSONObject) {
    val id=b.getString("id")
    val ctx=LocalContext.current
    Copy("Booking "+id)
    Copy("Provider "+rupees(b.getLong("fee"))+" · Company "+rupees(b.getLong("charge")))
    Title(vm.t("Total ","ਕੁੱਲ ")+rupees(b.getLong("total")))
    if(!data.getBoolean("upiReady")){
        Copy("UPI payment collection is not yet activated.")
        Action(vm.t("Simulate payment","ਨਕਲੀ ਭੁਗਤਾਨ"),true){vm.call("pay",json("id" to id))}
        return
    }
    val order=data.rows("orders").firstOrNull{it.getString("booking")==id}
    if(order==null || order.optString("status")=="Expired"){
        Action("Create 15-minute order",true){vm.call("order",json("id" to id))}
        return
    }
    Copy(order.getString("status")+" · "+local(order.getString("expires")))
    if(!order.optBoolean("canPay"))return
    val dest=order.getString("destination")
    val holder=order.getString("holder")
    val link=Uri.Builder().scheme("upi").authority("pay").appendQueryParameter("pa",dest)
        .appendQueryParameter("pn",holder).appendQueryParameter("tr",order.getString("id"))
        .appendQueryParameter("am",java.math.BigDecimal.valueOf(order.getLong("amount"),2).toPlainString())
        .appendQueryParameter("cu","INR").build()
    val bitmap=remember(link){
        val matrix=QRCodeWriter().encode(link.toString(),BarcodeFormat.QR_CODE,480,480)
        Bitmap.createBitmap(IntArray(480*480){i->if(matrix[i%480,i/480]) android.graphics.Color.BLACK else android.graphics.Color.WHITE},480,480,Bitmap.Config.ARGB_8888).asImageBitmap()
    }
    Text(holder+" · "+dest)
    Image(bitmap,"Frozen order payment QR")
    Action("Copy UPI ID"){ctx.getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("UPI",dest))}
    Action("Open UPI app",true){runCatching{ctx.startActivity(Intent(Intent.ACTION_VIEW,link))}.onFailure{vm.note="No UPI app available"}}
    val ref=Field("Transaction reference · never a PIN")
    Action("Submit for verification",true){vm.call("reference",json("id" to order.getString("id"),"ref" to ref))}
}
