package `in`.longliv.v1

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import org.json.JSONArray
import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.Alignment
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import org.json.JSONObject

fun serviceName(name: String) = when(name.lowercase()) {
    "day care helper" -> "Day Carer"
    "driver only" -> "Driver Only"
    "driver with taxi" -> "Driver with Taxi"
    else -> name
}

@Composable
fun serviceCatalog(): JSONArray {
    val context = LocalContext.current
    return remember(context) {
        JSONArray(context.assets.open("services.json").bufferedReader().use { it.readText() })
    }
}

@Composable
fun ServiceCard(vm: Model, item: JSONObject, preview: Boolean = false,
                filter: Boolean? = null, details: Boolean = false, click: () -> Unit) {
    val context = LocalContext.current
    val art = item.getString("art")
    val picture = remember(art) {
        context.assets.open("$art.webp").use { BitmapFactory.decodeStream(it).asImageBitmap() }
    }
    val accent = Color(0xff086852)
    val chosen = filter == true
    Card(
        onClick = click, enabled = !preview,
        modifier = Modifier.fillMaxWidth().semantics { if (filter != null) selected = chosen },
        shape = RoundedCornerShape(22.dp),
        colors = CardDefaults.cardColors(
            containerColor = if (chosen) Color(0xffe1f4eb) else Color.White,
            disabledContainerColor = Color(0xfff9f9f6), disabledContentColor = Color(0xff314941)
        ),
        border = BorderStroke(if (chosen) 2.dp else 1.dp, if (chosen) accent else Color(0xffdfe7df)),
    ) {
        Row(Modifier.fillMaxWidth().padding(11.dp), horizontalArrangement = Arrangement.spacedBy(13.dp),
            verticalAlignment = Alignment.CenterVertically) {
            Image(picture, null, Modifier.fillMaxWidth(if (filter == null) .31f else .21f)
                .aspectRatio(1.25f).clip(RoundedCornerShape(15.dp)))
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Copy(item.getString(if (vm.pa) "pa" else "name"), color = Color(0xff06483e),
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))
                if (filter == null) {
                    val key = if (details) "description" else "short"
                    Copy(item.getString(key + if (vm.pa) "Pa" else ""), style = MaterialTheme.typography.bodyMedium)
                    Copy(if (preview) vm.t("Preview only", "ਸਿਰਫ਼ ਝਲਕ") else vm.t("Request service →", "ਸੇਵਾ ਲਈ ਬੇਨਤੀ ਕਰੋ →"),
                        color = if (preview) Color(0xff785116) else accent, style = MaterialTheme.typography.labelLarge)
                }
            }
            if (filter != null) Copy(if (chosen) "✓" else "○", color = accent, style = MaterialTheme.typography.titleLarge)
        }
    }
}

@Composable
fun GuestLanding(vm: Model, openSignIn: (String?, Boolean) -> Unit) {
    val services = serviceCatalog()
    var page by remember { mutableStateOf("Home") }

    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        for ((label, translation) in listOf("Home" to "ਮੁੱਖ ਪੰਨਾ", "Services" to "ਸੇਵਾਵਾਂ", "LIVA" to "ਲੀਵਾ")) {
            FilterChip(page == label, { page = label }, { Copy(vm.t(label, translation)) })
        }
        TextButton(onClick = { openSignIn(null, false) }) { Copy(vm.t("Sign in", "ਸਾਈਨ ਇਨ")) }
    }
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        when (page) {
            "Home", "Services" -> {
                if (page == "Home") {
                Tile(highlight=true) {
                    Copy(
                        vm.t("Care. Comfort. Convenience.", "ਦੇਖਭਾਲ। ਆਰਾਮ। ਸਹੂਲਤ।"),
                        style=MaterialTheme.typography.headlineLarge.copy(fontFamily=if(vm.pa)FontFamily.SansSerif else FontFamily.Serif),
                        color=MaterialTheme.colorScheme.primary,
                    )
                    Action(vm.t("Find a service", "ਸੇਵਾ ਲੱਭੋ")) { page = "Services" }
                }
                CoverageArtwork(vm)
                }
                val query=Field(vm.t("Ask LIVA · What do you need?", "ਲੀਵਾ ਨੂੰ ਪੁੱਛੋ · ਕੀ ਮਦਦ ਚਾਹੀਦੀ ਹੈ?"))
                val matches=(0 until services.length()).map { services.getJSONObject(it) }.filter { item ->
                    val phrases=item.getJSONArray("phrases")
                    query.isBlank() || (0 until phrases.length()).any { query.contains(phrases.getString(it),true) }
                }
                if(matches.isEmpty()) Copy(vm.t("Try taxi, home help or physiotherapy. No booking made.","ਟੈਕਸੀ, ਦੇਖਭਾਲ ਜਾਂ ਫਿਜ਼ੀਓਥੈਰੇਪੀ ਲਿਖੋ। ਬੁਕਿੰਗ ਨਹੀਂ ਕੀਤੀ।"))
                Title(vm.t("Choose a service", "ਸੇਵਾ ਚੁਣੋ"))
                for (item in matches) {
                    ServiceCard(vm, item, preview = item.getString("art") == "sample" && !BuildConfig.PILOT_13_READY,
                        details = page == "Services") { openSignIn(item.getString("name"), false) }
                }
                TextButton(onClick={openSignIn(null, true)}) { Copy(vm.t("Provider sign in", "ਪ੍ਰਦਾਤਾ ਸਾਈਨ ਇਨ")) }
            }
            "LIVA" -> Tile {
                Title(vm.t("LIVA and support", "ਲੀਵਾ ਅਤੇ ਸਹਾਇਤਾ"))
                Copy(vm.t(
                    "Choose a service and sign in. Review the quote before booking. The total includes a 20% company charge.",
                    "ਸੇਵਾ ਚੁਣੋ ਅਤੇ ਸਾਈਨ ਇਨ ਕਰੋ। ਬੁਕਿੰਗ ਤੋਂ ਪਹਿਲਾਂ ਕੀਮਤ ਦੀ ਜਾਂਚ ਕਰੋ। ਕੁੱਲ ਰਕਮ ਵਿੱਚ ਕੰਪਨੀ ਦਾ ੨੦ ਫ਼ੀਸਦੀ ਚਾਰਜ ਸ਼ਾਮਲ ਹੈ।",
                ))
                Copy(vm.t("For LongLiv support, sign in. In an emergency, call local emergency services.",
                    "ਲੌਂਗਲਿਵ ਸਹਾਇਤਾ ਲਈ ਸਾਈਨ ਇਨ ਕਰੋ। ਸੰਕਟ ਵੇਲੇ ਸਥਾਨਕ ਐਮਰਜੈਂਸੀ ਸੇਵਾ ਨੂੰ ਫ਼ੋਨ ਕਰੋ।"))
            }
        }
    }
}
