"use strict";
const fs=require("node:fs"),path=require("node:path"),{execFileSync}=require("node:child_process");
const project=path.resolve(__dirname,"..");
function setAttr(tag,key,value){
 const re=new RegExp('\\b'+key.replace(":","\\:")+'="[^"]*"');
 return re.test(tag)?tag.replace(re,key+'="'+value+'"'):tag.replace(/>$/, ' '+key+'="'+value+'">');
}
function configureAndroid(root=project){
 const app=path.join(root,"android","app"), manifest=path.join(app,"src","main","AndroidManifest.xml"),gradle=path.join(app,"build.gradle");
 let m=fs.readFileSync(manifest,"utf8");
 if(!/<application\b[^>]*>/s.test(m))throw new Error("Android app manifest missing application tag");
 m=m.replace(/<application\b[^>]*>/s,t=>{
  t=setAttr(t,"android:allowBackup","false");
  t=setAttr(t,"android:usesCleartextTraffic","false");
  t=setAttr(t,"android:icon","@mipmap/loot_launcher");
  t=setAttr(t,"android:roundIcon","@mipmap/loot_launcher");
  return t;
 });
 let found=false;
 m=m.replace(/<activity\b[^>]*>/gs,t=>{
  if(!/android:name="(?:[^"]*\.)?MainActivity"/.test(t))return t;
  found=true;
  return setAttr(t,"android:screenOrientation","sensorLandscape");
 });
 if(!found)throw new Error("Capacitor MainActivity not found");
 if(!/android:name="android.permission.INTERNET"/.test(m))m=m.replace("</manifest>",'    <uses-permission android:name="android.permission.INTERNET" />\n</manifest>');
 let g=fs.readFileSync(gradle,"utf8");
 if(!/\bversionCode\s+\d+/.test(g)||!/\bversionName\s+["'][^"']+["']/.test(g))throw new Error("Android Gradle version properties not found");
 g=g.replace(/\bversionCode\s+\d+/,"versionCode 4").replace(/\bversionName\s+["'][^"']+["']/,'versionName "0.3.2"');
 for(const dir of fs.readdirSync(path.join(root,"assets"))){
  const src=path.join(root,"assets",dir,"loot_launcher.png"),dst=path.join(app,"src","main","res",dir,"loot_launcher.png");
  if(!fs.existsSync(src))continue;
  fs.mkdirSync(path.dirname(dst),{recursive:true});fs.copyFileSync(src,dst);
 }
 fs.writeFileSync(manifest,m);fs.writeFileSync(gradle,g);
}
if(require.main===module){
 if(Number(process.versions.node.split(".")[0])<22)throw new Error("Use Node.js 22 or newer (Node 24 LTS recommended).");
 const cli=path.join(project,"node_modules","@capacitor","cli","bin","capacitor");
 if(!fs.existsSync(cli))throw new Error("Run npm install inside mobile first.");
 const call=(...args)=>execFileSync(process.execPath,[cli,...args],{cwd:project,stdio:"inherit"});
 if(!fs.existsSync(path.join(project,"android","app","src","main","AndroidManifest.xml")))call("add","android");
 configureAndroid();call("sync","android");
 console.log("Android source prepared. Open it using npm run android:open");
}
module.exports={configureAndroid};
