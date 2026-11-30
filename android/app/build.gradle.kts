import java.util.Properties
import java.io.FileInputStream
plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// Independent owner signing keys; no shared-key or debug release fallback.
val ownerSigning = listOf("student", "admin").mapNotNull { product ->
    val propertiesFile = rootProject.file("$product-key.properties")
    if (!propertiesFile.exists()) null else {
        val properties = Properties()
        FileInputStream(propertiesFile).use { properties.load(it) }
        product to properties
    }
}.toMap()

if (file("src/student/google-services.json").exists() && file("src/admin/google-services.json").exists()) apply(plugin = "com.google.gms.google-services")

android {
    namespace = "com.openbyteacademy.openbyteacademy"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "com.openbyteacademy.openbyteacademy"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    buildFeatures { resValues = true }
    flavorDimensions += "product"
    productFlavors {
        create("student") {
            dimension = "product"
            applicationId = "com.openbyteacademy.student"
            resValue("string", "app_name", "OpenByteAcademy")
        }
        create("admin") {
            dimension = "product"
            applicationId = "com.openbyteacademy.admin"
            resValue("string", "app_name", "OpenByteAcademy Admin")
        }
    }
    signingConfigs {
        ownerSigning.forEach { (product, properties) ->
            create("${product}OwnerRelease") {
                keyAlias = properties.getProperty("keyAlias")
                keyPassword = properties.getProperty("keyPassword")
                storeFile = file(properties.getProperty("storeFile"))
                storePassword = properties.getProperty("storePassword")
            }
        }
    }
    productFlavors {
        ownerSigning.keys.forEach { product ->
            getByName(product).signingConfig = signingConfigs.getByName("${product}OwnerRelease")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}
