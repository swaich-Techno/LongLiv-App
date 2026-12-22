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

@Composable fun LiveMap(locations:List<JSONObject>,providers:List<JSONObject>,area:JSONObject?=null){
    if(locations.isEmpty()&&area==null){Copy("No shared GPS positions. List view below.");return}
    AndroidView(modifier=Modifier.fillMaxWidth().height(270.dp),factory={ctx->
        Configuration.getInstance().userAgentValue="LongLiv/1.3.2 ("+BuildConfig.APPLICATION_ID+")"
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
                title=(provider?.optString("code") ?: "GPS")+" · "+(if(row.optBoolean("stale"))"STALE" else provider?.optString("state").orEmpty())
            })
        }
        map.invalidate()
    })
    Copy("© OpenStreetMap contributors · openstreetmap.org/copyright")
}


@Composable fun CoverageArtwork(vm:Model) {
    val ctx=androidx.compose.ui.platform.LocalContext.current
    val area=remember(vm.pa){
        val zone=JSONObject(ctx.assets.open("zone.json").bufferedReader().use{it.readText()})
        val towns=JSONArray()
        zone.rows("localities").forEach{
            towns.put(json("name" to it.getString(if(vm.pa)"pa" else "name"),
                "reference_latitude" to it.getDouble("latitude"),"reference_longitude" to it.getDouble("longitude")))
        }
        zone.getJSONObject("center").put("radius_metres",zone.getInt("radiusMetres")).put("localities",towns)
    }
    LiveMap(emptyList(),emptyList(),area)
    Copy(area.rows("localities").joinToString(" · "){it.getString("name")})
    Copy(vm.t("15 km pilot · Address approval required","੧੫ ਕਿ.ਮੀ. ਪਾਇਲਟ · ਪਤੇ ਦੀ ਮਨਜ਼ੂਰੀ ਲਾਜ਼ਮੀ ਹੈ"))
}
