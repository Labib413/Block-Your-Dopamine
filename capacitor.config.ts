// Capacitor configuration for packaging BYD as an offline-capable Android app.
// Install @capacitor/core, @capacitor/cli, and @capacitor/android when building
// the native APK outside the web sandbox (see docs/NATIVE_PACKAGING.md).

const config = {
  appId: 'com.byd.blockyourdopamine',
  appName: 'BYD',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#050505',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#050505',
      showSpinner: false,
    },
  },
};

export default config;
