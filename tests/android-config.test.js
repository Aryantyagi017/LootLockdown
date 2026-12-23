"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {configureAndroid}=require("../mobile/scripts/prepare-android.cjs");
test("Android prepare configures generated manifest, version and original icon; rerun remains idempotent",t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"loot-android-"));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const app=path.join(dir,"android/app"),main=path.join(app,"src/main");fs.mkdirSync(main,{recursive:true});
 const manifest=path.join(main,"AndroidManifest.xml");
 fs.writeFileSync(manifest,'<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:allowBackup="true" android:icon="@mipmap/ic_launcher" android:roundIcon="@mipmap/ic_launcher_round"><activity android:name=".MainActivity" android:exported="true"></activity></application></manifest>');
 fs.writeFileSync(path.join(app,"build.gradle"),"android { defaultConfig { versionCode 1\n versionName \"1.0\"\n } }");
 fs.cpSync(path.resolve(__dirname,"../mobile/assets"),path.join(dir,"assets"),{recursive:true});
 configureAndroid(dir);
 const first=fs.readFileSync(manifest,"utf8");configureAndroid(dir);assert.equal(fs.readFileSync(manifest,"utf8"),first);
 for(const value of ['android:allowBackup="false"','android:usesCleartextTraffic="false"','android:icon="@mipmap/loot_launcher"','android:screenOrientation="sensorLandscape"','android.permission.INTERNET'])assert(first.includes(value),value);
 const gradle=fs.readFileSync(path.join(app,"build.gradle"),"utf8");assert.match(gradle,/versionCode 4/);assert.match(gradle,/versionName "0.3.2"/);
 assert(fs.existsSync(path.join(main,"res/mipmap-xxxhdpi/loot_launcher.png")));
});
test("Android frontend bundles local assets and has no CrazyGames SDK or remote bootstrap page",()=>{
 const root=path.resolve(__dirname,"../mobile"),html=fs.readFileSync(path.join(root,"www/index.html"),"utf8");
 assert(!html.includes("crazy-bridge"));for(const match of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g))assert(fs.existsSync(path.join(root,"www",match[1])),match[1]);
 const config=JSON.parse(fs.readFileSync(path.join(root,"capacitor.config.json"),"utf8"));assert.equal(config.webDir,"www");assert.equal(config.server.url,undefined);assert.equal(config.server.cleartext,false);
});
