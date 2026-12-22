plugins {
    id("com.android.application") version "9.5.0"
    id("org.jetbrains.kotlin.android") version "2.4.10"
    id("org.jetbrains.kotlin.plugin.compose") version "2.4.10"
}
val pilotAssetsDir = layout.buildDirectory.dir("generated/pilotAssets").get().asFile

android {
    namespace="in.longliv.v1"
    compileSdk=36
    sourceSets.getByName("main").assets.srcDir(layout.buildDirectory.dir("generated/zone").get().asFile)
    sourceSets.getByName("main").assets.srcDir("../../web/app/locale")
    defaultConfig {
        applicationId="in.longliv.v1"
        minSdk=28
        targetSdk=36
        versionCode=132
        versionName="1.3.2"
        buildConfigField("boolean","EXTERNAL_LOGIN_TESTED","false")
        buildConfigField("boolean","PILOT_13_READY","false")
        val api = providers.gradleProperty("longlivUrl").getOrElse("https://longliv-assist-v12.vercel.app")
        require(api.isEmpty() || api.matches(Regex("https://[a-z0-9.-]+")))
        buildConfigField("String","ENDPOINT","\"$api\"")
    }
    flavorDimensions+="panel"
    productFlavors {
        create("assist") { dimension="panel"; applicationIdSuffix=".assist.stage12" }
        create("management") { dimension="panel"; applicationIdSuffix=".management.stage12" }
    }
    sourceSets.getByName("assist").assets.srcDir(pilotAssetsDir)
    compileOptions { sourceCompatibility=JavaVersion.VERSION_17; targetCompatibility=JavaVersion.VERSION_17 }
    buildFeatures { compose=true; buildConfig=true; resValues=true }
}
kotlin { jvmToolchain(21); compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }
dependencies {
    implementation(platform("androidx.compose:compose-bom:2025.10.01"))
    implementation("androidx.activity:activity-compose:1.11.0")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.9.4")
    implementation("androidx.navigation:navigation-compose:2.9.5")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2")
    "assistImplementation"("com.google.zxing:core:3.5.3")
    implementation("org.osmdroid:osmdroid-android:6.1.20")
}

// Copy public content only. Keep web components and server code outside the APK.
val copyPilotAssets by tasks.registering(Copy::class) {
    from("../../web/app/pilot/services.json")
    from("../../web/public/services") { include("*.webp") }
    into(pilotAssetsDir)
}
val copyZone by tasks.registering(Copy::class) {
    from("../../web/app/pilot/zone.json")
    into(layout.buildDirectory.dir("generated/zone"))
}
tasks.named("preBuild") { dependsOn(copyPilotAssets, copyZone) }
