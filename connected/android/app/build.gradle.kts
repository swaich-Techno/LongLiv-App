plugins {
    id("com.android.application") version "9.5.0"
    id("org.jetbrains.kotlin.android") version "2.4.10"
    id("org.jetbrains.kotlin.plugin.compose") version "2.4.10"
}
android {
    namespace="in.longliv.v1"
    compileSdk=36
    defaultConfig {
        applicationId="in.longliv.v1"
        minSdk=28
        targetSdk=36
        versionCode=100
        versionName="1.0"
        val api = providers.gradleProperty("longlivUrl").getOrElse("https://longliv-connected-v1.vercel.app")
        require(api.isEmpty() || api.matches(Regex("https://[a-z0-9.-]+")))
        buildConfigField("String","ENDPOINT","\"$api\"")
    }
    flavorDimensions+="panel"
    productFlavors {
        create("assist") { dimension="panel"; applicationIdSuffix=".assist"; resValue("string","app_name","LongLiv Assist · Demo") }
        create("management") { dimension="panel"; applicationIdSuffix=".management"; resValue("string","app_name","LongLiv Management · Demo") }
    }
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
    "managementImplementation"("org.osmdroid:osmdroid-android:6.1.20")
}
