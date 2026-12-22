#if UNITY_EDITOR
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEngine;
using UnityEngine.SceneManagement;
using System.IO;
namespace LootLockdown {
    public static class Setup {
        const string ScenePath="Assets/Scenes/Vault.unity";
        [InitializeOnLoadMethod] static void Init(){EditorApplication.delayCall+=()=>{if(!EditorApplication.isPlayingOrWillChangePlaymode&&AssetDatabase.LoadAssetAtPath<SceneAsset>(ScenePath)==null)Configure();};}
        [MenuItem("Loot Lockdown/01 - Set up client")]
        public static void Configure(){
            Directory.CreateDirectory("Assets/Scenes");Directory.CreateDirectory("Assets/Resources");AssetDatabase.Refresh();
            if(AssetDatabase.LoadAssetAtPath<Material>("Assets/Resources/LootLockdownBase.mat")==null){var s=Shader.Find("Standard");if(s!=null)AssetDatabase.CreateAsset(new Material(s),"Assets/Resources/LootLockdownBase.mat");}
            if(AssetDatabase.LoadAssetAtPath<SceneAsset>(ScenePath)==null){
                if(!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())return;
                var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);new GameObject("Loot Lockdown Client").AddComponent<ClientApp>();EditorSceneManager.SaveScene(scene,ScenePath);
            }else if(SceneManager.GetActiveScene().path!=ScenePath&&EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())EditorSceneManager.OpenScene(ScenePath);
            EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(ScenePath,true)};
            PlayerSettings.companyName="Independent Studio";PlayerSettings.productName="Loot Lockdown";PlayerSettings.bundleVersion="0.2.0";PlayerSettings.Android.bundleVersionCode=2;
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Android,"com.independentstudio.lootlockdown");PlayerSettings.defaultInterfaceOrientation=UIOrientation.LandscapeLeft;
            PlayerSettings.Android.targetArchitectures=AndroidArchitecture.ARM64;PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android,ScriptingImplementation.IL2CPP);
            PlayerSettings.insecureHttpOption=InsecureHttpOption.DevelopmentOnly;
            var settings=AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/ProjectSettings.asset");if(settings.Length>0){var so=new SerializedObject(settings[0]);var input=so.FindProperty("activeInputHandler");if(input!=null&&input.intValue==1){input.intValue=2;so.ApplyModifiedPropertiesWithoutUndo();Debug.Log("Restart editor if prompted for input handler.");}}
            AssetDatabase.SaveAssets();Debug.Log("Loot Lockdown client setup. Start Node server before pressing Play.");
        }
        [MenuItem("Loot Lockdown/02 - Build Android development APK")]static void Apk()=>Build(false);
        [MenuItem("Loot Lockdown/03 - Build Android AAB")]static void Aab()=>Build(true);
        static void Build(bool bundle){
            if(!EditorUserBuildSettings.SwitchActiveBuildTarget(BuildTargetGroup.Android,BuildTarget.Android)){Debug.LogError("Install Android build modules.");return;}
            if(AssetDatabase.LoadAssetAtPath<SceneAsset>(ScenePath)==null)Configure();Directory.CreateDirectory("Builds");EditorUserBuildSettings.buildAppBundle=bundle;
            var r=BuildPipeline.BuildPlayer(new BuildPlayerOptions{scenes=new[]{ScenePath},locationPathName=bundle?"Builds/LootLockdown.aab":"Builds/LootLockdown.apk",target=BuildTarget.Android,options=bundle?BuildOptions.None:BuildOptions.Development});
            Debug.Log("Build outcome: "+r.summary.result+" errors: "+r.summary.totalErrors);
        }
    }
}
#endif
