package `in`.longliv.v1

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import org.json.JSONArray

@Composable
fun GuestLanding(vm: Model, openSignIn: (String?, Boolean) -> Unit) {
    val context = LocalContext.current
    val services = remember {
        JSONArray(context.assets.open("services.json").bufferedReader().use { it.readText() })
    }
    var page by remember { mutableStateOf("Home") }

    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        for ((label, translation) in listOf("Home" to "ਮੁੱਖ ਪੰਨਾ", "Services" to "ਸੇਵਾਵਾਂ", "LIVA" to "ਲੀਵਾ")) {
            FilterChip(page == label, { page = label }, { Copy(vm.t(label, translation)) })
        }
        TextButton(onClick = { openSignIn(null, false) }) { Copy(vm.t("Sign in", "ਸਾਈਨ ਇਨ")) }
    }
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        when (page) {
            "Home" -> {
                Tile {
                    Title(vm.t("Care. Comfort. Convenience.", "ਦੇਖਭਾਲ। ਆਰਾਮ। ਸਹੂਲਤ।"))
                    Copy(vm.t("Everyday care and local journeys", "ਰੋਜ਼ਾਨਾ ਦੇਖਭਾਲ ਅਤੇ ਸਥਾਨਕ ਸਫ਼ਰ"))
                    Action(vm.t("Find a service", "ਸੇਵਾ ਲੱਭੋ")) { page = "Services" }
                    Action(vm.t("Work with LongLiv", "ਲੌਂਗਲਿਵ ਨਾਲ ਕੰਮ ਕਰੋ")) { openSignIn(null, true) }
                }
                Tile {
                    Title(vm.t("Proposed Central Punjab service zone", "ਕੇਂਦਰੀ ਪੰਜਾਬ ਦਾ ਪ੍ਰਸਤਾਵਿਤ ਸੇਵਾ ਖੇਤਰ"))
                    Copy(vm.t("Samrala · Khanna · Payal · Doraha", "ਸਮਰਾਲਾ · ਖੰਨਾ · ਪਾਇਲ · ਦੋਰਾਹਾ"))
                }
            }
            "Services" -> for (index in 0 until services.length()) {
                val service = services.getJSONObject(index)
                Tile {
                    Title(service.getString(if (vm.pa) "pa" else "name"))
                    Copy(service.getString(if (vm.pa) "descriptionPa" else "description"))
                    Action(vm.t("Request service", "ਸੇਵਾ ਲਈ ਬੇਨਤੀ ਕਰੋ")) {
                        openSignIn(service.getString("name"), false)
                    }
                }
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
