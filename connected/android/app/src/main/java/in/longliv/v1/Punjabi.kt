package `in`.longliv.v1

import android.content.Context
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import org.json.JSONObject

// Keep raw protocol values, account names, chat bodies and payment references unchanged.
val LocalLanguage = staticCompositionLocalOf { false }

object Punjabi {
    private lateinit var words: Map<String,String>
    private lateinit var phrases: Regex
    @Synchronized fun load(context: Context) {
        if (::phrases.isInitialized) return
        val dict = JSONObject(context.assets.open("pa.json").bufferedReader().use { it.readText() })
        words = dict.keys().asSequence().associateWith { dict.getString(it) }
        phrases = Regex("(?<![A-Za-z0-9_])(?:" + words.keys.sortedByDescending {it.length}
            .joinToString("|") { Regex.escape(it) } + ")(?![A-Za-z0-9_])", RegexOption.IGNORE_CASE)
    }
    fun show(text:String) = phrases.replace(text) { words[it.value.lowercase()] ?: it.value }
}
@Composable fun Copy(text:String, modifier:Modifier=Modifier, color:Color=Color.Unspecified,
                     style:TextStyle=androidx.compose.material3.LocalTextStyle.current) {
    androidx.compose.material3.Text(if(LocalLanguage.current) Punjabi.show(text) else text,
        modifier=modifier, color=color, style=style)
}
